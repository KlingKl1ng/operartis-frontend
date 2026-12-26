// The shapes the page works with: a product's result as the server sends it
// (backend/forecasting/runner.py), the uploaded file and how it is read, and
// the review of the prepared data (backend/forecasting/preparation.py).
// Fields are optional where older results or reviews may lack them.
import type { TextKey } from '../i18n';

export type Frequency = 'hourly' | 'daily' | 'business_daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type DetectedFrequency = Frequency | 'unsupported';

export interface FrequencyProfile {
  seasonal_period: number;
  label: string;
  max_history_columns: number;
  max_train_horizon: number;
  max_test_horizon: number;
  max_forecast_horizon: number;
  mlp_lag_window: number;
  prophet_min_points: number;
}
export type FrequencyProfiles = Record<Frequency, FrequencyProfile>;

export interface ValidationSplit {
  train: number;
  test: number;
  minimumTrain: number;
  evaluations: number;
}

/** What GET /forecast-capabilities says, as the page reads it. */
export interface ParsedCapabilities {
  cloudEnabled: boolean;
  supportedModels: string[];
  maxValidationEvaluations: number;
  frequencyProfiles: FrequencyProfiles;
  /** The server can put all models of a run together. */
  combines: boolean;
}
export interface Capabilities extends Omit<ParsedCapabilities, 'maxValidationEvaluations'> {
  status: 'loading' | 'ready' | 'unavailable';
  /** Missing until the server has answered. */
  maxValidationEvaluations?: number;
}

// --- Models and measures ---

/** What becomes the forecast of a line: the model that did best in the test, or the middle of all of them. */
export type ModelChoice = 'best' | 'combined';
/** What a result says about it, where all models together were asked for. */
export interface ModelChoiceReport {
  requested: 'combined';
  applied: boolean;
  /** The models it was put together from, the best one first. */
  models?: string[];
  /** Why the line kept one model. */
  reason?: 'drivers' | 'slow_mover' | 'few_models' | null;
}

export type ModelGroupId = 'basic' | 'advanced' | 'slow_mover' | 'complex_multi_seasonal' | 'neural';
export interface ForecastModelOption {
  value: string;
  labelKey: TextKey;
  group: ModelGroupId;
  /** Offered only when the server says it can run it. */
  advanced: boolean;
  disabled?: boolean;
  /** Listed only once the user has switched it on in the settings. */
  optIn?: boolean;
  optInNoteKey?: TextKey;
}
export interface ForecastModelGroup {
  id: ModelGroupId;
  labelKey: TextKey;
  noteKey?: TextKey;
}
export interface LabelledOption<Value extends string = string> {
  value: Value;
  labelKey: TextKey;
}
export type ValidationMethod = 'simple' | 'walk_forward' | 'rolling_window';
export type EvaluationMetric = 'rmse' | 'mae' | 'mse' | 'mape';
/** The measures a contest between models can be decided by. */
export type ContestMetric = 'rmse' | 'mae';
/** 'auto' lets a line go below zero only when its own history does. */
export type ValueDomain = 'nonnegative' | 'signed' | 'auto';
/** What a forecast is for. It decides the starting values and the words, never the engine. */
export type ForecastType = 'sales' | 'production' | 'finance' | 'other';

// --- Jobs ---

export type JobStatus = 'queued' | 'processing' | 'cancel_requested' | 'completed' | 'failed' | 'canceled';
export type ExecutionBackend = 'cloud' | 'local';
export interface JobFailureReason {
  message: string;
  /** The products the reason stopped; empty when the message names none. */
  ids: string[];
}

// --- Preparation of the data ---

export type PreparationMethod = 'none' | 'forward' | 'backward' | 'interpolation' | 'seasonal' | 'zero';

