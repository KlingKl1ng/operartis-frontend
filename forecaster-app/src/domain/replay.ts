// The data of the charts: the validation played back evaluation by evaluation,
// filled-in values, forecast bands and the segments of the validation line.
import { calculatedOf } from './structure';
import type { ForecastDataPoint, ForecastResult, ValidationDataPoint, ValidationPair } from './types';

/** The time of a timestamp from the server, which leaves out the zone: it is UTC. NaN when it is none. */
export const validationTimestamp = (value: unknown): number => {
  if (typeof value !== 'string') return NaN;
  const iso = value.includes('T') && !/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? `${value}Z` : value;
  return Date.parse(iso);
};
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export interface ReplayHistoryPoint {
  date: string;
  value: number | null;
  time?: number;
  prepared_actual?: number | null;
  preparation_method?: string;
  closed?: boolean;
}
export type ReplayTarget = ValidationPair & { time: number };
export interface ReplayFold {
  /** Positions in the history of the first and last training period. */
  start: number;
  end: number;
  points: ReplayTarget[];
  scoredCount: number;
  metrics: { rmse: number | null; mae: number | null; mape: number | null; wape: number | null };
}
export interface ValidationReplay {
  history: ReplayHistoryPoint[];
  folds: ReplayFold[];
  /** Lower and upper end of the value axis, the same for every evaluation. */
  domain: [number, number];
}

// Keep every origin separate: overlapping target dates are distinct forecasts.
/** Null when the result does not hold everything a true replay needs. */
export const buildValidationReplay = (
  data: Pick<ForecastResult, 'preparation' | 'validation_data' | 'forecast_data' | 'validation_summary' | 'validation_forecasts' | 'validation_method'>,
): ValidationReplay | null => {
  const preserveMissing = !!data.preparation;
  const historyMap = new Map<number, ReplayHistoryPoint & { time: number }>();
  for (const point of [...(data.validation_data || []), ...(data.forecast_data || [])] as Array<ValidationDataPoint & ForecastDataPoint>) {
    const value = point.actual_history ?? point.actual_train ?? point.actual_test;
    const time = validationTimestamp(point.date);
    const isHistory = ['actual_history', 'actual_train', 'actual_test'].some((key) => Object.hasOwn(point, key));
    if (Number.isFinite(time) && (finite(value) || (preserveMissing && isHistory))) historyMap.set(time, { date: point.date, value: finite(value) ? value : null, time, prepared_actual: point.prepared_actual, preparation_method: point.preparation_method, closed: point.closed });
  }
  const history = [...historyMap.values()].sort((a, b) => a.time - b.time);
  const groups = new Map<number, ReplayTarget[]>();
  const pairs = data.validation_summary?.all_forecasts || data.validation_forecasts;
  if (!history.length || !Array.isArray(pairs) || !pairs.length) return null;
  for (const pair of pairs) {
    const origin = validationTimestamp(pair.origin), time = validationTimestamp(pair.date);
    if (!Number.isFinite(origin) || !Number.isFinite(time) || time <= origin || !(finite(pair.actual) || (preserveMissing && pair.actual === null)) || !finite(pair.forecast) || !Number.isInteger(pair.lead) || pair.lead < 1) return null;
    if (!groups.has(origin)) groups.set(origin, []);
    groups.get(origin)!.push({ ...pair, time });
  }
  const summary = data.validation_summary || {};
  if (summary.evaluations != null && summary.evaluations !== groups.size) return null;
  const method = data.validation_method;
  if (!['simple', 'walk_forward', 'rolling_window'].includes(method as string)) return null;
  const positions = new Map(history.map((point, i) => [point.time, i]));
  const trainingWindow = summary.training_window as number, validationPeriod = summary.validation_period as number;
  const initialStart = history.length - trainingWindow - validationPeriod;
  if (!Number.isInteger(trainingWindow) || trainingWindow < 1 || !Number.isInteger(validationPeriod) || validationPeriod < 1 || initialStart < 0) return null;
  const folds: ReplayFold[] = [];
  // A ratio hardly moves next to its distance from zero, so its chart starts near its values.
  const near = calculatedOf(data as ForecastResult)?.role === 'ratio';
  let low = near ? Infinity : 0, high = near ? -Infinity : 0;
  history.forEach((point) => { for (const value of [point.value, point.prepared_actual]) if (finite(value)) { low = Math.min(low, value); high = Math.max(high, value); } });
  for (const [origin, points] of [...groups].sort(([a], [b]) => a - b)) {
    points.sort((a, b) => a.lead - b.lead);
    const end = positions.get(origin);
    if (end == null) return null;
    const start = method === 'rolling_window' ? end - trainingWindow + 1 : initialStart;
    if (end < initialStart + trainingWindow - 1 || !Number.isInteger(start) || start < 0 || (summary.forecast_horizon != null && points.length !== summary.forecast_horizon)) return null;
    if (points.some((p, i) => p.lead !== i + 1 || positions.get(p.time) !== end + i + 1)) return null;
    let squared = 0, absolute = 0, actualTotal = 0, percentage = 0, percentageCount = 0, scoredCount = 0;
    points.forEach((point) => {
      low = Math.min(low, point.forecast); high = Math.max(high, point.forecast);
      if (!finite(point.actual) || point.closed) return;
      scoredCount++;
      const error = point.forecast - point.actual;
      squared += error * error; absolute += Math.abs(error); actualTotal += Math.abs(point.actual);
      // Match backend metrics: zero actuals do not contribute to MAPE.
      if (Math.abs(point.actual) > 1e-12) { percentage += Math.abs(error / point.actual) * 100; percentageCount++; }
      low = Math.min(low, point.forecast, point.actual); high = Math.max(high, point.forecast, point.actual);
    });
    folds.push({ start, end, points, scoredCount, metrics: { rmse: scoredCount ? Math.sqrt(squared / scoredCount) : null, mae: scoredCount ? absolute / scoredCount : null, mape: percentageCount ? percentage / percentageCount : null, wape: actualTotal > 1e-12 ? absolute / actualTotal * 100 : null } });
  }
  const padding = (high - low || 1) * 0.08;
  return { history, folds, domain: [near || low < 0 ? low - padding : 0, high + padding] };
};

