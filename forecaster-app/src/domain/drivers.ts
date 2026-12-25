// Drivers in a result. A what-if is worked out from the saved result alone (see driver_report in
// the backend): on the units scale a forecast moves by coefficient x (value - planned value), on
// the percent scale by the factor exp(coefficient x (v - planned v)), with v the logarithm of
// the value where the driver is logged.
import type { TextKey, Translator } from '../i18n';
import { fmtNumber } from './format';
import type { DriverColumn, DriverPlan, DriverReport, ValueDomain } from './types';

// Future periods in which a driver that has a plan takes an assumed value: the horizon runs past the plan.
export const driverPlanGaps = (
  drivers: { columns?: Array<Pick<DriverColumn, 'planned' | 'future_planned'>> } | null | undefined,
  periods: number,
): Set<number> => {
  const planned = (drivers?.columns || []).filter((column) => column.planned && Array.isArray(column.future_planned));
  return new Set(Array.from({ length: periods }, (_, index) => index)
    .filter((index) => planned.some((column) => column.future_planned![index] === false)));
};

// The sidebar note for a forecast horizon longer than the plan in the file. plan: {most, fewest} periods planned.
export const forecastPlanNote = (plan: DriverPlan | null | undefined, steps: string | number, t: Translator): string => {
  const horizon = Number(steps);
  if (!plan || !Number.isInteger(horizon) || horizon < 1) return '';
  const most = Number(plan.most) || 0, fewest = Math.min(most, Number(plan.fewest ?? most) || 0);
  if (most === 0) return t('sidebar.plan_gap_none');
  if (horizon > most) {
    const periods = horizon === most + 1
      ? t('sidebar.plan_gap_period').replace('{from}', String(most + 1))
      : t('sidebar.plan_gap_periods').replace('{from}', String(most + 1)).replace('{to}', String(horizon));
    return t('sidebar.plan_gap').replace('{planned}', String(most)).replace('{periods}', periods);
  }
  return horizon > fewest ? t('sidebar.plan_gap_some').replace('{fewest}', String(fewest)) : '';
};

/** A driver with an effect, whose plan can be changed. */
export type ScenarioColumn = DriverColumn & { coefficient: number; future: Array<number | null> };
/** What the user typed: driver name → forecast period → value. */
export type DriverEdits = Record<string, Record<number | string, string | number | null | undefined> | undefined>;

export const driverScenarioColumns = (drivers: DriverReport | null | undefined): ScenarioColumn[] => (drivers?.used ? drivers.columns || [] : [])
  .filter((column): column is ScenarioColumn => column.status === 'estimated' && Number.isFinite(column.coefficient) && Array.isArray(column.future));

export interface ScenarioValue {
  planned: number | null | undefined;
  /** The typed value, or the planned one while the entry is no value. */
  value: number | null | undefined;
  edited: boolean;
  valid: boolean;
}
export const driverScenarioValue = (
  column: Pick<ScenarioColumn, 'name' | 'type' | 'future' | 'logged'>,
  index: number,
  edits: DriverEdits | null | undefined,
): ScenarioValue => {
  const planned = column.future[index];
  const raw = edits?.[column.name]?.[index];
  if (raw == null || raw === '') return { planned, value: planned, edited: false, valid: true };
  const value = Number(raw);
  const valid = Number.isFinite(value) && (!column.logged || value > 0) && (column.type !== 'event' || value === 0 || value === 1) && (column.type !== 'amount' || value >= 0);
  return { planned, value: valid ? value : planned, edited: valid && value !== planned, valid };
};