export interface CalendarException {
  start: string;
  end: string;
  status: 'open' | 'closed';
  /** Empty: the exception is for all products of the calendar. */
  ids: string[];
  label?: string;
}
export interface OperatingCalendar {
  enabled: boolean;
  start: string | null;
  end: string | null;
  /** 0 is Monday. */
  weekdays: number[];
  ids: string[];
  exceptions: CalendarException[];
}
/** Product → date → what was decided about sales recorded on a closed day. */
export type CalendarSalesResolutions = Record<string, Record<string, 'open' | 'closed'>>;
/** Product → dates on which a conflict was seen. */
export type CalendarConflictsSeen = Record<string, string[]>;

/** How the missing and unusual values of a file are handled. The server fills in what is left out. */
export interface Preparation {
  frequency?: Frequency | null;
  frequency_confirmed?: boolean;
  method?: PreparationMethod;
  auto_suggest?: boolean;
  suggested_methods?: Record<string, PreparationMethod>;
  overrides?: Record<string, PreparationMethod>;
  value_overrides?: Record<string, Record<string, PreparationMethod>>;
  zero_confirmed?: boolean;
  reviewed_items?: string[];
  operating_calendar?: OperatingCalendar;
  calendar_conflicts_seen?: CalendarConflictsSeen;
  calendar_sales_resolutions?: CalendarSalesResolutions;
  /** Product → period → whether an unusual value is kept or set aside. */
  outlier_resolutions?: Record<string, Record<string, 'keep' | 'exclude'>>;
}
/** The preparation a result was made with: that of one product. */
export interface ResultPreparation extends Preparation {
  calendar_item_id?: string;
  value_methods?: Record<string, PreparationMethod>;
  /** The periods whose recorded value was set aside, and those values. */
  set_aside?: string[];
  set_aside_values?: Record<string, number>;
}

/** One period of one product in the review. */
export interface PreparationRecord {
  unique_id: string;
  ds: string;
  original?: number | null;
  prepared?: number | null;
  missing?: boolean;
  closed?: boolean;
  conflict?: boolean;
  original_kind?: string | null;
  kind?: string | null;
  calendar_conflict_resolved?: boolean;
  calendar_conflict_resolution?: 'open' | 'closed' | null;
  /** A filling method, or 'closed', 'level' or 'observed'. */
  method?: string | null;
  /** Far from the level of its neighbours: 'high' or 'low'. */
  unusual?: string | boolean;
  usual_level?: number | null;
  set_aside?: boolean;
}
/** The review of a file whose data needs no preparation shows its rows as they are. */
export interface SourceRecord {
  unique_id: string;
  ds: Cell;
  quantity: Cell;
  /** The values of the chosen drivers, in their order. */
  drivers?: Cell[];
}

export interface MissingRecommendation {
  method: PreparationMethod;
  reason?: string;
  caution?: string;
  history_warning?: string;
  why_no_method?: string;
  zero_count?: number;
  observed_count?: number;
  preview?: Array<{ ds: string; value: number }>;
}
export interface ReviewItem {
  id: string;
  missing: number;
  empty?: number;
  absent_periods?: number;
  longest_gap?: number;
  review_required?: boolean;
  entirely_missing?: boolean;
  method?: PreparationMethod;
  suggested?: PreparationMethod;
  reason?: string;
  recommendation?: MissingRecommendation | null;
  unresolved: number;
  error?: string | null;
  closed_count?: number;
  conflicts?: number;
  unusual?: number;
  set_aside?: number;
}
/** What POST /data/preview returns. */
export interface PreviewReview {
  valid: boolean;
  frequency: Frequency;
  policy: Preparation;
  items: ReviewItem[];
  records: PreparationRecord[];
  empty_count: number;
  absent_periods: number;
  missing_count: number;
  unresolved: number;
  item_count: number;
  period_count: number;
  unusual_count?: number;
  set_aside_count?: number;
  closed_count?: number;
  conflict_count?: number;
  calendar_errors?: string[];
  /** The drivers as the server read them; missing without drivers. */
  drivers?: {
    columns: Array<{ name: string; type: DriverType; planned?: boolean; direction?: DriverDirection }>;
    scale: DriverScale;
    planned_periods: number;
    planned_periods_fewest?: number;
  };
  /** Rows of the file that equal the sum of other rows in every period. */
  subtotals?: SubtotalSuggestion[];
  /** The groups as the server read them; missing without groups. */
  structure?: StructurePlan;
  /** What a finance file looks like as a P&L: a suggestion, nothing is done with it. */
  statement?: StatementSuggestion;
}

