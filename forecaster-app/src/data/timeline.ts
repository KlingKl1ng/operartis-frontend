// The time line all items of the board share, and the line of each item on it.
import type { StripData } from '../components/Strip';
import { showsAverage } from '../domain/forecastTypes';
import { calculatedOf } from '../domain/structure';
import type { ForecastResult, ForecastType } from '../domain/types';
import type { Histories } from './useForecaster';

/** The same period can be written with and without its time of day. */
export const dayKey = (date: string) => date.replace(/T00:00:00(?:\.0+)?Z?$/, '').replace(/ 00:00:00$/, '');

export interface Timeline {
  dates: string[];
  positions: Map<string, number>;
  /** Position of the first forecast period, or the length when nothing is forecast yet. */
  forecastFrom: number;
  /** Positions of the tested periods, over all items. */
  testedFrom: number | null;
  testedTo: number | null;
}

export function buildTimeline(histories: Histories, results: ForecastResult[] | null): Timeline {
  const past = new Set<string>();
  const future = new Set<string>();
  const tested = new Set<string>();
  for (const list of histories.values()) for (const point of list) past.add(dayKey(point.date));
  for (const result of results || []) {
    for (const point of result.forecast_data || []) (point.future_forecast != null ? future : past).add(dayKey(point.date));
    for (const point of result.validation_data || []) if (point.val_forecast != null) tested.add(dayKey(point.date));
  }
  const dates = [...new Set([...past, ...future])].sort();
  const positions = new Map(dates.map((date, index) => [date, index]));
  const at = [...tested].map((date) => positions.get(date) ?? -1).filter((index) => index >= 0);
  const next = [...future].map((date) => positions.get(date)!);
  return {
    dates, positions,
    forecastFrom: next.length ? next.reduce((least, index) => Math.min(least, index), dates.length) : dates.length,
    testedFrom: at.length ? at.reduce((least, index) => Math.min(least, index), dates.length) : null,
    testedTo: at.length ? at.reduce((most, index) => Math.max(most, index), 0) : null,
  };
}

export function stripOf(line: Timeline, history: Array<{ date: string; value: number | null }> | undefined, result: ForecastResult | null): StripData {
  const empty = () => new Array<number | null>(line.dates.length).fill(null);
  const data: StripData = { length: line.dates.length, actual: empty(), tested: empty(), forecast: empty(), band: new Array(line.dates.length).fill(null) };
  const put = (list: Array<number | null | undefined>, date: string, value: number | null | undefined) => {
    const at = line.positions.get(dayKey(date));
    if (at != null && value != null) list[at] = value;
  };
  for (const point of history || []) put(data.actual, point.date, point.value);
  for (const point of result?.forecast_data || []) {
    put(data.actual, point.date, point.actual_history ?? point.prepared_actual);
    put(data.forecast, point.date, point.future_forecast);
    const at = line.positions.get(dayKey(point.date));
    if (at != null && point.quantiles?.length === 5) data.band[at] = [point.quantiles[0], point.quantiles[4]];
  }
  for (const point of result?.validation_data || []) put(data.tested, point.date, point.val_forecast);
  return data;
}

/** The change from one sum to the next. After a loss it is measured on the size of the loss: from -100 to -50 is +50 %. */
export function changeFrom(before: number[], total: number): number | null {
  const sum = before.reduce((all, value) => all + value, 0);
  if (sum > 0 && before.every((value) => value >= 0)) return total / sum - 1;
  // Gains and losses that nearly cancel out leave a small sum, and a share of it would say nothing.
  const size = before.reduce((all, value) => all + Math.abs(value), 0);
  return size > 0 && Math.abs(sum) >= 0.05 * size ? (total - sum) / Math.abs(sum) : null;
}

/** The forecast in total, or on average over its periods, and how it compares with the same number of periods before it. */
export function outlook(result: ForecastResult, average = false): { total: number; change: number | null } {
  const future = (result.forecast_data || []).filter((point) => point.future_forecast != null);
  const past = (result.forecast_data || []).filter((point) => point.future_forecast == null);
  const sum = future.reduce((all, point) => all + (point.future_forecast || 0), 0);
  const total = average && future.length ? sum / future.length : sum;
  const before = past.slice(-future.length).map((point) => point.actual_history ?? point.prepared_actual);
  if (!future.length || before.length < future.length || before.some((value) => value == null)) return { total, change: null };
  return { total, change: changeFrom(before as number[], sum) };
}

export interface Outlook {
  total: number | null;
  change: number | null;
  /** The total is an average over the periods. */
  average: boolean;
  /** The change is in percentage points (0.01 is one point), not a share of what was. */
  points: boolean;
}
/** The figure that stands for the coming periods of a result, and its change. A ratio is divided over all periods at once. */
export function outlookOf(type: ForecastType, result: ForecastResult): Outlook {
  const made = calculatedOf(result);
  if (made?.role === 'ratio') {
    const { value, before } = made.outlook;
    const change = value == null || before == null ? null : made.percent ? (value - before) / 100 : before > 0 ? value / before - 1 : null;
    return { total: value, change, average: false, points: !!made.percent };
  }
  const average = showsAverage(type, result);
  return { ...outlook(result, average), average, points: false };
}
