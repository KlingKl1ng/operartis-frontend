// The models and measures the page offers, which of them are shown, and the
// error figures of a result.
import type { TextKey, Translator } from '../i18n';
import type {
  Capabilities, ContestMetric, EvaluationMetric, ForecastModelGroup, ForecastModelOption, LabelledOption, ModelChoice, ValidationMethod,
  ValidationPair, ValueDomain,
} from './types';

export const FORECAST_CAPABILITY_PATH = '/forecast-capabilities';

export const SELECTABLE_FORECAST_MODELS: ForecastModelOption[] = [
  { value: 'ses', labelKey: 'sidebar.model_ses', group: 'basic', advanced: false },
  { value: 'des', labelKey: 'sidebar.model_des', group: 'basic', advanced: false },
  { value: 'tes', labelKey: 'sidebar.model_tes', group: 'basic', advanced: false },
  { value: 'prophet', labelKey: 'sidebar.model_prophet', group: 'complex_multi_seasonal', advanced: false },
  { value: 'arima', labelKey: 'sidebar.model_arima', group: 'advanced', advanced: true },
  { value: 'autoets', labelKey: 'sidebar.model_autoets', group: 'advanced', advanced: true, disabled: true },
  { value: 'autoces', labelKey: 'sidebar.model_autoces', group: 'advanced', advanced: true },
  { value: 'autotheta', labelKey: 'sidebar.model_autotheta', group: 'advanced', advanced: true },
  // For products with many periods without a sale; the backend gives those products to these models only.
  { value: 'croston', labelKey: 'sidebar.model_croston', group: 'slow_mover', advanced: false },
  { value: 'sba', labelKey: 'sidebar.model_sba', group: 'slow_mover', advanced: false },
  { value: 'tsb', labelKey: 'sidebar.model_tsb', group: 'slow_mover', advanced: false },
  // One model for all products of a run. The backend leaves it out of runs with too little history.
  // optIn: in the contest it forecast no closer than the other models (15 held-out sets, 2026-12-12).
  { value: 'lightgbm', labelKey: 'sidebar.model_lightgbm', group: 'neural', advanced: true, optIn: true, optInNoteKey: 'settings.models_opt_in_no_gain' },
  { value: 'mlp', labelKey: 'sidebar.model_mlp', group: 'neural', advanced: true, disabled: true },
  { value: 'lstm', labelKey: 'sidebar.model_lstm', group: 'neural', advanced: true, disabled: true },
  { value: 'nhits', labelKey: 'sidebar.model_nhits', group: 'neural', advanced: true, disabled: true },
  { value: 'nbeats', labelKey: 'sidebar.model_nbeats', group: 'neural', advanced: true, disabled: true },
  { value: 'neuralprophet', labelKey: 'sidebar.model_neuralprophet', group: 'neural', advanced: true, disabled: true },
  // optIn: off until switched on under Settings > Models. With them a run took two to four times
  // as long and its held-out error was no lower (20 monthly and 4 daily products, 2026-12-11).
  { value: 'autotbats', labelKey: 'sidebar.model_autotbats', group: 'complex_multi_seasonal', advanced: true, optIn: true },
  { value: 'automfles', labelKey: 'sidebar.model_automfles', group: 'complex_multi_seasonal', advanced: true, optIn: true },
];

export const FORECAST_MODEL_GROUPS: ForecastModelGroup[] = [
  { id: 'basic', labelKey: 'sidebar.model_group_basic' },
  { id: 'advanced', labelKey: 'sidebar.model_group_advanced' },
  { id: 'slow_mover', labelKey: 'sidebar.model_group_slow_mover', noteKey: 'sidebar.model_group_slow_mover_note' },
  { id: 'complex_multi_seasonal', labelKey: 'sidebar.model_group_complex_multi_seasonal' },
  { id: 'neural', labelKey: 'sidebar.model_group_neural', noteKey: 'sidebar.model_group_neural_note' },
];