// --- Groups, sums and ratios (backend/forecasting/structure.py) ---

/** One sum divided by another. The parts are values of the measure column, or lines where there is none. */
export interface SourceRatio {
  name: string;
  top: string;
  bottom: string;
  percent: boolean;
}
/** What is grouped, added up and divided, with the columns by their header. */
export interface SourceStructure {
  /** The outermost first. */
  groups: string[];
  /** The column that says what a line measures: only the same is added up. */
  measure: string | null;
  add_up: boolean;
  /** Measures, or lines without a measure column, that are never added up. */
  apart: string[];
  ratios: SourceRatio[];
  /** Rows of the file that are sums already, with their lines: calculated instead of forecast. */
  subtotals: Record<string, string[]>;
  /** A P&L. It says itself what is added up, so it stands instead of groups and only ratios go with it. */
  statement?: SourceStatement | null;
}

// --- A P&L (backend/forecasting/statement.py) ---

/** What stands for a quarter or a year of a line. */
export type OverTime = 'sum' | 'last' | 'average';
/** A row of a P&L, from top to bottom. */
export interface StatementRow {
  line: string;
  /** The result the row belongs to; null for the last result and for what stands beside the P&L. */
  in: string | null;
  /** Added to that result or subtracted from it. */
  sign: 1 | -1;
  /** A result: calculated from its rows, whether the file has it or not. */
  total: boolean;
  over_time: OverTime;
}
export interface SourceStatement {
  rows: StatementRow[];
  /** The first month of the financial year, 1 to 12. */
  year_start: number;
}
/** What the server reads from the figures of a file that looks like a P&L. */
export interface StatementSuggestion {
  rows: StatementRow[];
  /** Results the file does not have, with what they are: the page gives them their name. */
  new: Record<string, 'gross_profit' | 'operating_result'>;
  costs: string[];
  checks: Record<string, SubtotalCheck>;
}
export type StatementView = 'period' | 'quarter' | 'year' | 'all';
/** One column of the table of a P&L. */
export interface StatementColumn {
  from: string;
  to: string;
  /** How many periods it covers, how many it would cover in full, and how many of them were booked already. */
  periods: number;
  of: number;
  known: number;
}
type StatementCells<Value> = Partial<Record<StatementView, Array<Value | null>>>;
export interface StatementTableRow {
  line: string;
  kind: 'line' | 'result' | 'ratio';
  sign: 1 | -1;
  level: number;
  in: string | null;
  over_time: OverTime | 'again';
  decimals: number;
  percent?: boolean;
  values: StatementCells<number>;
  /** The same periods of the year before. */
  before: StatementCells<number>;
  /** At 10, 25, 50, 75 and 90 percent. */
  ranges: StatementCells<number[]>;
}
/** What moves with revenue in a P&L (backend/forecasting/follows.py). */
export interface StatementFollows {
  /** The row the others follow; null when no single row stands for revenue. */
  row: string | null;
  /** The lines revenue is made of. */
  of: string[];
  /** The part of each cost that moves with it, from 0 to 1. */
  shares: Record<string, number>;
}
export interface StatementTable {
  year_start: number;
  /** Missing in runs from before the what-if, and where nothing is revenue. */
  follows?: StatementFollows;
  /** The months of one period; null for days and weeks. */
  months: number | null;
  views: Partial<Record<StatementView, StatementColumn[]>>;
  rows: StatementTableRow[];
}
export interface SubtotalSuggestion {
  line: string;
  lines: string[];
}
/** How a subtotal of the file compares with the sum of its lines. */
export interface SubtotalCheck {
  periods: number;
  different: number;
  largest: number;
}
/** A group, or the whole file (no name): what is calculated for it, then its lines and the groups in it. */
export interface StructureNode {
  name: string | null;
  path: string[];
  calculated: string[];
  items: Array<string | StructureNode>;
}
export interface CalculatedLine {
  sku: string;
  /** A difference is a result of a P&L: some lines added, the others subtracted. */
  role: 'sum' | 'difference' | 'ratio';
  path: string[];
  measure?: string | null;
  /** Of a sum or a difference, and those of them that are subtracted. */
  lines?: string[];
  minus?: string[];
  /** Of a result: the rows right in it, other results among them. */
  parts?: Array<{ line: string; sign: 1 | -1 }>;
  /** Of a ratio: its name and the lines of both parts. */
  ratio?: string;
  percent?: boolean;
  top?: string[];
  bottom?: string[];
  top_minus?: string[];
  bottom_minus?: string[];
  /** Of a ratio of a P&L: the two rows it divides. */
  top_line?: string;
  bottom_line?: string;
  /** The row of the file that is this sum already. */
  file_line?: string;
}
export interface StructurePlan {
  outline: StructureNode;
  calculated: CalculatedLine[];
  checks?: Record<string, SubtotalCheck>;
}
/** A sum or a ratio in the form of a result. */
export interface CalculatedResult extends ForecastResult, CalculatedLine {
  sku: string;
  /** The figure over all periods of the forecast, and over as many before them. */
  outlook: { periods: number; value: number | null; before: number | null };
  file_check?: SubtotalCheck;
}
/** What a run says about its groups. */
export interface StructureResult {
  outline?: StructureNode;
  calculated?: CalculatedResult[];
  not_calculated?: Array<{ sku: string; reason: 'lines_missing' | 'other_periods'; lines: string[]; of: number }>;
  /** Of a P&L: its rows over months, quarters and years. */
  statement?: StatementTable;
  error?: string;
}