interface PreparedPoint {
  prepared_actual?: number | null;
  closed?: boolean;
}
/** The keys of a point whose value was filled in. */
export type WithPreparedKeys<T> = T & { prepared_actual_keys?: string[] };

// Display prepared values in Actual without changing observations used by metrics.
export function preparedActualChartData<T extends PreparedPoint>(rows: readonly T[], keys?: string[]): Array<WithPreparedKeys<T>>;
export function preparedActualChartData<T extends PreparedPoint>(rows: readonly T[] | null | undefined, keys?: string[]): Array<WithPreparedKeys<T>> | undefined;
export function preparedActualChartData<T extends PreparedPoint>(
  rows: readonly T[] | null | undefined,
  keys = ['actual_train', 'actual_test', 'actual_history'],
): Array<WithPreparedKeys<T>> | undefined {
  return rows?.map((point) => {
    if (point.closed || !Number.isFinite(point.prepared_actual)) return point;
    const prepared_actual_keys = keys.filter((key) => Object.hasOwn(point, key) && (point as Record<string, unknown>)[key] == null);
    if (!prepared_actual_keys.length) return point;
    return { ...point, ...Object.fromEntries(prepared_actual_keys.map((key) => [key, point.prepared_actual])), prepared_actual_keys };
  });
}

export interface ReplayChartPoint {
  date: string;
  position: number;
  prepared_actual?: number | null;
  preparation_method?: string;
  closed?: boolean;
  training?: number | null;
  forecast: number | null;
  actual?: number | null;
}
/** One evaluation. Phase 0 shows the training periods, 1 adds the forecast, 2 the actual values. */
export const buildReplayChartData = (
  history: readonly ReplayHistoryPoint[],
  fold: { start: number; end: number; points: Array<Pick<ValidationPair, 'actual' | 'forecast' | 'closed'>> },
  phase: number,
): Array<WithPreparedKeys<ReplayChartPoint>> => preparedActualChartData(history.map((point, i): ReplayChartPoint => {
  const target = fold.points[i - fold.end - 1] as (typeof fold.points)[number] | undefined;
  return {
    date: point.date, position: i,
    prepared_actual: point.prepared_actual, preparation_method: point.preparation_method, closed: point.closed,
    ...(i >= fold.start && i <= fold.end ? { training: point.value } : {}),
    forecast: phase >= 1 && target ? target.forecast : null,
    // Closed-day display values come from calendar-adjusted history;
    // raw fold targets remain untouched for accuracy calculations.
    ...(phase >= 2 && target ? { actual: target.closed ? point.value : target.actual } : {}),
  };
}), ['training', 'actual']);

/** A lower and an upper value. */
export type ChartRange = [number, number];
export type WithBands<T> = T & { band_80?: ChartRange; band_50?: ChartRange };

// The bands of the future periods as [lower, upper], from the quantiles at 10%, 25%, 50%, 75% and 90%.
export function withForecastBands<T extends { quantiles?: number[] }>(rows: readonly T[]): Array<WithBands<T>>;
export function withForecastBands<T extends { quantiles?: number[] }>(rows: readonly T[] | null | undefined): Array<WithBands<T>> | undefined;
export function withForecastBands<T extends { quantiles?: number[] }>(rows: readonly T[] | null | undefined): Array<WithBands<T>> | undefined {
  return rows?.map((point): WithBands<T> => (Array.isArray(point.quantiles) && point.quantiles.length === 5
    ? { ...point, band_80: [point.quantiles[0], point.quantiles[4]], band_50: [point.quantiles[1], point.quantiles[3]] }
    : point));
}
export const isChartRange = (value: unknown): value is ChartRange => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);