export const MODEL_CHOICE_OPTIONS: Array<LabelledOption<ModelChoice>> = [
  { value: 'best', labelKey: 'page.choice_best' },
  { value: 'combined', labelKey: 'page.choice_combined' },
];
export const VALIDATION_METHOD_OPTIONS: Array<LabelledOption<ValidationMethod>> = [
  { value: 'simple', labelKey: 'sidebar.val_simple' },
  { value: 'walk_forward', labelKey: 'sidebar.val_walk_forward' },
  { value: 'rolling_window', labelKey: 'sidebar.val_rolling_window' },
];
export const EVALUATION_METRIC_OPTIONS: Array<LabelledOption<EvaluationMetric>> = [
  { value: 'rmse', labelKey: 'sidebar.eval_rmse' },
  { value: 'mae', labelKey: 'sidebar.eval_mae' },
  { value: 'mse', labelKey: 'sidebar.eval_mse' },
  { value: 'mape', labelKey: 'sidebar.eval_mape' },
];
export const CONTEST_EVALUATION_METRIC_OPTIONS = EVALUATION_METRIC_OPTIONS.filter(
  (option): option is LabelledOption<ContestMetric> => option.value === 'rmse' || option.value === 'mae',
);
export const VALUE_DOMAIN_OPTIONS: Array<LabelledOption<ValueDomain>> = [
  { value: 'nonnegative', labelKey: 'sidebar.value_domain_nonnegative' },
  { value: 'signed', labelKey: 'sidebar.value_domain_signed' },
  { value: 'auto', labelKey: 'sidebar.value_domain_auto' },
];

export const normalizeValueDomain = (code: unknown): ValueDomain => {
  const domain = String(code || '').toLowerCase();
  return domain === 'signed' || domain === 'auto' ? domain : 'nonnegative';
};
export const normalizeContestMetric = (code: unknown): ContestMetric => (
  String(code || '').toLowerCase() === 'mae' ? 'mae' : 'rmse'
);

// --- The error figures of a result ---

export type MetricField = 'rmse_validation' | 'mae_validation' | 'mse_validation' | 'mape_validation' | 'wape_validation';
/** Anything that carries the error figures of a product: a result or a row of the table. */
export type MetricRow = { [Field in MetricField]?: number | string | null } & { validation_forecasts?: Array<Partial<ValidationPair>> };

export const EVALUATION_METRIC_FIELDS: Record<string, MetricField> = {
  rmse: 'rmse_validation',
  mae: 'mae_validation',
  mse: 'mse_validation',
  mape: 'mape_validation',
  wape: 'wape_validation',
};
export const evaluationMetricField = (code: unknown): MetricField => (
  EVALUATION_METRIC_FIELDS[String(code || '').toLowerCase()] || 'rmse_validation'
);
// WAPE: total absolute error over total absolute actual value. A result saved before the
// server sent this figure has none; the scored pairs it keeps give the same one.
export const wapeOfPairs = (pairs: Array<Partial<ValidationPair> | null> | null | undefined): number | null => {
  if (!Array.isArray(pairs) || !pairs.length) return null;
  let error = 0, actual = 0;
  for (const pair of pairs) {
    const value = Number(pair?.actual), forecast = Number(pair?.forecast);
    if (pair?.actual == null || !Number.isFinite(value) || !Number.isFinite(forecast)) return null;
    error += Math.abs(value - forecast);
    actual += Math.abs(value);
  }
  return actual > 1e-12 ? error / actual * 100 : null;
};
const wapeOfSavedPairs = new WeakMap<object, number | null>();
export const evaluationMetricValue = (row: MetricRow | null | undefined, code: unknown): number | null => {
  if (!row) return null;
  const field = evaluationMetricField(code);
  const direct = row[field];
  if (direct != null && direct !== '') {
    const numeric = Number(direct);
    return Number.isFinite(numeric) ? numeric : null;
  }
  if (field === 'wape_validation' && !(field in row) && Array.isArray(row.validation_forecasts)) {
    if (!wapeOfSavedPairs.has(row.validation_forecasts)) wapeOfSavedPairs.set(row.validation_forecasts, wapeOfPairs(row.validation_forecasts));
    return wapeOfSavedPairs.get(row.validation_forecasts) ?? null;
  }
  if (String(code || '').toLowerCase() === 'rmse' && row.mse_validation != null) {
    const mse = Number(row.mse_validation);
    return Number.isFinite(mse) && mse >= 0 ? Math.sqrt(mse) : null;
  }
  return null;
};
/** The average over the products that have the figure; null when none has. */
export const averageEvaluationMetric = (rows: MetricRow[], code: unknown): number | null => {
  const values = rows.map((row) => evaluationMetricValue(row, code)).filter((value): value is number => Number.isFinite(value));
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
};

