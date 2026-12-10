// Shapes used across the inventory module.

export type LeadTimeType = 'deterministic' | 'value' | 'poisson' | 'binomial' | 'uniform';

export interface LeadTimeValue {
  value: number;
  probability: number;
}

export interface LeadTimeConfig {
  type: LeadTimeType;
  deterministicValue: number;
  values: LeadTimeValue[];
  poissonLambda: number;
  binomialN: number;
  binomialP: number;
  uniformMin: number;
  uniformMax: number;
}

/**
 * What a service target counts: 'cycle' is the share of replenishment cycles
 * without a stockout (α_c), 'period' the share of days without a stockout (α_p),
 * 'fill' the share of demand delivered from stock (β).
 */
export type ServiceMeasure = 'cycle' | 'period' | 'fill';

/** An order that is placed and not yet received. */
export interface OpenOrder {
  quantity: number;
  /** The day it is received, as YYYY-MM-DD. */
  arrivalDate: string;
}

/**
 * The policy: 'rsS' orders up to S when the position is at or below s; 'rsq'
 * orders a fixed quantity q, in as many lots as bring the position back above s.
 */
export type Policy = 'rsS' | 'rsq';

/** The parameters shown in the sidebar. */
export interface Params {
  /** One policy for the whole input: only the value for all products counts. */
  policy: Policy;
  /**
   * Stock on hand at the end of the decision day (the day before the forecast starts), after that day's sales.
   * Null when none is given: it is a fact of each product, so there is no value to assume.
   */
  initialStock: number | null;
  /** Orders on their way. Like the stock a fact of one product: there is none for all products. */
  openOrders: OpenOrder[];
  /** Quantity owed to customers and not yet delivered; 0 means none. A fact of one product. */
  backorders: number;
  leadTimeConfig: LeadTimeConfig;
  reviewPeriod: number;
  /** Target cycle service level as a fraction, 0.95 = 95 %. */
  serviceLevel: number;
  /** Minimum order quantity; 0 means none. */
  moqValue: number;
  /** (r, s, q) only: the fixed quantity of one order; 0 means the forecast demand of one order interval. */
  orderQuantity: number;
  /** Wanted number of reviews between two orders; sets the order size S − s from the forecast. */
  orderInterval: number;
  /** Share of one day's forecast error that carries over into the next day; 0 means independent days. */
  errorPersistence: number;
  /** What the target is a target for. */
  serviceMeasure: ServiceMeasure;
}

/** One forecast period of one product, as sent to the engine. */
export interface ForecastPoint {
  date: string;
  p50: number;
  p90: number;
  resid_std?: number;
  horizon_index?: number;
}

/** Per-product parameters read from optional columns of the uploaded file. */
export interface FileSkuParams {
  initialStock: number | null;
  leadTime: number | null;
  leadTimeStd: number;
  reviewPeriod: number | null;
  /** null when the file gives none, so the value for all products applies. */
  moqValue: number | null;
  serviceLevel: number | null;
}

export type FormatType = 'vertical' | 'horizontal' | 'forecaster_prefixed' | 'forecaster' | 'operartis_residual';

export type ParamColumnKey =
  | 'initial_stock'
  | 'lead_time_mean'
  | 'lead_time_std'
  | 'review_period'
  | 'min_order_qty'
  | 'target_service_level';

export const PARAM_COLUMN_KEYS: ParamColumnKey[] = [
  'initial_stock',
  'lead_time_mean',
  'lead_time_std',
  'review_period',
  'min_order_qty',
  'target_service_level',
];

/** Which file column feeds which field. Empty string = not mapped. */
export interface Mapping extends Record<ParamColumnKey, string> {
  format: FormatType;
  sku_id: string;
  // vertical
  date?: string;
  p50?: string;
  p90?: string;
  // horizontal and forecaster_prefixed
  p50_columns?: string[];
  p90_columns?: string[];
  start_date?: string;
  // forecaster and operartis_residual
  date_columns?: string[];
  p90_variance_factor?: number;
  // operartis_residual
  resid_std?: string;
  forecast_columns?: string[];
  forecast_horizon?: number;
  header_row_index?: number;
}

/** Parameters the user chose to take from the file; these are read-only in Optimize mode. */
export type LockState = Partial<Record<ParamColumnKey, boolean>>;

/** What the first look at a file found before any mapping. */
export interface FileMetadata {
  isOperartisForecast?: boolean;
  headerRowIndex?: number;
  forecastHorizon?: number;
}

export interface ParsedFile {
  /** Forecast per product, only products with at least one usable period. */
  grouped: Record<string, ForecastPoint[]>;
  skus: string[];
  skuParams: Record<string, FileSkuParams>;
  /** Present when the file carries past forecast errors (an Operartis forecast report with validation sheets). */
  validation?: FileValidation;
}

