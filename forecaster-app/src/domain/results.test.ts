import { describe, expect, test } from 'vitest';
import { translator } from '../i18n';
import { en } from '../i18n/en';
import { evaluationMetricValue, type MetricRow } from './models';
import {
  compareOverviewMetric, forecastCalendarStatus, forecastItemCalendar, forecastResultFrequency, formatValidationMethod, overviewRows, runTotals, statusName,
} from './results';
import type { CalendarException, ForecastDataPoint, ForecastResult, OperatingCalendar, ResultPreparation } from './types';

describe('calendar status of a period', () => {
  const policy = (exceptions: CalendarException[] = []): ResultPreparation & { operating_calendar: OperatingCalendar } => ({
    calendar_item_id: 'A',
    operating_calendar: { enabled: true, start: '2026-01-01', end: '2026-12-31', weekdays: [0, 1, 2, 3, 4], ids: [], exceptions },
  });
  const exception = (start: string, status: CalendarException['status'], ids: string[] = [], label = '', end = start): CalendarException => ({ start, end, status, ids, label });
  const status = (date: string, prep: ResultPreparation = policy(), lang: 'en' | 'vi' | 'de' = 'en', value = 0) => (
    forecastCalendarStatus({ date, future_forecast: value } as ForecastDataPoint, prep, 'Display A', translator(lang))
  );

  test('calendar column applies only to enabled calendars covering this item', () => {
    expect(forecastItemCalendar(undefined, 'A')).toBe(null);
    const prep = policy();
    prep.operating_calendar.enabled = false;
    expect(forecastItemCalendar(prep, 'A')).toBe(null);
    prep.operating_calendar.enabled = true;
    prep.operating_calendar.ids = ['B'];
    expect(forecastItemCalendar(prep, 'A')).toBe(null);
    prep.operating_calendar.ids = ['A'];
    expect(forecastItemCalendar(prep, 'Different display ID')).toBe(prep.operating_calendar);
  });

  test('regular opening status comes from weekday rules, never the forecast amount', () => {
    expect(status('2026-04-01')).toBe('Open');
    expect(status('2026-04-05', policy(), 'en', 190)).toBe('Closed · weekly schedule');
  });

  test('exceptions explain closures, extra opening days and named reasons', () => {
    const prep = policy([
      exception('2026-04-02', 'closed'),
      exception('2026-04-04', 'open'),
      exception('2026-04-06', 'closed', [], 'Maintenance'),
      exception('2026-04-07', 'open'),
    ]);
    expect(status('2026-04-02', prep)).toBe('Closed · calendar exception');
    expect(status('2026-04-04', prep)).toBe('Open · extra opening day');
    expect(status('2026-04-05', prep)).toBe('Closed · weekly schedule');
    expect(status('2026-04-06', prep)).toBe('Closed · Maintenance');
    expect(status('2026-04-07', prep)).toBe('Open · calendar exception');
  });

  test('item-specific exceptions override global rules in either order, with inclusive ranges', () => {
    const rows = [exception('2026-04-01', 'closed', [], '', '2026-04-05'), exception('2026-04-02', 'open', ['A'], '', '2026-04-04')];
    for (const order of [rows, [...rows].reverse()]) {
      const prep = policy(order);
      expect(status('2026-04-01', prep)).toBe('Closed · calendar exception');
      expect(status('2026-04-02', prep)).toBe('Open · calendar exception');
      expect(status('2026-04-04', prep)).toBe('Open · extra opening day');
      expect(status('2026-04-05', prep)).toBe('Closed · calendar exception');
      prep.calendar_item_id = 'B';
      expect(status('2026-04-02', prep)).toBe('Closed · calendar exception');
    }
  });

  test('unknown or uncovered dates are not misrepresented as calendar openings', () => {
    for (const date of ['2025-12-31', '2027-01-01', '2026-02-30', 'invalid', '']) {
      expect(status(date)).toBe('Not available');
    }
    expect(status('2026-01-01')).toBe('Open');
    expect(status('2026-12-31')).toBe('Open');
  });

  test('system labels translate while user-authored exception reasons remain intact', () => {
    expect(status('2026-04-05', policy(), 'vi')).toBe('Đóng cửa · lịch hằng tuần');
    expect(status('2026-04-05', policy(), 'de')).toBe('Geschlossen · Wochenplan');
    const prep = policy([exception('2026-04-02', 'closed', [], 'Nghỉ lễ <special>')]);
    expect(status('2026-04-02', prep, 'vi')).toBe('Đóng cửa · Nghỉ lễ <special>');
    expect(status('2026-04-02', prep, 'de')).toBe('Geschlossen · Nghỉ lễ <special>');
    for (const lang of ['en', 'vi', 'de'] as const) {
      for (const key of (Object.keys(en.charts) as Array<keyof typeof en.charts>).filter((key) => key.startsWith('calendar_'))) {
        expect(translator(lang)(`charts.${key}`)).toBeTruthy();
      }
    }
  });
});

