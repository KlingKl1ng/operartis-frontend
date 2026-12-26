// The frequency of the data: read from the dates in a file, with the limits
// each frequency has, and the split into training and test periods.
import { SSF, utils, type WorkBook } from 'xlsx';
import type { Cell, DetectedFrequency, Frequency, FrequencyProfile, FrequencyProfiles, ParsedCapabilities, ValidationSplit } from './types';

export const DEFAULT_FREQUENCY_PROFILES: FrequencyProfiles = {
  hourly: { seasonal_period: 24, label: 'Hourly', max_history_columns: 720, max_train_horizon: 720, max_test_horizon: 48, max_forecast_horizon: 48, mlp_lag_window: 24, prophet_min_points: 336 },
  daily: { seasonal_period: 7, label: 'Daily', max_history_columns: 730, max_train_horizon: 730, max_test_horizon: 184, max_forecast_horizon: 180, mlp_lag_window: 14, prophet_min_points: 14 },
  business_daily: { seasonal_period: 5, label: 'Business daily (Mon-Fri)', max_history_columns: 730, max_train_horizon: 730, max_test_horizon: 184, max_forecast_horizon: 180, mlp_lag_window: 10, prophet_min_points: 10 },
  yearly: { seasonal_period: 1, label: 'Yearly', max_history_columns: 100, max_train_horizon: 100, max_test_horizon: 20, max_forecast_horizon: 20, mlp_lag_window: 4, prophet_min_points: 8 },
  weekly: { seasonal_period: 52, label: 'Weekly', max_history_columns: 312, max_train_horizon: 312, max_test_horizon: 52, max_forecast_horizon: 52, mlp_lag_window: 52, prophet_min_points: 104 },
  monthly: { seasonal_period: 12, label: 'Monthly', max_history_columns: 240, max_train_horizon: 240, max_test_horizon: 60, max_forecast_horizon: 60, mlp_lag_window: 12, prophet_min_points: 24 },
  quarterly: { seasonal_period: 4, label: 'Quarterly', max_history_columns: 80, max_train_horizon: 80, max_test_horizon: 16, max_forecast_horizon: 16, mlp_lag_window: 4, prophet_min_points: 8 },
};

/** The profiles the server sent, over the built-in ones. */
export const parseFrequencyProfiles = (rawProfiles?: unknown): FrequencyProfiles => {
  const profiles = {} as FrequencyProfiles;
  (Object.keys(DEFAULT_FREQUENCY_PROFILES) as Frequency[]).forEach((name) => {
    const fallback = DEFAULT_FREQUENCY_PROFILES[name];
    const incoming = rawProfiles && typeof rawProfiles === 'object' ? (rawProfiles as Record<string, unknown>)[name] : null;
    profiles[name] = incoming && typeof incoming === 'object'
      ? { ...fallback, ...incoming }
      : { ...fallback };
  });
  return profiles;
};

// Keep these training floors aligned with forecasting/models in the backend.
// Do not sacrifice an eligible selected model just to add more evaluations.
export const recommendValidationSplit = ({ total, horizon, models, profile, maxEvaluations = 5 }: {
  total: number;
  horizon: number;
  models?: string[] | null;
  profile?: FrequencyProfile | null;
  maxEvaluations?: number;
}): ValidationSplit | null => {
  if (!profile || !Number.isInteger(total) || !Number.isInteger(horizon)
    || horizon < 1 || total < horizon + 4
    || horizon > profile.max_forecast_horizon || total > profile.max_history_columns) return null;
  const floors: Record<string, number> = {
    ses: 4, des: 4,
    tes: profile.seasonal_period > 1 ? 2 * profile.seasonal_period : 4,
    prophet: profile.prophet_min_points,
    arima: 16, autoces: 8, autotheta: 8, autotbats: 16, automfles: 8,
    lightgbm: profile.mlp_lag_window + 8,
    croston: 4, sba: 4, tsb: 4,
  };
  const eligibleFloors = (models || []).map((model) => floors[model])
    .filter((minimum) => Number.isFinite(minimum) && minimum <= total - horizon);
  const minimumTrain = Math.max(4, ...eligibleFloors);
  const target = Math.max(1, Math.floor(maxEvaluations));
  const test = Math.min(horizon + target - 1, total - minimumTrain, profile.max_test_horizon);
  const train = total - test;
  if (test < horizon || train > profile.max_train_horizon) return null;
  return { train, test, minimumTrain, evaluations: Math.min(target, test - horizon + 1) };
};

export const FORECAST_MONTH_NAMES: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, june: 5, july: 6,
  august: 7, september: 8, october: 9, november: 10, december: 11,
  sept: 8, jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6,
  aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** The time of a header or date cell in milliseconds (UTC); NaN when it is not a date. */
export const parseForecastHeaderDate = (header: unknown): number => {
  const text = String(header == null ? '' : header).trim();
  const iso = text.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|[+-]\d{2}:\d{2})?)?)?)?$/);
  if (iso) {
    const [, y, m = '01', d = '01', h = '00', min = '00', sec = '00', fraction = '', zone = 'Z'] = iso;
    const utc = new Date(Date.UTC(+y, +m - 1, +d, +h, +min, +sec));
    if (utc.getUTCFullYear() !== +y || utc.getUTCMonth() !== +m - 1 || utc.getUTCDate() !== +d || utc.getUTCHours() !== +h || utc.getUTCMinutes() !== +min || utc.getUTCSeconds() !== +sec) return NaN;
    return Date.parse(`${y}-${m}-${d}T${h}:${min}:${sec}.${fraction.padEnd(3, '0').slice(0, 3)}${zone}`);
  }
  const monthYear = text.match(/^([a-z]+)[\s/-]+(\d{2}|\d{4})$/i);
  if (!monthYear || FORECAST_MONTH_NAMES[monthYear[1].toLowerCase()] == null) return NaN;
  let year = Number(monthYear[2]);
  if (monthYear[2].length === 2) year += year < 70 ? 2000 : 1900;
  return Date.UTC(year, FORECAST_MONTH_NAMES[monthYear[1].toLowerCase()], 1);
};

