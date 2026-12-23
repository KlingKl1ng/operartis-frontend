// What a result says besides its charts: its frequency, the calendar status of
// a period, the totals of a run and the rows of the overview table.
import type { TextKey, Translator } from '../i18n';
import { DEFAULT_FREQUENCY_PROFILES, inferFrequencyFromHeaders } from './frequency';
import { averageEvaluationMetric } from './models';
import type {
  CalendarException, ContestMetric, DetectedFrequency, ForecastDataPoint, ForecastResult, Frequency, OperatingCalendar, OverviewRow, ResultPreparation,
} from './types';

export const forecastResultFrequency = (data: Pick<ForecastResult, 'preparation' | 'forecast_data'>): DetectedFrequency => {
  const frequency = data.preparation?.frequency;
  if (Object.hasOwn(DEFAULT_FREQUENCY_PROFILES, frequency as string)) return frequency as Frequency;
  // Missing observations still occupy periods in the saved run's timeline.
  const history = (data.forecast_data || []).filter((point) => Object.hasOwn(point, 'actual_history'));
  return inferFrequencyFromHeaders(history.map((point) => point.date));
};

/** The forecast periods of a result. */
export const futureForecastPoints = (points: ForecastDataPoint[] | null | undefined): Array<ForecastDataPoint & { future_forecast: number }> => (
  (points || []).filter((point): point is ForecastDataPoint & { future_forecast: number } => !!point.date && point.future_forecast != null)
);

/** The operating calendar of a product; null when there is none for it. */
export const forecastItemCalendar = (preparation: ResultPreparation | null | undefined, sku: string | null | undefined): OperatingCalendar | null => {
  const calendar = preparation?.operating_calendar;
  const item = String(preparation?.calendar_item_id ?? sku ?? '');
  return calendar?.enabled && (!calendar.ids?.length || calendar.ids.includes(item)) ? calendar : null;
};

export const forecastCalendarStatus = (
  point: { date?: string | null },
  preparation: ResultPreparation | null | undefined,
  sku: string | null | undefined,
  t: Translator,
): string => {
  const calendar = forecastItemCalendar(preparation, sku);
  if (!calendar) return '';
  const day = String(point.date || '').slice(0, 10);
  const timestamp = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day + 'T00:00:00Z') : NaN;
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== day ||
    !calendar.start || !calendar.end || day < calendar.start || day > calendar.end) return t('charts.calendar_unavailable');
  const item = String(preparation?.calendar_item_id ?? sku ?? '');
  const weeklyOpen = (calendar.weekdays || []).includes((new Date(timestamp).getUTCDay() + 6) % 7);
  let exception: CalendarException | undefined;
  for (const row of calendar.exceptions || []) {
    if (day < row.start || day > row.end || (row.ids?.length && !row.ids.includes(item))) continue;
    // Item-specific rules take precedence regardless of their list order.
    if (!exception || row.ids?.length || !exception.ids?.length) exception = row;
  }
  if (!exception) return t(weeklyOpen ? 'charts.calendar_open' : 'charts.calendar_weekly_closed');
  const open = exception.status === 'open';
  const reason = String(exception.label || '').trim();
  if (reason) return `${t(open ? 'charts.calendar_open' : 'charts.calendar_closed')} · ${reason}`;
  return t(!open ? 'charts.calendar_exception_closed' : weeklyOpen ? 'charts.calendar_exception_open' : 'charts.calendar_extra_open');
};

// The status names were written for an upper-case pill ("THÀNH CÔNG"); a tooltip reads them as a sentence.
export const statusName = (text: unknown): string => {
  const value = String(text || '');
  return value === value.toUpperCase() ? value.charAt(0) + value.slice(1).toLowerCase() : value;
};

export const formatValidationMethod = (method: string | null | undefined, t: Translator): string => {
  if (!method) return '-';
  const key = `dashboard.validation_${method}`;
  const label = t(key as TextKey);
  return label === key ? String(method) : label;
};