describe('frequency of a result', () => {
  const resultFrequency = forecastResultFrequency;
  const daily = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString());

  test('run summary retains missing historical dates when detecting frequency', () => {
    const data = { forecast_data: daily.map((date, i): ForecastDataPoint => ({ date, actual_history: i === 5 || i === 20 ? null : 100 })) };
    data.forecast_data.push({ date: '2025-03-01', future_forecast: 120 });
    const before = JSON.stringify(data);
    expect(resultFrequency(data)).toBe('daily');
    expect(JSON.stringify(data)).toBe(before);
    const monthly = { forecast_data: ['2026-01-01', '2026-02-01', '2026-03-01'].map((date, i) => ({ date, actual_history: i === 1 ? null : 100 })) };
    expect(resultFrequency(monthly)).toBe('monthly');
  });

  test('run summary uses the saved preparation frequency for the selected result', () => {
    const data: Pick<ForecastResult, 'preparation' | 'forecast_data'> = { preparation: { frequency: 'daily' }, forecast_data: [{ date: '2026-01-01', actual_history: null }] };
    expect(resultFrequency(data)).toBe('daily');
    expect(resultFrequency({ ...data, preparation: { frequency: 'business_daily' } })).toBe('business_daily');
    expect(resultFrequency({ ...data, preparation: { frequency: null } })).toBe('unsupported');
    expect(resultFrequency({ ...data, preparation: { frequency: 'invalid' as 'daily' } })).toBe('unsupported');
    expect(resultFrequency({ forecast_data: [{ date: '2026-01-01', future_forecast: 100 }] })).toBe('unsupported');
  });
});

