import { describe, expect, it } from 'vitest';
import { readForecastRun, type ForecastRun } from './forecastRun';
import { DEFAULT_PARAMS } from './params';
import { batchRequest } from './requests';

const run = (changes: Partial<ForecastRun> = {}): ForecastRun => ({
  forecast_run_id: 'run-1',
  export_sha256: 'abc',
  module: 'sales_forecaster',
  input_filename: 'sales.xlsx',
  frequency: 'monthly',
  error_persistence: 0.4,
  warnings: [],
  series: [
    { sku_id: 'A', basis: 'validation', pairs: 30, bias: 3, forecast_data: [
      { date: '2026-12-01', p50: 100, p90: 112.8, resid_std: 10 },
      { date: '2027-01-01', p50: 110, p90: 135.6, resid_std: 20 },
    ] },
    { sku_id: 'B', basis: 'group', pairs: 2, bias: null, forecast_data: [
      { date: '2026-12-01', p50: 0.3, p90: 0.3, resid_std: 0 },
    ] },
    { sku_id: 'EMPTY', basis: 'in_sample', pairs: 0, bias: null, forecast_data: [] },
  ],
  refused: [{ sku_id: 'C', reason: 'No error figure.' }],
  ...changes,
});

describe('readForecastRun', () => {
  it('keeps the forecast as the server gave it, marked as carrying its own spread', () => {
    const loaded = readForecastRun(run());
    expect(loaded.runId).toBe('run-1');
    expect(loaded.name).toBe('sales.xlsx');
    expect(loaded.skus).toEqual(['A', 'B']);
    expect(loaded.grouped.A).toEqual([
      { date: '2026-12-01', p50: 100, p90: 112.8, resid_std: 10, horizon_index: 1 },
      { date: '2027-01-01', p50: 110, p90: 135.6, resid_std: 20, horizon_index: 2 },
    ]);
    // A slow mover keeps its fraction; nothing is rounded on the way.
    expect(loaded.grouped.B[0].p50).toBe(0.3);
  });

  it('reports the persistence, the basis per product and what cannot be used', () => {
    const loaded = readForecastRun(run());
    expect(loaded.validation).toEqual({ persistence: 0.4, spreadProducts: 1 });
    expect(loaded.bases).toEqual({ A: 'validation', B: 'group' });
    expect(loaded.refused).toEqual([{ sku: 'C', reason: 'No error figure.' }]);
  });

  it('has no persistence when the run cannot say, and a run without products is empty', () => {
    expect(readForecastRun(run({ error_persistence: null })).validation.persistence).toBeNull();
    const empty = readForecastRun(run({ series: [], input_filename: null }));
    expect(empty.skus).toEqual([]);
    expect(empty.name).toBeNull();
  });
});

describe('batchRequest with a forecast run', () => {
  const products = [{ sku: 'A', forecast: readForecastRun(run()).grouped.A, params: DEFAULT_PARAMS }];

  it('names the run and sends no forecast rows: the server reads them from the run', () => {
    const body = batchRequest(products, 'sales.xlsx', 'run-1');
    expect(body.forecast_run_id).toBe('run-1');
    expect(body.sku_params[0].forecast_data).toEqual([]);
    expect(body.sku_params[0].sku_id).toBe('A');
  });

  it('sends the rows as before for an uploaded file', () => {
    const body = batchRequest(products, 'sales.xlsx');
    expect('forecast_run_id' in body).toBe(false);
    expect(body.sku_params[0].forecast_data).toHaveLength(2);
  });
});

describe('newerRun', () => {
  const summary = (id: string, completed: string | null, filename = 'sales.xlsx', module = 'sales_forecaster') => (
    { forecast_run_id: id, module, input_filename: filename, completed_at: completed }
  );
  const runs = [
    summary('march', '2026-03-02T08:00:00'),
    summary('february', '2026-02-02T08:00:00'),
    summary('other-file', '2026-03-05T08:00:00', 'other.xlsx'),
    summary('other-module', '2026-03-06T08:00:00', 'sales.xlsx', 'ml_forecaster'),
    summary('january', '2026-01-02T08:00:00'),
  ];

  it('finds the latest later run of the same sales file by the same forecaster', async () => {
    const { newerRun } = await import('./forecastRun');
    expect(newerRun(runs, 'january')?.forecast_run_id).toBe('march');
    expect(newerRun(runs, 'february')?.forecast_run_id).toBe('march');
  });

  it('says nothing when the run in use is the newest, unknown, or not from a run', async () => {
    const { newerRun } = await import('./forecastRun');
    expect(newerRun(runs, 'march')).toBeNull();
    expect(newerRun(runs, 'expired-long-ago')).toBeNull();
    expect(newerRun(runs, null)).toBeNull();
    expect(newerRun([summary('undated', null), summary('later', '2026-04-01T00:00:00')], 'undated')).toBeNull();
  });
});