// --- The uploaded file ---

export type Cell = string | number | boolean | null | undefined;
export type DataFormat = 'horizontal' | 'vertical';
export type TemplateId = 'vertical' | 'horizontal' | 'drivers' | 'groups' | 'statement';

/** The columns by their header: sku, date and value of a vertical file; sku, start and end of a horizontal one. */
export interface ColumnMapping {
  sku: string;
  date?: string;
  value?: string;
  start?: string;
  end?: string;
}

export type DriverType = 'event' | 'level' | 'amount';
export type DriverDirection = 'raises' | 'lowers';
export type DriverScale = 'units' | 'percent';
/** A driver as chosen for a file, by its header. */
export interface SourceDriver {
  header: string;
  type?: DriverType;
  direction?: DriverDirection;
}
export interface SourceDrivers {
  columns: SourceDriver[];
  scale?: DriverScale;
}
/** The drivers as the server takes them: by position in the file. */
export interface DriverConfig {
  columns: Array<{ column: number; type: DriverType; direction?: DriverDirection }>;
  scale: DriverScale;
}
/** A numeric column that could be a driver. */
export interface DriverCandidate {
  header: string;
  column: number;
  /** Only 0 and 1. */
  binary: boolean;
  /** Can be an amount: never negative, and 0 in some period of the history. */
  amount: boolean;
  zeroShare: number;
}