describe('totals of a run', () => {
  // Text among the figures is what a damaged result could hold.
  const kpis = (rows: MetricRow[], skuCount: number) => runTotals(rows as ForecastResult[], skuCount);

  test('unavailable metrics are excluded independently, while zero is counted', () => {
    const result = kpis([{ mape_validation: 20, mae_validation: 10, rmse_validation: 12 },
    { mape_validation: null, mae_validation: 0, rmse_validation: 0 }], 2);
    expect(result.avgMape).toBe(20);
    expect(result.avgMae).toBe(5);
    expect(result.avgRmse).toBe(6);
  });

  test('WAPE comes from the server, or from the scored pairs of a result saved before it existed', () => {
    const pairs = [{ actual: 800, forecast: 760 }, { actual: 10, forecast: 600 }, { actual: 800, forecast: 840 }];
    expect(evaluationMetricValue({ wape_validation: 12.5, validation_forecasts: pairs }, 'wape')).toBe(12.5);
    expect(evaluationMetricValue({ validation_forecasts: pairs }, 'wape')).toBe((40 + 590 + 40) / 1610 * 100);
    // The server said there is none (every actual value was zero): the page does not make one up.
    expect(evaluationMetricValue({ wape_validation: null, validation_forecasts: pairs }, 'wape')).toBe(null);
    expect(evaluationMetricValue({ validation_forecasts: [{ actual: 0, forecast: 5 }] }, 'wape')).toBe(null);
    expect(evaluationMetricValue({ validation_forecasts: [] }, 'wape')).toBe(null);
    expect(evaluationMetricValue({}, 'wape')).toBe(null);
    const result = kpis([{ wape_validation: 20 }, { validation_forecasts: [{ actual: 100, forecast: 60 }] }, { wape_validation: null }], 3);
    expect(result.avgWape).toBe(30);
  });

  test('entirely unavailable metrics remain unavailable', () => {
    const result = kpis([{ mape_validation: null, mae_validation: null, rmse_validation: null }], 1);
    expect(result.avgMape).toBe(null);
    expect(result.avgMae).toBe(null);
    expect(result.avgRmse).toBe(null);
  });

  test('nonfinite metrics and negative legacy MSE cannot contaminate averages', () => {
    const result = kpis([{ mae_validation: Infinity, mape_validation: 'NaN', mse_validation: -2 },
    { mae_validation: 4, mape_validation: 10, mse_validation: 9 }], 2);
    expect(result.avgMae).toBe(4);
    expect(result.avgMape).toBe(10);
    expect(result.avgRmse).toBe(3);
  });

  test('the forecast volume adds up the future periods; without results there is nothing to say', () => {
    const rows = [
      { sku: 'A', forecast_data: [{ date: '1', actual_history: 9 }, { date: '2', future_forecast: 5 }, { date: '3', future_forecast: 2.5 }] },
      { sku: 'B' }, { sku: 'C', forecast_data: [{ date: '2', future_forecast: null }] },
    ];
    expect(runTotals(rows, 0)).toStrictEqual({ totalSeries: 3, avgMape: null, avgWape: null, avgRmse: null, avgMae: null, totalForecastVolume: 7.5 });
    expect(runTotals(rows, 20).totalSeries).toBe(20);
    const none = { avgMape: '-', avgWape: '-', avgRmse: '-', avgMae: '-', totalForecastVolume: '-' };
    expect(runTotals(null, 0)).toStrictEqual({ totalSeries: '-', ...none });
    expect(runTotals([], 4)).toStrictEqual({ totalSeries: 4, ...none });
  });
});

describe('overview table', () => {
  test('rows without a figure stay last when sorting by an error measure, in both directions', () => {
    const rows = [{ v: 5 }, { v: null }, { v: 1 }, { v: undefined }, { v: 9 }];
    const sorted = (dir: number) => [...rows].sort((a, b) => compareOverviewMetric(a.v, b.v, dir)).map((row) => row.v ?? null);
    expect(sorted(1)).toStrictEqual([1, 5, 9, null, null]);
    expect(sorted(-1)).toStrictEqual([9, 5, 1, null, null]);
  });

  test('a product is running, has a result or has not been run; a running one shows no old figures', () => {
    const results: ForecastResult[] = [{ sku: 'A', rmse_validation: 3, validation_method: 'simple' }, { sku: 'B', rmse_validation: 4 }];
    const { rows, highlight } = overviewRows({
      mappedSkus: ['A', 'B', 'C'], results, runningSkus: ['A'], validationMethods: { A: 'walk_forward', B: 'rolling_window' },
      contestMetric: 'mae', selectedSkus: ['A', 'C'], previousHighlight: { A: 'rmse', B: 'rmse' },
    });
    expect(rows.map((row) => [row.sku, row.status, row.validation_method, row.rmse_validation])).toStrictEqual([
      ['A', 'running', 'walk_forward', null], ['B', 'success', 'rolling_window', 4], ['C', 'not_run', null, null],
    ]);
    // A product that is not selected keeps the measure of its last run.
    expect(highlight).toStrictEqual({ A: 'mae', B: 'rmse', C: 'mae' });
    expect(rows[2].evaluation_metric).toBe('mae');
    expect(overviewRows({ mappedSkus: [], results, runningSkus: [], validationMethods: {}, contestMetric: 'mae', selectedSkus: [], previousHighlight: highlight }))
      .toStrictEqual({ rows: [], highlight: {} });
  });

  test('names of a status and of a validation method', () => {
    expect(statusName('THÀNH CÔNG')).toBe('Thành công');
    expect(statusName('Not run')).toBe('Not run');
    expect(statusName(null)).toBe('');
    expect(formatValidationMethod(null, translator('en'))).toBe('-');
    expect(formatValidationMethod('odd', translator('en'))).toBe('odd');
    expect(formatValidationMethod('walk_forward', translator('de'))).toBe(translator('de')('dashboard.validation_walk_forward'));
  });
});