// --- Names ---

export const SELECTABLE_MODEL_ORDER = SELECTABLE_FORECAST_MODELS.filter((option) => !option.disabled).map((option) => option.value);
export const FORECAST_MODEL_LABEL_KEYS: Record<string, TextKey> = Object.fromEntries(
  SELECTABLE_FORECAST_MODELS.map((option) => [option.value, option.labelKey]),
);
export const formatForecastModelLabel = (code: unknown, t: Translator): string => {
  const key = String(code || '').toLowerCase();
  const labelKey = FORECAST_MODEL_LABEL_KEYS[key];
  if (labelKey) return t(labelKey);
  if (key === COMBINED_MODEL) return t('sidebar.model_combined');
  // The models that only run when a file names drivers: regression_drivers, arima_drivers, prophet_drivers.
  if (key.endsWith('_drivers')) {
    const base = key.slice(0, -'_drivers'.length);
    return `${base === 'regression' ? t('drivers.model_regression') : formatForecastModelLabel(base, t)} + ${t('drivers.model_suffix')}`;
  }
  return String(code || '');
};
export const formatForecastModelList = (models: string[] | null | undefined, fallbackCode: string | null | undefined, t: Translator): string => {
  const codes = (models?.length ? models : [fallbackCode]).filter(Boolean);
  return codes.length ? codes.map((code) => formatForecastModelLabel(code, t)).join(', ') : '—';
};

// --- Which models are listed ---

/** Models for products with many periods without a sale. */
export const SLOW_MOVER_MODELS: ReadonlySet<string> = new Set(SELECTABLE_FORECAST_MODELS.filter((option) => option.group === 'slow_mover').map((option) => option.value));

export const VISIBLE_FORECAST_MODELS_KEY = 'fc-visible-forecast-models-v1';
// The models the page offered when the choice above was saved. A model added since is shown,
// not hidden: the saved choice says nothing about it. Lists saved before this key existed
// knew every model but the slow-mover ones.
export const KNOWN_FORECAST_MODELS_KEY = 'fc-known-forecast-models-v1';
export const MODELS_ADDED_BEFORE_KNOWN_KEY = ['croston', 'sba', 'tsb'];
// An opt-in model is listed only once the user has switched it on. That is kept under its own
// key: the list above was saved with every model in it while these could not be chosen yet,
// so it says nothing about them.
export const OPT_IN_FORECAST_MODELS_KEY = 'fc-opt-in-forecast-models-v1';
export const OPT_IN_FORECAST_MODELS = SELECTABLE_FORECAST_MODELS.filter((option) => option.optIn).map((option) => option.value);
export const DEFAULT_VISIBLE_FORECAST_MODELS = SELECTABLE_FORECAST_MODELS.filter((option) => !option.optIn).map((option) => option.value);