/** The table read from a file. */
export interface SheetData {
  headers: string[];
  /** Cells as shown (000123 stays as it is), dates as ISO text. */
  rows: Cell[][];
  /** The same cells as stored in the file. */
  rawRows?: Cell[][];
  date1904?: boolean;
}
/** Periods and products of a mapped file. */
export interface MappingCheck {
  valid: boolean;
  count: number;
  items: number;
  frequency?: DetectedFrequency;
}
/** For how many periods the file plans its drivers: the longest and the shortest plan of a product. */
export interface DriverPlan {
  most: number;
  fewest?: number;
}
export interface SourceAnalysis extends MappingCheck {
  /** The last period with data. */
  lastDate?: string;
  plannedPeriods?: DriverPlan | null;
  /** The groups of the file and what is calculated for them. */
  structure?: StructurePlan;
}
export interface ForecastSource extends SheetData {
  file: File;
  format: DataFormat;
  detectedFormat?: DataFormat;
  mapping: ColumnMapping;
  preparation?: Preparation;
  drivers?: SourceDrivers;
  /** Groups, sums and ratios; missing until something is grouped. */
  structure?: SourceStructure;
  /** Names of its sheet "Structure" that are no rows of the file; missing without such a sheet. */
  structureSheet?: { unknown: string[] };
  /** Set when the source is confirmed. */
  analysis?: SourceAnalysis;
  mode?: 'template' | 'custom';
  template?: TemplateId;
  /** What the data is; sales when nothing is said. */
  forecastType?: ForecastType;
  /** The saved dataset and version the source was opened from or saved as. */
  datasetId?: string | null;
  versionId?: string | null;
}
/** The column positions as the server takes them. */
export interface PreparationMapping {
  data_format: DataFormat;
  sku_col_idx: number;
  date_col_idx?: number;
  quantity_col_idx?: number;
  start_col_idx?: number;
  end_col_idx?: number;
  drivers?: DriverConfig;
  structure?: SourceStructure;
  /** Only with a saved version. */
  forecast_type?: ForecastType;
}

// --- A result ---

interface PreparedValue {
  /** The filled-in value of a missing period; for display only. */
  prepared_actual?: number | null;
  preparation_method?: string;
  set_aside_actual?: number | null;
  closed?: boolean;
}
/** A period of the history and forecast chart: a past one has actual_history, a future one future_forecast. */
export interface ForecastDataPoint extends PreparedValue {
  date: string;
  actual_history?: number | null;
  final_fit?: number | null;
  future_forecast?: number | null;
  /** At 10%, 25%, 50%, 75% and 90%, where the run measured enough past errors. */
  quantiles?: number[];
}
/** A period of the validation chart: actual_train and fitted, or actual_test and val_forecast. */
export interface ValidationDataPoint extends PreparedValue {
  date: string;
  actual_train?: number | null;
  actual_test?: number | null;
  fitted?: number | null;
  val_forecast?: number | null;
}
/** One forecast of one evaluation. */
export interface ValidationPair {
  /** The last period the forecast knew. */
  origin: string;
  date: string;
  lead: number;
  actual: number | null;
  forecast: number;
  closed?: boolean;
}
export interface ErrorFigures {
  mse?: number | null;
  mae?: number | null;
  rmse?: number | null;
  mape?: number | null;
  wape?: number | null;
}
export interface ValidationSummary {
  scheme?: string;
  forecast_horizon?: number;
  validation_period?: number;
  training_window?: number;
  evaluations?: number;
  max_evaluations?: number;
  available_evaluations?: number;
  origins?: string[];
  scored_pairs?: number;
  unique_test_dates?: number;
  chart_policy?: string;
  metrics_by_lead?: Array<ErrorFigures & { lead: number }>;
  metrics_scope?: string;
  closed_pairs?: number;
  open_day_scored_pairs?: number;
  unscored_missing_pairs?: number;
  observed_test_dates?: number;
  /** Also the forecasts without an actual value; only with missing values or an operating calendar. */
  all_forecasts?: ValidationPair[];
}

export type DriverStatus = 'estimated' | 'constant' | 'too_few_changes' | 'follows_season' | 'follows_other_driver';
/** What a result says about one driver (driver_report in the backend). */
export interface DriverColumn {
  name: string;
  type: DriverType;
  planned?: boolean;
  status: DriverStatus;
  /** The value taken for each forecast period, and whether it came from the plan. */
  future?: Array<number | null> | null;
  future_planned?: boolean[] | null;
  effect?: number | null;
  effect_low?: number | null;
  effect_high?: number | null;
  effect_unit?: 'units' | 'percent' | 'elasticity';
  distinct_from_zero?: boolean | null;
  coefficient?: number | null;
  reference?: number | null;
  logged?: boolean;
  range_source?: string | null;
}
export interface DriverReport {
  /** Whether the forecast moves with the drivers. */
  used: boolean;
  model?: string | null;
  method?: string | null;
  scale: DriverScale;
  effects_from?: string | null;
  columns: DriverColumn[];
  /** The forecast without the drivers, and the part of each driver by name, per forecast period. */
  baseline?: Array<number | null>;
  contributions?: Array<{ date: string } & Record<string, number | string | null>>;
  candidates?: string[];
}