// The chart cannot draw a line or filled area for a point whose adjacent
// values are empty. Keep each isolated observation visible without adding
// markers to ordinary multi-period line segments.
export const isIsolatedChartPoint = (data: readonly object[], key: string, index: number): boolean => {
  const at = (position: number) => Number.isFinite((data[position] as Record<string, unknown> | undefined)?.[key]);
  return at(index) && !at(index - 1) && !at(index + 1);
};

export interface OriginPlacement {
  time: number;
  /** The last period the forecast knew. */
  origin: string;
  /** Evaluations whose periods overlap or follow without a gap in the forecasts share a segment. */
  segment?: number;
}
/** For each forecast period of the validation, the latest evaluation that covers it. */
export const latestValidationOriginByTime = (data: Pick<ForecastResult, 'validation_summary' | 'validation_forecasts'> | null | undefined): Map<number, OriginPlacement> => {
  const latest = new Map<number, OriginPlacement>();
  const pairs = data?.validation_summary?.all_forecasts || data?.validation_forecasts || [];
  const groups = new Map<number, { start: number; end: number }>();
  for (const pair of pairs) {
    const time = validationTimestamp(pair.date);
    const originTime = validationTimestamp(pair.origin);
    if (!Number.isFinite(time) || !Number.isFinite(originTime) || !Number.isFinite(pair.forecast)) continue;
    const previous = latest.get(time);
    if (!previous || originTime >= previous.time) latest.set(time, { time: originTime, origin: pair.origin });
    const group = groups.get(originTime) || { start: time, end: time };
    group.start = Math.min(group.start, time);
    group.end = Math.max(group.end, time);
    groups.set(originTime, group);
  }
  let segment = -1;
  let coveredUntil = -Infinity;
  const segmentByOrigin = new Map<number, number>();
  for (const [originTime, group] of [...groups].sort(([a], [b]) => a - b)) {
    if (group.start > coveredUntil) segment++;
    segmentByOrigin.set(originTime, segment);
    coveredUntil = Math.max(coveredUntil, group.end);
  }
  for (const placement of latest.values()) {
    placement.segment = segmentByOrigin.get(placement.time);
  }
  return latest;
};

export interface AlignedValidationPoint extends Partial<ValidationDataPoint> {
  date: string;
  fitted: number | null | undefined;
  val_forecast: number | null | undefined;
  validation_origin: string | null;
  validation_segment: number | null;
}
/** The validation on the timeline of the forecast chart; null when the result has no validation. */
export const alignedValidationData = (data: ForecastResult | null | undefined): AlignedValidationPoint[] | null => {
  if (!data || !data.forecast_data || !data.validation_data) return null;
  const valMap = new Map(data.validation_data.map((d) => [d.date, d]));
  const validationOrigins = latestValidationOriginByTime(data);
  return data.forecast_data.map((fd) => {
    const vd = valMap.get(fd.date);
    const validationPlacement = validationOrigins.get(validationTimestamp(fd.date));
    return {
      ...vd, // Preserve preparation metadata and each point's train/test role.
      date: fd.date, // Use forecast date as master axis
      fitted: vd ? vd.fitted : null,
      val_forecast: vd ? vd.val_forecast : null,
      validation_origin: validationPlacement?.origin || null,
      validation_segment: validationPlacement?.segment ?? null,
    };
  });
};

interface SegmentPoint {
  val_forecast?: number | null;
  validation_segment?: number | null;
  validation_origin?: string | null;
}
export interface ValidationSegment {
  /** The data key of the line. */
  key: string;
  origin: string | number;
}
// Overlapping evaluations form one continuous validation chain. Assign a
// separate data key only after a gap between non-overlapping evaluations.
export function segmentedValidationForecastData<T extends SegmentPoint>(rows: readonly T[]): { data: T[]; series: ValidationSegment[] };
export function segmentedValidationForecastData<T extends SegmentPoint>(rows: readonly T[] | null | undefined): { data: T[] | null | undefined; series: ValidationSegment[] };
export function segmentedValidationForecastData<T extends SegmentPoint>(rows: readonly T[] | null | undefined): { data: T[] | null | undefined; series: ValidationSegment[] } {
  if (!rows) return { data: rows, series: [] };
  const keyByOrigin = new Map<string | number, string>();
  const series: ValidationSegment[] = [];
  const data = rows.map((point) => {
    if (!Number.isFinite(point.val_forecast)) return point;
    const origin = point.validation_segment ?? point.validation_origin ?? 'legacy';
    if (!keyByOrigin.has(origin)) {
      const key = `val_forecast_segment_${series.length}`;
      keyByOrigin.set(origin, key);
      series.push({ key, origin });
    }
    return { ...point, [keyByOrigin.get(origin)!]: point.val_forecast };
  });
  return { data, series };
}
