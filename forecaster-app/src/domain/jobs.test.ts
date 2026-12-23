import { describe, expect, test } from 'vitest';
import {
  MAX_EXPORT_JOBS, downloadFilename, exportJobIdsFor, forecastJobFailureReasons, getAdaptivePollDelay, mergeForecastResults, normalizeExecutionBackend,
  normalizeJobStatus, readResponseError, toggleShownSelection,
} from './jobs';
import type { ForecastResult } from './types';

describe('results of repeated status requests', () => {
  const merge = mergeForecastResults;
  const result = (sku: string): ForecastResult => ({ sku, best_ts_model: 'ses', validation_summary: { evaluations: 2 }, validation_forecasts: [{ origin: '2024-01-01', date: '2024-02-01', lead: 1, actual: 0, forecast: 12 }], mape_validation: null });
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

  test('repeated poll responses retain the array and completed ID references', () => {
    const previous = [result('A')];
    expect(merge(previous, copy(previous))).toBe(previous);
    expect(merge(previous, [])).toBe(previous);
    expect(merge(null, [])).toBe(null);
  });

  test('another ID finishing does not replace the ID being replayed', () => {
    const previous = [result('A')], next = merge(previous, [copy(previous[0]), result('B')]);
    expect(next).not.toBe(previous);
    expect(next[0]).toBe(previous[0]);
    expect(next.map((r) => r.sku)).toStrictEqual(['A', 'B']);
    expect(previous.length).toBe(1);
    expect(merge(next, [copy(next[1])])).toBe(next);
  });

  test('JSON key ordering does not reset otherwise identical results', () => {
    const previous = [result('A')];
    const reordered = JSON.parse(JSON.stringify(previous[0]), (_key, value) => value && !Array.isArray(value) && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse()) : value);
    expect(merge(previous, [reordered])).toBe(previous);
  });

  test('changed fold predictions replace only the changed result', () => {
    const previous = [result('A'), result('B')], incoming = copy(previous);
    incoming[0].validation_forecasts![0].forecast = 13;
    const next = merge(previous, incoming);
    expect(next[0]).toBe(incoming[0]);
    expect(next[1]).toBe(previous[1]);
    expect(previous[0].validation_forecasts![0].forecast).toBe(12);
  });

  test('removed fields, changed array lengths and null versus zero remain meaningful changes', () => {
    for (const change of [(r) => delete r.validation_summary, (r) => r.validation_forecasts!.push({ ...r.validation_forecasts![0], lead: 2 }), (r) => { r.mape_validation = 0; }] as Array<(r: ForecastResult) => unknown>) {
      const previous = [result('A')], incoming = copy(previous); change(incoming[0]);
      expect(merge(previous, incoming)[0]).toBe(incoming[0]);
    }
  });
});