/** What was taken from a forecast report's past forecast errors. */
export interface FileValidation {
  /** Share of a day's forecast error carried into the next day, pooled over the file's products; null if not estimable. */
  persistence: number | null;
  /** Number of products whose error spread comes from those errors instead of Resid_Std. */
  spreadProducts: number;
}

// ---------- Results ----------

/** An order as the engine reports it: quantity plus the day it is due. */
export interface OrderInfo {
  qty?: number;
  quantity?: number;
  arrival_day?: number;
  [key: string]: unknown;
}

/** One simulated day (TimelineEntry in backend/inventory_engine.py). */
export interface TimelineDay {
  day: number;
  date: string;
  p50: number;
  p90: number;
  /** Reorder point for the day. */
  s_t: number;
  /** Order-up-to level for the day. */
  S_t: number;
  invBeforeArrival: number;
  arrivedQty: number;
  invAfterArrival: number;
  actualDemand: number;
  fulfilled: number;
  invBeforeDemand: number;
  invAfterDemand: number;
  shortage: number;
  backlog: number;
  stockoutEvent: boolean;
  orderPlaced: OrderInfo | null;
  pipelineOrders: OrderInfo[];
  inventoryPosition: number;
  inTransit: number;
  undershoot: number;
  isReviewDay: boolean;
  /** Day 0: the day the stock figures are from. It has no demand of its own. */
  isDecisionDay: boolean;
}

/**
 * The review of the decision day: what to order now. It rests on the figures
 * given and on that day's s and S, so it is exact, unlike the simulated days after it.
 */
export interface OrderDecision {
  date: string;
  stock: number;
  openOrders: number;
  backorders: number;
  /** Stock + open orders − backorders. */
  inventoryPosition: number;
  reorderPoint: number;
  orderUpTo: number;
  /** The fixed order quantity q of an (r, s, q) policy; null for (r, s, S). */
  lotSize: number | null;
  /** 0: no order is due. */
  orderQty: number;
}

export interface TimelineMetrics {
  alpha: number;
  beta: number;
  avgInventory: number;
  totalStockouts: number;
  totalDays?: number;
  alpha_steady?: number | null;
  /** Share of replenishment cycles after the warm-up without a stockout: what the optimizer targets. */
  alpha_cycle?: number | null;
  beta_steady?: number | null;
  warmup_days?: number | null;
  warmup_stockout_days?: number | null;
  steady_state_days?: number | null;
}

export interface SimResult {
  jobId?: string | null;
  skuId?: string;
  timeline: TimelineDay[];
  metrics: TimelineMetrics | null;
  /** The policy the run was simulated with: an (r, s, q) run has no order-up-to level to show. */
  policy?: Policy;
}

export type OptimizationStatus = 'tuned' | 'target_not_reachable' | 'forecast_too_short';
/** How the simulated demand was drawn: from the past error paths of a forecast run, or from a gamma distribution. */
export type DemandModel = 'error_paths' | 'ratio_paths' | 'gamma';
/** How often a product sells and how even its sales are, as the forecast run sorted it. */
export type DemandClass = 'steady' | 'erratic' | 'intermittent' | 'lumpy';
export const DEMAND_CLASSES: readonly DemandClass[] = ['steady', 'erratic', 'intermittent', 'lumpy'];
/** Whose past paths demand was drawn from: the products of one demand class, or all products of the run. */
export type PathGroup = DemandClass | 'all';

export interface OptimizationResult {
  jobId?: string | null;
  skuId: string;
  /** The target of the chosen measure. */
  targetAlpha: number;
  /** α_c: the share of replenishment cycles without a stockout. */
  achievedAlpha: number;
  /** α_p: the share of days without a stockout; null in a result from before the engine gave it. */
  achievedAlphaPeriod: number | null;
  achievedBeta: number;
  optimalSafetyFactor: number;
  avgSt: number;
  avgST: number;
  recommendedInitialStock: number;
  iterationsUsed: number;
  convergenceAchieved: boolean;
  /** Whether the safety factor could be tuned to the target, and if not, why. */
  status: OptimizationStatus;
  /** The measure the target was set for. */
  serviceMeasure: ServiceMeasure;
  policy: Policy;
  /** For (r, s, q): the q the policy ran with. */
  orderQuantity: number | null;
  /** Replenishment cycles judged per simulated run: how much the result rests on. */
  judgedCyclesPerRun: number | null;
  /** How the simulated demand was drawn; absent in a result from before the engine said so. */
  demandModel?: DemandModel;
  /** Whose past paths; null for the gamma draw and in a result from before the engine said so. */
  pathGroup?: PathGroup | null;
  mcAvgInventory: number | null;
  mcAvgStockoutDays: number | null;
  /** What to order on the decision day; null for a result made before the engine gave it. */
  orderToday: OrderDecision | null;
  timeline?: TimelineDay[];
  metrics: TimelineMetrics | null;
}