export const readStoredModelList = (key: string): unknown[] | null => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) as string);
    return Array.isArray(stored) ? stored : null;
  } catch {
    return null;
  }
};
export const readVisibleForecastModels = (): string[] => {
  const allModels = SELECTABLE_FORECAST_MODELS.map((option) => option.value);
  const saved = readStoredModelList(VISIBLE_FORECAST_MODELS_KEY);
  const known = readStoredModelList(KNOWN_FORECAST_MODELS_KEY)
    || allModels.filter((code) => !MODELS_ADDED_BEFORE_KNOWN_KEY.includes(code));
  const optedIn = readStoredModelList(OPT_IN_FORECAST_MODELS_KEY) || [];
  return allModels.filter((code) => (OPT_IN_FORECAST_MODELS.includes(code)
    ? optedIn.includes(code)
    : !saved || saved.includes(code) || !known.includes(code)));
};
/** Keeps the choice for the next visit, with the models the page knows today. */
export const writeVisibleForecastModels = (visibleModels: string[]): void => {
  try {
    localStorage.setItem(VISIBLE_FORECAST_MODELS_KEY, JSON.stringify(visibleModels));
    localStorage.setItem(KNOWN_FORECAST_MODELS_KEY, JSON.stringify(SELECTABLE_FORECAST_MODELS.map((option) => option.value)));
    localStorage.setItem(OPT_IN_FORECAST_MODELS_KEY, JSON.stringify(visibleModels.filter((code) => OPT_IN_FORECAST_MODELS.includes(code))));
  } catch { /* Site storage can be blocked; the page then runs without remembering. */ }
};

// --- All models together ---

/** The name of the combined forecast where a result names its model. */
export const COMBINED_MODEL = 'combined';
/** The middle of two models is only their average: below three the server keeps the best one. */
export const COMBINED_FEWEST_MODELS = 3;
/** The models that can be put together: those for slow movers stay on their own. */
export const combinableModels = (selected: ReadonlyArray<string>): string[] => selected.filter((code) => !SLOW_MOVER_MODELS.has(code));

// --- What a selection means ---

export const HEAVY_SELECTABLE_MODELS: ReadonlySet<string> = new Set(['arima', 'autoces', 'autotheta', 'autotbats', 'automfles', 'lightgbm', 'mlp']);
export const HEAVY_MODEL_TYPES: ReadonlySet<string> = new Set(['advanced_auto', 'arima', 'autoces', 'autotheta', 'autotbats', 'automfles', 'lightgbm', 'mlp']);

export const orderedSelectedModels = (selected: string[] | null | undefined): string[] => (
  SELECTABLE_MODEL_ORDER.filter((code) => (selected || []).includes(code))
);
/** The model_type of a run: the model itself when one is selected, else 'custom'. */
export const deriveModelType = (selected: string[] | null | undefined): string => {
  const codes = orderedSelectedModels(selected);
  if (codes.length === 1) return codes[0];
  return 'custom';
};
export const selectionUsesHeavy = (selected: string[] | null | undefined): boolean => (
  (selected || []).some((code) => HEAVY_SELECTABLE_MODELS.has(String(code || '').toLowerCase()))
);
export const isAdvancedModelType = (modelType: unknown, selected?: string[] | null): boolean => {
  if (Array.isArray(selected) && selected.length) return selectionUsesHeavy(selected);
  return HEAVY_MODEL_TYPES.has(String(modelType || '').toLowerCase());
};

type ModelCapabilities = Pick<Capabilities, 'status' | 'supportedModels' | 'cloudEnabled'>;
export const forecastModelAvailable = (candidate: string, capabilities: ModelCapabilities): boolean => {
  const option = SELECTABLE_FORECAST_MODELS.find((model) => model.value === candidate);
  if (!option || option.disabled) return false;
  if (!option.advanced) return true;
  if (capabilities.status !== 'ready') return false;
  if (capabilities.supportedModels.length > 0) {
    return capabilities.supportedModels.includes(candidate)
      || capabilities.supportedModels.includes('advanced_auto');
  }
  return capabilities.cloudEnabled === true;
};
export const availableVisibleForecastModels = (capabilities: ModelCapabilities, visible?: string[] | null): string[] => (
  SELECTABLE_MODEL_ORDER.filter((code) => (
    (!visible || visible.includes(code))
    && forecastModelAvailable(code, capabilities)
  ))
);
