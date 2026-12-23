import { describe, expect, test } from 'vitest';
import {
  alignedValidationData, buildReplayChartData, buildValidationReplay, isChartRange, isIsolatedChartPoint, latestValidationOriginByTime, preparedActualChartData,
  segmentedValidationForecastData, withForecastBands, type ValidationReplay,
} from './replay';
import type { ForecastDataPoint, ForecastResult, ValidationDataPoint, ValidationPair, ValidationSummary } from './types';

const CALENDAR = { operating_calendar: { enabled: true, start: '2024-01-01', end: '2026-12-31', weekdays: [], ids: [], exceptions: [] } };

describe('validation replay', () => {
  const build = (data: ReturnType<typeof result>) => buildValidationReplay(data) as ValidationReplay;
  const dates = Array.from({ length: 8 }, (_, i) => `2024-01-0${i + 1}`);
  const result = (method = 'walk_forward') => ({
    sku: 'A',
    preparation: undefined as ForecastResult['preparation'],
    validation_method: method,
    validation_summary: { training_window: 3, validation_period: 5, forecast_horizon: 2, evaluations: 2 } as ValidationSummary,
    forecast_data: dates.map((date): ForecastDataPoint => ({ date, actual_history: 10 })),
    validation_forecasts: [
      { origin: dates[2] + 'T00:00:00', date: dates[3] + 'T00:00:00', lead: 1, actual: 10, forecast: 8 },
      { origin: dates[2] + 'T00:00:00', date: dates[4] + 'T00:00:00', lead: 2, actual: 10, forecast: 14 },
      { origin: dates[3] + 'T00:00:00', date: dates[4] + 'T00:00:00', lead: 1, actual: 10, forecast: 30 },
      { origin: dates[3] + 'T00:00:00', date: dates[5] + 'T00:00:00', lead: 2, actual: 10, forecast: 10 },
    ] as ValidationPair[],
  });

  test('calendar closures remain visible but are excluded from replay accuracy', () => {
    const data = result(); data.preparation = CALENDAR;
    data.validation_forecasts[0] = { ...data.validation_forecasts[0], actual: 0, forecast: 0, closed: true };
    const replay = build(data);
    expect(replay.folds[0].points.length).toBe(2);
    expect(replay.folds[0].scoredCount).toBe(1);
    expect(replay.folds[0].metrics.mae).toBe(4);
  });

  test('expanding training windows grow; overlapping targets retain origin-specific forecasts', () => {
    const replay = build(result());
    expect(replay.folds.map((f) => [f.start, f.end])).toStrictEqual([[0, 2], [0, 3]]);
    expect(replay.folds[0].points[1].forecast).toBe(14);
    expect(replay.folds[1].points[0].forecast).toBe(30);
    expect(replay.folds[0].metrics).toStrictEqual({ rmse: Math.sqrt(10), mae: 3, mape: 30, wape: 30 });
    expect(replay.domain[1] > 30).toBeTruthy();
  });

  test('rolling training windows slide with constant length', () => {
    const replay = build(result('rolling_window'));
    expect(replay.folds.map((f) => [f.start, f.end])).toStrictEqual([[0, 2], [1, 3]]);
  });

  test('simple split supports a single evaluation and negative forecasts', () => {
    const data = result('simple'); data.validation_summary.evaluations = 1; data.validation_forecasts = data.validation_forecasts.slice(0, 2);
    data.validation_forecasts[0].forecast = -5;
    const replay = build(data); expect(replay.folds.length).toBe(1); expect(replay.domain[0] < -5).toBeTruthy();
  });

  test('MAPE excludes zero actuals and is unavailable when all actuals are zero', () => {
    const data = result(); data.validation_forecasts[0].actual = 0;
    expect(build(data).folds[0].metrics.mape).toBe(40);
    data.validation_forecasts[1].actual = 0;
    const metrics = build(data).folds[0].metrics;
    expect(metrics.mape).toBe(null);
    expect(metrics.mae).toBe(11);
  });

  test('WAPE divides the total error by the total actual value, zero periods included', () => {
    const data = result(); data.validation_forecasts[0].actual = 1;
    // Errors 7 and 4 against actual values 1 and 10: MAPE is driven by the small one, WAPE is not.
    const metrics = build(data).folds[0].metrics;
    expect(metrics.mape).toBe(370);
    expect(metrics.wape).toBe(100);
    data.validation_forecasts[0].actual = 0;
    expect(build(data).folds[0].metrics.wape).toBe(120);
    data.validation_forecasts[1].actual = 0;
    expect(build(data).folds[0].metrics.wape).toBe(null);
  });

  test('timezone representations, hourly dates and unordered records match correctly', () => {
    const data = result();
    data.forecast_data = data.forecast_data.map((p, i) => ({ ...p, date: `2024-01-01T${String(i).padStart(2, '0')}:00:00` }));
    data.validation_forecasts.forEach((p) => {
      p.origin = `2024-01-01T${String(Number(p.origin.slice(8, 10)) - 1).padStart(2, '0')}:00:00Z`;
      p.date = `2024-01-01T${String(Number(p.date.slice(8, 10)) - 1).padStart(2, '0')}:00:00+00:00`;
    });
    data.validation_forecasts.reverse();
    expect(build(data).folds.map((f) => f.end)).toStrictEqual([2, 3]);
  });

  test('missing or incomplete records cannot silently produce a fabricated replay', () => {
    for (const change of [
      (d) => delete (d as ForecastResult).validation_forecasts, (d) => d.validation_forecasts.pop(), (d) => Object.assign(d.validation_forecasts[0], { forecast: null }),
      (d) => Object.assign(d.validation_forecasts[0], { lead: 2 }), (d) => d.forecast_data.splice(2, 1), (d) => Object.assign(d, { validation_method: 'unknown' }),
    ] as Array<(d: ReturnType<typeof result>) => unknown>) {
      const data = result(); change(data); expect(build(data)).toBe(null);
    }
  });

  test('expanding validation on a suffix excludes older history from training', () => {
    const data = result();
    data.forecast_data.unshift({ date: '2023-12-31', actual_history: 50 });
    const replay = build(data);
    expect(replay.folds.map((f) => [f.start, f.end])).toStrictEqual([[1, 3], [1, 4]]);
  });

  test('prepared replay preserves missing dates and excludes them from fold metrics', () => {
    const data = result(); data.preparation = { method: 'forward' };
    data.forecast_data[1].actual_history = null;
    data.forecast_data[4].actual_history = null;
    data.validation_summary.all_forecasts = data.validation_forecasts.map((p) => ({ ...p, actual: p.date.startsWith(dates[4]) ? null : p.actual }));
    data.validation_forecasts = data.validation_summary.all_forecasts.filter((p) => p.actual !== null);
    const replay = build(data);
    expect(replay.history.length).toBe(8);
    expect(replay.history[1].value).toBe(null);
    expect(replay.folds[0].points.length).toBe(2);
    expect(replay.folds[0].scoredCount).toBe(1);
    expect(replay.folds[0].metrics.mae).toBe(2);
    expect(replay.folds[1].metrics.mae).toBe(0);
  });

  test('prepared display metadata cannot become simulation scoring targets', () => {
    const data = result(); data.preparation = { method: 'interpolation' };
    Object.assign(data.forecast_data[4], { actual_history: null, prepared_actual: 100, preparation_method: 'interpolation' });
    data.validation_summary.all_forecasts = data.validation_forecasts.map((p) => ({ ...p, actual: p.date.startsWith(dates[4]) ? null : p.actual }));
    const replay = build(data);
    expect(replay.history[4].value).toBe(null);
    expect(replay.history[4].prepared_actual).toBe(100);
    expect(replay.history[4].preparation_method).toBe('interpolation');
    expect(replay.domain[1] > 100).toBeTruthy();
    expect(replay.folds[0].scoredCount).toBe(1);
    expect(replay.folds[0].metrics.mae).toBe(2);
    expect(replay.folds[1].metrics.mae).toBe(0);
  });
});