export const inferFrequencyFromHeaders = (headers: readonly unknown[] | null | undefined): DetectedFrequency => {
  const timestamps = (headers || []).map(parseForecastHeaderDate);
  if (timestamps.length < 2 || timestamps.some((date, i) => !Number.isFinite(date) || (i > 0 && date <= timestamps[i - 1]))) return 'unsupported';
  const dates = timestamps.map((value) => new Date(value));
  const diffs = timestamps.slice(1).map((date, i) => date - timestamps[i]);
  const dayMs = 86400000;
  const sameTime = timestamps.every((value) => ((value % dayMs) + dayMs) % dayMs === ((timestamps[0] % dayMs) + dayMs) % dayMs);
  const allMonthStart = dates.every((date) => date.getUTCDate() === 1);
  const allMonthEnd = dates.every((date) => date.getUTCDate() === new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate());
  const sameDay = dates.every((date) => date.getUTCDate() === dates[0].getUTCDate());
  if (sameTime && (allMonthStart || allMonthEnd || sameDay)) {
    for (const [months, name] of [[1, 'monthly'], [3, 'quarterly'], [12, 'yearly']] as const) {
      if (!allMonthStart && !allMonthEnd && months !== 12 && dates[0].getUTCDate() > 28) continue;
      if (dates.slice(1).every((date, i) => (date.getUTCFullYear() - dates[i].getUTCFullYear()) * 12 + date.getUTCMonth() - dates[i].getUTCMonth() === months)) return name;
    }
  }
  if (diffs.every((diff) => diff === 3600000)) return 'hourly';
  if (diffs.every((diff) => diff === dayMs)) return 'daily';
  if (dates.every((date) => date.getUTCDay() >= 1 && date.getUTCDay() <= 5) && diffs.every((diff, i) => diff === (dates[i].getUTCDay() === 5 ? 3 : 1) * dayMs)) return 'business_daily';
  if (diffs.every((diff) => diff === 7 * dayMs)) return 'weekly';
  return 'unsupported';
};

/** The first sheet of a workbook read with { cellDates: false, cellNF: true, raw: true }. */
export const readForecastWorksheet = (workbook: WorkBook): { headers: string[]; rows: Cell[][] } => {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  // Formatted values preserve SKU labels such as 000123. Read date headers
  // separately from their raw serials so display formats cannot lose hours.
  const rows = utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: false, defval: '' });
  const range = utils.decode_range(sheet['!ref'] || 'A1');
  const headers = (rows[0] || []).map((label, col) => {
    const cell = sheet[utils.encode_cell({ r: range.s.r, c: range.s.c + col })];
    if (cell && cell.t === 'n' && cell.z && SSF.is_date(cell.z)) {
      const date = SSF.parse_date_code(cell.v, { date1904: !!workbook.Workbook?.WBProps?.date1904 });
      if (!date) return String(label);
      return new Date(Date.UTC(date.y, date.m - 1, date.d, date.H, date.M, date.S, Math.round((date.u || 0) * 1000)))
        .toISOString().replace('T', ' ').replace('Z', '');
    }
    // Numeric year headers are years, not Excel date serials.
    return String(cell?.v ?? label);
  });
  return { headers, rows: rows.slice(1) };
};

type Payload = Record<string, unknown>;
const payloadOf = (value: unknown): Payload | null => (value && typeof value === 'object' ? value as Payload : null);

/** The answer of GET /forecast-capabilities, in any of the forms the server has used. */
export const parseForecastCapabilities = (data: unknown): ParsedCapabilities => {
  const payload = payloadOf(data) || {};
  const nested = payloadOf(payload.cloud_forecasting) || payloadOf(payload.forecasting) || payload;
  const rawEnabled = [
    nested.enabled,
    nested.cloud_enabled,
    payload.cloud_forecasting_enabled,
    payload.forecast_cloud_enabled,
    payload.cloud_enabled,
  ].find((value) => typeof value === 'boolean' || typeof value === 'string');
  const cloudEnabled = rawEnabled === true || String(rawEnabled).toLowerCase() === 'true';
  const declaredModels = nested.available_model_types
    || nested.available_models
    || nested.advanced_models
    || nested.models
    || payload.available_model_types
    || payload.available_models
    || payload.advanced_models
    || payload.models;
  const modelConfigs = payloadOf(declaredModels);
  const supportedModels = Array.isArray(declaredModels)
    ? declaredModels.map((item: unknown) => {
      const entry = payloadOf(item);
      return String(entry ? (entry.value || entry.model_type || entry.id || entry.name || '') : item).toLowerCase();
    }).filter(Boolean)
    : modelConfigs
      ? Object.keys(modelConfigs).filter((model) => {
        const config = payloadOf(modelConfigs[model]);
        return !config || config.available !== false;
      }).map((model) => model.toLowerCase())
      : [];
  const validationPolicy = (nested.validation_policy || payload.validation_policy || {}) as Payload;
  return {
    cloudEnabled,
    supportedModels,
    maxValidationEvaluations: Number(validationPolicy.max_evaluations) || 5,
    combines: Array.isArray(payload.model_choices) && payload.model_choices.includes('combined'),
    frequencyProfiles: parseFrequencyProfiles(
      nested.frequency_profiles || payload.frequency_profiles,
    ),
  };
};