// A metric sort keeps rows without a figure (not run, running) at the end in both directions.
export const compareOverviewMetric = (a: number | null | undefined, b: number | null | undefined, dir: number): number => (
  a == null && b == null ? 0 : a == null ? 1 : b == null ? -1 : (a - b) * dir
);

/** '-' without results; null when no product has the figure. */
export interface RunTotals {
  totalSeries: number | '-';
  avgMape: number | null | '-';
  avgWape: number | null | '-';
  avgRmse: number | null | '-';
  avgMae: number | null | '-';
  totalForecastVolume: number | '-';
}
/** The figures above the results: products, forecast volume and the average errors. */
export const runTotals = (results: ForecastResult[] | null | undefined, skuCount = 0): RunTotals => {
  if (!(results && results.length > 0)) {
    return {
      totalSeries: skuCount > 0 ? skuCount : '-',
      avgMape: '-',
      avgWape: '-',
      avgRmse: '-',
      avgMae: '-',
      totalForecastVolume: '-',
    };
  }
  const total = results.length;
  const fcVolume = results.reduce((sum, r) => {
    const fcSum = r.forecast_data ? r.forecast_data.reduce((s, d) => s + (d.future_forecast || 0), 0) : 0;
    return sum + fcSum;
  }, 0);
  return {
    totalSeries: skuCount > 0 ? skuCount : total,
    avgMape: averageEvaluationMetric(results, 'mape'),
    avgWape: averageEvaluationMetric(results, 'wape'),
    avgRmse: averageEvaluationMetric(results, 'rmse'),
    avgMae: averageEvaluationMetric(results, 'mae'),
    totalForecastVolume: fcVolume,
  };
};

/** Product → the measure its row stands out in. */
export type ContestHighlight = Record<string, ContestMetric>;
/**
 * The rows of the overview table, one per product of the file. A product that is not selected keeps the
 * measure it had: pass the highlight of the last call as previousHighlight.
 */
export const overviewRows = ({ mappedSkus, results, runningSkus, validationMethods, contestMetric, selectedSkus, previousHighlight }: {
  mappedSkus: string[];
  results: ForecastResult[] | null | undefined;
  runningSkus: string[];
  /** Product → the validation method of its latest run. */
  validationMethods: Record<string, string | null | undefined>;
  contestMetric: ContestMetric;
  selectedSkus: string[];
  previousHighlight: ContestHighlight;
}): { rows: OverviewRow[]; highlight: ContestHighlight } => {
  if (!mappedSkus.length) return { rows: [], highlight: {} };
  const resultMap = new Map((results || []).map((r) => [String(r.sku), r]));
  const runningSet = new Set(runningSkus.map(String));
  const selectedSet = new Set(selectedSkus.map(String));
  const highlight: ContestHighlight = {};
  mappedSkus.forEach((sku) => {
    const key = String(sku);
    highlight[key] = selectedSet.has(key)
      ? contestMetric
      : (previousHighlight[key] || contestMetric);
  });
  const rows = mappedSkus.map((sku): OverviewRow => {
    const result = resultMap.get(sku);
    const trackedMethod = validationMethods[String(sku)] || null;
    const rowMetric = highlight[String(sku)];
    // While a SKU is re-running, never show stale metrics from a previous run.
    if (runningSet.has(String(sku))) {
      return {
        sku,
        status: 'running',
        validation_method: trackedMethod,
        best_ts_model: null,
        mae_validation: null,
        mse_validation: null,
        rmse_validation: null,
        mape_validation: null,
        wape_validation: null,
        evaluation_metric: rowMetric,
      };
    }
    if (result) {
      return {
        ...result,
        status: 'success',
        validation_method: result.validation_method || trackedMethod,
      };
    }
    return {
      sku,
      status: 'not_run',
      validation_method: null,
      best_ts_model: null,
      mae_validation: null,
      mse_validation: null,
      rmse_validation: null,
      mape_validation: null,
      wape_validation: null,
      evaluation_metric: rowMetric,
    };
  });
  return { rows, highlight };
};