describe('chart data', () => {
  const display = preparedActualChartData, replay = buildReplayChartData;

  test('chart Actual uses prepared values while raw observations and fits stay unchanged', () => {
    const rows = [
      { date: '2026-01-06', actual_train: null, fitted: 103, prepared_actual: 105, preparation_method: 'interpolation' },
      { date: '2026-01-07', actual_test: null, val_forecast: 108, prepared_actual: 0, preparation_method: 'zero' },
      { actual_history: 110, prepared_actual: 999 },
      { actual_history: null, prepared_actual: null },
      { actual_history: 0, closed: true, prepared_actual: 9 },
      { future_forecast: 120 }
    ];
    const before = structuredClone(rows), chart = display(rows);
    expect(chart[0].actual_train).toBe(105);
    expect(chart[0].fitted).toBe(103);
    expect(chart[0].actual_test).toBe(undefined);
    expect(chart[0].prepared_actual_keys).toStrictEqual(['actual_train']);
    expect(chart[1].actual_test).toBe(0);
    expect(chart[1].val_forecast).toBe(108);
    expect(chart[2].actual_history).toBe(110);
    expect(chart[3].actual_history).toBe(null);
    expect(chart[4].actual_history).toBe(0);
    expect(chart[5].actual_history).toBe(undefined);
    expect(rows).toStrictEqual(before);
    expect(display(undefined)).toBe(undefined);
  });

  test('isolated one-step validation forecasts remain visible as chart points', () => {
    const rows = Array.from({ length: 10 }, (_, index) => ({
      val_forecast: [0, 2, 4, 6, 9].includes(index) ? 100 + index : null,
    }));
    for (const index of [0, 2, 4, 6, 9]) expect(isIsolatedChartPoint(rows, 'val_forecast', index)).toBe(true);
    for (const index of [1, 3, 5, 7, 8]) expect(isIsolatedChartPoint(rows, 'val_forecast', index)).toBe(false);
    expect(isIsolatedChartPoint([{ val_forecast: 1 }, { val_forecast: 2 }, {}], 'val_forecast', 0)).toBe(false);
    expect(isIsolatedChartPoint([{ val_forecast: 1 }, { val_forecast: 2 }, {}], 'val_forecast', 1)).toBe(false);
    expect(isIsolatedChartPoint([{}, { val_forecast: 3 }, {}], 'val_forecast', 1)).toBe(true);
  });

  test('validation forecast lines break between non-overlapping evaluation groups', () => {
    const rows = [
      { date: '2023-01-01', val_forecast: 10, validation_origin: '2022-12-01', validation_segment: 0 },
      { date: '2023-02-01', val_forecast: 11, validation_origin: '2022-12-01', validation_segment: 0 },
      { date: '2023-03-01', val_forecast: 12, validation_origin: '2023-02-01', validation_segment: 1 },
      { date: '2023-04-01', val_forecast: 13, validation_origin: '2023-02-01', validation_segment: 1 },
      { date: '2023-05-01', val_forecast: null, validation_origin: null },
      { date: '2023-06-01', val_forecast: 14, validation_origin: '2023-05-01', validation_segment: 2 },
    ];
    const before = structuredClone(rows), result = segmentedValidationForecastData<(typeof rows)[number] & Record<string, unknown>>(rows);
    expect(result.series.length).toBe(3);
    const [first, second, third] = result.series.map((segment) => segment.key);
    expect(result.data.map((row) => row[first])).toStrictEqual([10, 11, undefined, undefined, undefined, undefined]);
    expect(result.data.map((row) => row[second])).toStrictEqual([undefined, undefined, 12, 13, undefined, undefined]);
    expect(result.data.map((row) => row[third])).toStrictEqual([undefined, undefined, undefined, undefined, undefined, 14]);
    expect(isIsolatedChartPoint(result.data, first, 0)).toBe(false);
    expect(isIsolatedChartPoint(result.data, second, 2)).toBe(false);
    expect(isIsolatedChartPoint(result.data, third, 5)).toBe(true);
    expect(rows).toStrictEqual(before);
  });

  test('overlapping evaluations retain the latest origin in one connected segment', () => {
    const result = latestValidationOriginByTime({
      validation_forecasts: [
        { origin: '2022-12-01', date: '2023-01-01', forecast: 9 },
        { origin: '2022-12-01', date: '2023-02-01', forecast: 10 },
        { origin: '2023-01-01', date: '2023-02-01', forecast: 11 },
        { origin: '2023-01-01', date: '2023-03-01', forecast: 12 },
        { origin: '2023-03-01', date: '2023-04-01', forecast: 13 },
        { origin: '2023-03-01', date: '2023-05-01', forecast: 14 },
      ].map((pair) => ({ ...pair, lead: 1, actual: null })),
    });
    expect(result.get(Date.parse('2023-02-01'))!.origin).toBe('2023-01-01');
    expect(result.get(Date.parse('2023-03-01'))!.origin).toBe('2023-01-01');
    expect(result.get(Date.parse('2023-01-01'))!.segment).toBe(result.get(Date.parse('2023-03-01'))!.segment);
    expect(result.get(Date.parse('2023-03-01'))!.segment).not.toBe(result.get(Date.parse('2023-04-01'))!.segment);
  });

  test('simulation estimates respect training windows and actual reveal phase', () => {
    const history = Array.from({ length: 5 }, (_, i) => ({ date: String(i), value: null, prepared_actual: 105 + i, preparation_method: 'forward' }));
    const fold = { start: 1, end: 2, points: [{ actual: null, forecast: 110 }] };
    for (const phase of [0, 1, 2]) {
      const chart = replay(history, fold, phase);
      expect(chart[0].training).toBe(undefined);
      expect(chart[1].training).toBe(106);
      expect(chart[2].training).toBe(107);
      expect(chart[3].training).toBe(undefined);
      expect(chart[3].actual).toBe(phase === 2 ? 108 : undefined);
      expect(chart[3].forecast).toBe(phase >= 1 ? 110 : null);
      expect(chart[4].actual).toBe(undefined);
    }
    expect(fold.points[0].actual).toBe(null);
    expect(history[1].value).toBe(null);
  });

  test('closed test days reveal calendar zeros without changing raw validation targets', () => {
    for (const closedActual of [null, 250]) {
      const dates = ['2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31'];
      const pairs = dates.slice(1).map((date, i) => ({ origin: dates[0], date, lead: i + 1, actual: i === 2 || i === 3 ? closedActual : 100, closed: i === 2 || i === 3, forecast: i === 2 || i === 3 ? 0 : 102 }));
      const data = {
        preparation: CALENDAR, validation_method: 'simple',
        forecast_data: dates.map((date, i) => ({ date, actual_history: i === 3 || i === 4 ? 0 : 100, closed: i === 3 || i === 4 })),
        validation_summary: { training_window: 1, validation_period: 6, forecast_horizon: 6, evaluations: 1, all_forecasts: pairs }
      };
      const before = structuredClone(data), result = buildValidationReplay(data) as ValidationReplay, fold = result.folds[0];
      expect(fold.scoredCount).toBe(4);
      expect(fold.metrics.mae).toBe(2);
      for (const phase of [0, 1, 2]) {
        const chart = replay(result.history, fold, phase);
        for (const i of [3, 4]) {
          expect(chart[i].actual).toBe(phase === 2 ? 0 : undefined);
          expect(chart[i].prepared_actual_keys).toBe(undefined);
        }
        expect(chart[5].actual).toBe(phase === 2 ? 100 : undefined);
      }
      expect(data).toStrictEqual(before);
    }
  });

  test('the bands of a future period come from its five quantiles', () => {
    const rows = withForecastBands([{ date: '1', quantiles: [1, 2, 3, 4, 5] }, { date: '2', quantiles: [1, 2] }, { date: '3' }]);
    expect(rows).toStrictEqual([{ date: '1', quantiles: [1, 2, 3, 4, 5], band_80: [1, 5], band_50: [2, 4] }, { date: '2', quantiles: [1, 2] }, { date: '3' }]);
    expect(withForecastBands(undefined)).toBe(undefined);
    expect([[1, 2], [1], [1, NaN], null].map(isChartRange)).toStrictEqual([true, false, false, false]);
  });

  test('the validation is put on the timeline of the forecast with the evaluation of each period', () => {
    const validation: ValidationDataPoint[] = [{ date: '2024-01-01', actual_train: 5, fitted: 4 }, { date: '2024-02-01', actual_test: 6, val_forecast: 7 }];
    const aligned = alignedValidationData({
      sku: 'A', validation_data: validation,
      validation_forecasts: [{ origin: '2024-01-01', date: '2024-02-01', lead: 1, actual: 6, forecast: 7 }],
      forecast_data: [{ date: '2024-01-01' }, { date: '2024-02-01' }, { date: '2024-03-01' }],
    });
    expect(aligned).toStrictEqual([
      { date: '2024-01-01', actual_train: 5, fitted: 4, val_forecast: undefined, validation_origin: null, validation_segment: null },
      { date: '2024-02-01', actual_test: 6, fitted: undefined, val_forecast: 7, validation_origin: '2024-01-01', validation_segment: 0 },
      { date: '2024-03-01', fitted: null, val_forecast: null, validation_origin: null, validation_segment: null },
    ]);
    expect(alignedValidationData({ sku: 'A', forecast_data: [] })).toBe(null);
    expect(alignedValidationData(null)).toBe(null);
  });
});