export interface BacktestFigures {
  pairs: number;
  spread: number | null;
  bias: number | null;
  mae?: number | null;
}
/** The errors of the chosen model over the history, by lead. */
export interface ErrorBacktest extends BacktestFigures {
  origins: number;
  complete_origins: number;
  planned_origins: number;
  skipped_origins: number;
  time_limited: boolean;
  shortest_training?: number | null;
  max_origins?: number;
  horizon: number;
  first_origin: string;
  last_origin: string;
  by_lead?: Array<BacktestFigures & { lead: number }>;
}
export interface BiasCorrection {
  requested?: boolean;
  applied: boolean;
  shifts?: Array<number | null>;
  weight?: number | null;
  pairs: number;
  periods?: number;
  stretches: number;
  /** What the shift did on later forecasts of this product, and of the whole run. */
  test?: { shifted?: unknown; rmse?: number | null; rmse_corrected?: number | null; pairs?: number } | null;
  run_test?: { shifted_products: number; products: number; rmse_ratio_shifted?: number | null } | null;
}
export interface BandRecord {
  below: number[];
  above: number[];
  pairs: number;
  products: number;
}
export interface QuantileBands {
  levels: number[];
  /** The demand class whose past errors shaped the bands, or 'all'; 'own' where they are those of the row itself. */
  group: string;
  /** Of a sum or a ratio: how many separate stretches of time its past errors cover. */
  stretches?: number;
  calibration?: (BandRecord & { totals?: BandRecord | null }) | null;
  calibration_group?: string;
}
export interface DemandClass {
  demand_class: string;
  sale_periods: number;
  periods: number;
  adi?: number | null;
  cv2?: number | null;
}

/** One product's result. */
export interface ForecastResult {
  sku: string;
  requested_model?: string;
  requested_models?: string[];
  initially_selected_model?: string | null;
  model_configuration?: { seasonal?: string; drivers?: string };
  fallback_reason?: string | null;
  best_ts_model?: string | null;
  /** Only where all models together were asked for. */
  model_choice?: ModelChoiceReport;
  mse_validation?: number | null;
  mae_validation?: number | null;
  rmse_validation?: number | null;
  mape_validation?: number | null;
  /** Missing in results from before the server sent it. */
  wape_validation?: number | null;
  evaluation_metric?: string;
  value_domain?: ValueDomain;
  /** Missing in results from before there were types: those are sales. */
  forecast_type?: ForecastType;
  /** The decimals of the history, which the forecast keeps. */
  value_decimals?: number;
  /** The highest value the forecast was allowed to reach. */
  upper_limit?: number;
  resid_std?: number | null;
  r2_score?: number | null;
  validation_method?: string | null;
  validation_data?: ValidationDataPoint[];
  validation_summary?: ValidationSummary;
  /** The scored forecasts of all evaluations. */
  validation_forecasts?: ValidationPair[];
  final_training_periods?: number;
  forecast_data?: ForecastDataPoint[];
  preparation?: ResultPreparation;
  imputed_count?: number;
  set_aside_count?: number;
  dataset_version_id?: string | null;
  drivers?: DriverReport | null;
  error_backtest?: ErrorBacktest;
  bias_correction?: BiasCorrection;
  quantile_bands?: QuantileBands;
  demand_class?: DemandClass;
}

/** A row of the overview table. */
export interface OverviewRow extends Omit<ForecastResult, 'validation_method'> {
  status: 'success' | 'running' | 'not_run';
  validation_method: string | null;
}