describe('runs and their report', () => {
  test('a download takes the full file name, with any letters, before the plain one', () => {
    const header = `attachment; filename="Operartis_Forecast_Doanh so 2024.xlsx"; filename*=UTF-8''Operartis_Forecast_Doanh%20s%E1%BB%91%202024.xlsx`;
    expect(downloadFilename(header, 'fallback.xlsx')).toBe('Operartis_Forecast_Doanh số 2024.xlsx');
    expect(downloadFilename('attachment; filename="report.xlsx"', 'fallback.xlsx')).toBe('report.xlsx');
    expect(downloadFilename('attachment; filename=report.xlsx', 'fallback.xlsx')).toBe('report.xlsx');
    expect(downloadFilename(`attachment; filename="plain.xlsx"; filename*=UTF-8''%E0%A4%A`, 'fallback.xlsx')).toBe('plain.xlsx');
    expect(downloadFilename(null, 'fallback.xlsx')).toBe('fallback.xlsx');
    expect(downloadFilename('inline', 'fallback.xlsx')).toBe('fallback.xlsx');
  });

  test('the report is built from the runs whose results the table shows, oldest first', () => {
    const results = [{ sku: 'A' }, { sku: 'B' }, { sku: 3 }];
    // Run 2 re-ran A and B, run 3 was canceled after B: run 1 still gives 3, run 2 gives A, run 3 gives B.
    expect(exportJobIdsFor(['j1', 'j2', 'j3'], { A: 'j2', B: 'j3', 3: 'j1' }, results)).toStrictEqual(['j1', 'j2', 'j3']);
    // A run whose results were all replaced is left out, so old runs do not pile up.
    expect(exportJobIdsFor(['j1', 'j2'], { A: 'j2', B: 'j2', 3: 'j2' }, results)).toStrictEqual(['j2']);
    // A run that is not finished yet is not part of a report.
    expect(exportJobIdsFor(['j1'], { A: 'j1', B: 'j9' }, results)).toStrictEqual(['j1']);
    expect(exportJobIdsFor([], {}, null)).toStrictEqual([]);
    expect(MAX_EXPORT_JOBS).toBe(100);
  });

  test('select all works on the rows the table shows', () => {
    // No search: all rows.
    expect(toggleShownSelection([], ['A', 'B', 'C'])).toStrictEqual(['A', 'B', 'C']);
    expect(toggleShownSelection(['A', 'B', 'C'], ['A', 'B', 'C'])).toStrictEqual([]);
    // A search shows B and C: ticking adds the missing one, rows the search hides stay as they are.
    expect(toggleShownSelection(['A', 'B'], ['B', 'C'])).toStrictEqual(['A', 'B', 'C']);
    expect(toggleShownSelection(['A', 'B', 'C'], ['B', 'C'])).toStrictEqual(['A']);
    // A search without rows changes nothing.
    expect(toggleShownSelection(['A'], [])).toStrictEqual(['A']);
  });

  test('a failed job gives each reason once, with the IDs it stopped', () => {
    const error = 'A: ValueError: Extend the calendar.; B: ValueError: Extend the calendar.; C: ModelFitError: Too few values.';
    expect(forecastJobFailureReasons(error)).toStrictEqual([{ message: 'Extend the calendar.', ids: ['A', 'B'] }, { message: 'Too few values.', ids: ['C'] }]);
    expect(forecastJobFailureReasons('Interrupted by a backend restart')).toStrictEqual([{ message: 'Interrupted by a backend restart', ids: [] }]);
    expect(forecastJobFailureReasons(null)).toStrictEqual([]);
  });

  test('the status and the place of a run are read whatever their spelling', () => {
    for (const [status, expected] of [['Cancelled', 'canceled'], ['cancelling', 'cancel_requested'], ['in-progress', 'processing'], ['pending', 'queued'], ['', 'queued'], ['completed', 'completed']]) {
      expect(normalizeJobStatus(status)).toBe(expected);
    }
    expect(normalizeExecutionBackend('Cloud Run')).toBe('cloud');
    expect(normalizeExecutionBackend('hetzner-cx32')).toBe('local');
    expect(normalizeExecutionBackend(null)).toBe(null);
  });

  test('the status is asked for less often while nothing changes', () => {
    const delay = (unchangedPolls: number, cloud = false, hadError = false) => getAdaptivePollDelay({ cloud, unchangedPolls, hadError });
    expect([0, 1, 4, 9].map((polls) => delay(polls))).toStrictEqual([1000, 1500, 5000, 5000]);
    expect([0, 6, 9].map((polls) => delay(polls, true))).toStrictEqual([2000, 15000, 15000]);
    expect(delay(0, false, true)).toBe(2000);
  });

  test('the reason of a refused request comes from the server when it gives one', async () => {
    const read = (data: unknown) => readResponseError({ json: async () => data }, 'Fallback');
    expect(await read({ detail: 'Too many products.' })).toBe('Too many products.');
    expect(await read({ detail: [{ msg: 'x' }] })).toBe('Fallback');
    expect(await read(null)).toBe('Fallback');
    expect(await readResponseError({ json: () => Promise.reject(new Error('no JSON')) }, 'Fallback')).toBe('Fallback');
  });
});