export interface ScenarioRow {
  date: string;
  planned: number;
  scenario: number;
  change: number;
}
export const driverScenarioForecast = (
  drivers: DriverReport,
  forecasts: ReadonlyArray<{ date: string; future_forecast: number }>,
  edits: DriverEdits | null | undefined,
  valueDomain: ValueDomain | undefined,
  { decimals = 0, upperLimit }: { decimals?: number; upperLimit?: number } = {},
): ScenarioRow[] => {
  const columns = driverScenarioColumns(drivers);
  // The what-if is rounded as the forecast is: to the decimals of the history, or not at all.
  const rounded = (value: number) => Number(value.toFixed(decimals));
  const rounding = forecasts.every((point) => rounded(point.future_forecast) === point.future_forecast);
  return forecasts.map((point, index) => {
    let shift = 0;
    for (const column of columns) {
      const { planned, value, edited } = driverScenarioValue(column, index, edits);
      if (!edited || planned == null || value == null || (column.logged && !(planned > 0))) continue;
      shift += column.coefficient * (column.logged ? Math.log(value) - Math.log(planned) : value - planned);
    }
    // The effects act on the forecast before bias correction and rounding: that figure is the
    // baseline plus the parts of the drivers. The shift it gets is then added to the final forecast.
    const part = drivers.contributions?.[index], base = drivers.baseline?.[index];
    const raw = part && Number.isFinite(base)
      ? Object.keys(part).reduce((sum, name) => (name === 'date' ? sum : sum + (Number(part[name]) || 0)), base as number) : point.future_forecast;
    let scenario = point.future_forecast + (drivers.scale === 'percent' ? raw * (Math.exp(shift) - 1) : shift);
    if (valueDomain !== 'signed') scenario = Math.max(0, scenario);
    if (upperLimit != null) scenario = Math.min(upperLimit, scenario);
    if (rounding) scenario = decimals ? rounded(scenario) : Math.round(scenario);
    return { date: point.date, planned: point.future_forecast, scenario, change: scenario - point.future_forecast };
  });
};

export const driverSigned = (value: number, locale: string, digits = 1, least = 0): string => {
  const text = fmtNumber(value, least, digits, locale);
  // A figure that rounds to nothing carries no sign.
  return /[1-9]/.test(text) ? (value > 0 ? '+' : '') + text : text.replace(/^[-−]/, '');
};

type EffectColumn = Pick<DriverColumn, 'type' | 'status' | 'effect' | 'effect_low' | 'effect_high' | 'effect_unit'>;
// Decimals of an effect: an elasticity has two; a small effect per unit, such as 0.26 units for
// each dollar of spend, gets enough to keep two significant digits, up to `most`: a share such as a yield
// moves by a few millionths for one more unit.
export const FINE_EFFECT_DIGITS = 8;
export const driverEffectDigits = (column: Pick<EffectColumn, 'effect' | 'effect_unit' | 'effect_low' | 'effect_high'>, most = 4): number => {
  if (column.effect_unit === 'elasticity') return 2;
  // Where the effect itself is nothing, its range still has a size.
  const range = most > 4 ? Math.max(Math.abs(Number(column.effect_low) || 0), Math.abs(Number(column.effect_high) || 0)) : 0;
  const size = Math.abs(Number(column.effect) || 0) || range;
  return size >= 1 || size === 0 ? 1 : Math.min(most, 1 - Math.floor(Math.log10(size)));
};
export const driverEffectText = (column: EffectColumn, t: Translator, most?: number): string => {
  if (column.status !== 'estimated' || column.effect == null) return t(`drivers.status_${column.status}` as TextKey);
  const elastic = column.effect_unit === 'elasticity';
  const key = elastic ? 'effect_elasticity' : `effect_${column.effect_unit === 'percent' ? 'percent' : 'units'}_${column.type === 'event' ? 'event' : 'level'}`;
  return t(`drivers.${key}` as TextKey).replace('{value}', driverSigned(column.effect, t.numberLocale, driverEffectDigits(column, most)));
};
export const driverRangeText = (column: EffectColumn, t: Translator, most?: number): string => (
  column.status !== 'estimated' || column.effect_low == null || column.effect_high == null ? '—'
    : `${driverSigned(column.effect_low, t.numberLocale, driverEffectDigits(column, most))} – ${driverSigned(column.effect_high, t.numberLocale, driverEffectDigits(column, most))}`
);

/** The changed plan and both forecasts as the text of a CSV file (without a byte order mark). */
export const driverScenarioCsv = (
  columns: ReadonlyArray<Pick<ScenarioColumn, 'name' | 'type' | 'future' | 'logged'>>,
  rows: readonly ScenarioRow[],
  edits: DriverEdits | null | undefined,
  labels: { period: string; plan: string; scenario: string; change: string },
): string => {
  const quote = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  // A header that came from the file must not be read as a formula by a spreadsheet.
  const text = (value: string) => (/^[=+@-]/.test(String(value)) ? "'" + value : value);
  const lines = rows.map((row, index) => [row.date, ...columns.map((column) => driverScenarioValue(column, index, edits).value), row.planned, row.scenario, row.change]);
  return [[labels.period, ...columns.map((column) => column.name), labels.plan, labels.scenario, labels.change].map(text), ...lines]
    .map((line) => line.map(quote).join(',')).join('\r\n');
};
