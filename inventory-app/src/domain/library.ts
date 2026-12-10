// The library of saved inputs (backend/inventory_library.py): its shapes, and how
// what is on the page becomes a saved input and the other way round.
import type { SpreadBasis } from './forecastRun';
import { DEFAULT_LEAD_TIME, DEFAULT_PARAMS, policyOf, serviceMeasureOf } from './params';
import { ownParams, toLibraryParameters, toProductParameters, type OwnState } from './parameterSheet';
import { mapOrderDecision, type ApiLeadTimeConfig, type ApiOpenOrder, type ApiOrderDecision } from './requests';
import { DEMAND_CLASSES } from './types';
import type { ForecastPoint, LeadTimeConfig, OptimizationResult, OptimizationStatus, Params, PathGroup, Policy, ServiceMeasure } from './types';

// ---------- Shapes of the server ----------

export interface LibraryParameters {
  /** A product's own policy; the input's policy applies to the products without one. */
  policy?: Policy;
  initial_stock?: number;
  lead_time_config?: Partial<ApiLeadTimeConfig>;
  min_order_qty?: number;
  order_quantity?: number;
  open_orders?: ApiOpenOrder[];
  backorders?: number;
  review_period?: number;
  order_interval_reviews?: number;
  target_service_level?: number;
  service_measure?: ServiceMeasure;
  error_persistence?: number;
}

/** Where the forecasts of an input come from: the three ways in. */
export interface LibrarySource {
  kind: 'template' | 'upload' | 'forecast_run';
  filename?: string | null;
  forecast_run_id?: string | null;
  export_sha256?: string | null;
  module?: string | null;
  frequency?: string | null;
  data_cutoff?: string | null;
}

export interface LibraryInput {
  schema_version?: string;
  policy: Policy;
  source: LibrarySource;
  stock_date?: string | null;
  defaults: LibraryParameters;
  products: Array<{
    sku_id: string;
    forecast: ForecastPoint[];
    spread_basis?: SpreadBasis | null;
    parameters: LibraryParameters;
  }>;
}

/** Whether each product can be optimized, and why not. */
export interface CheckReport {
  ready: boolean;
  ready_products: number;
  missing: { initial_stock: number };
  on_shared_value: { initial_stock: number };
  not_ready: string[];
  issues: Array<{ sku_id: string | null; code: string; message: string }>;
  issue_count: number;
}

export interface ResultSummary {
  products: number;
  products_in_version?: number | null;
  successful: number;
  failed: number;
  tuned: number;
  avg_alpha: number | null;
  avg_beta: number | null;
  avg_safety_factor: number | null;
  total_avg_inventory: number | null;
}

export interface StoredResultInfo {
  id: string;
  job_id: string | null;
  created_at: string;
  summary: ResultSummary;
}

export interface VersionInfo {
  id: string;
  version_number: number;
  created_at: string;
  byte_size: number;
  summary: {
    source?: LibrarySource;
    stock_date?: string | null;
    counts?: { products: number; forecast_rows: number };
    forecast?: { first_date: string; last_date: string };
    ready_products?: number;
    missing?: { initial_stock: number };
  };
  result_count: number;
  latest_result: StoredResultInfo | null;
}

export interface SavedInputInfo {
  id: string;
  name: string;
  source_filename: string | null;
  created_at: string;
  updated_at: string;
  version_count: number;
  latest_version: VersionInfo | null;
  /** All versions, newest first; only when one saved input is asked for. */
  versions?: VersionInfo[];
}

/** What is kept of a product's result: the policy and its service figures. */
export interface StoredFigures {
  success?: boolean;
  error?: string;
  status?: string | null;
  service_measure?: string | null;
  policy?: string | null;
  order_quantity?: number | null;
  target_alpha?: number;
  achieved_alpha?: number;
  achieved_alpha_period?: number | null;
  achieved_beta?: number;
  optimal_safety_factor?: number;
  avg_s_t?: number;
  avg_S_t?: number;
  mc_avg_inventory?: number | null;
  mc_avg_stockout_days?: number | null;
  judged_cycles_per_run?: number | null;
  demand_model?: string | null;
  path_group?: string | null;
  order_today?: ApiOrderDecision | null;
}

export interface OpenedVersion {
  saved_input: SavedInputInfo;
  version: VersionInfo;
  input: LibraryInput;
  report: CheckReport;
  result: (StoredResultInfo & { products: Record<string, StoredFigures> }) | null;
}

export interface SaveAnswer {
  saved_input: SavedInputInfo;
  version: VersionInfo;
  report: CheckReport;
  created: boolean;
}

// ---------- The page and the library ----------

/** What the page holds of an input. */
export interface PageInput {
  source: LibrarySource;
  skus: string[];
  grouped: Record<string, ForecastPoint[]>;
  bases: Record<string, SpreadBasis>;
  defaults: Params;
  own: OwnState;
}

const persistence = (params: Partial<Params>) => (
  params.errorPersistence == null ? {} : { error_persistence: Math.min(Math.max(Number(params.errorPersistence) || 0, 0), 0.95) }
);

/** The values for all products; a product's own (with its own policy, if it has one). */
const defaultsOf = (params: Params): LibraryParameters => ({ ...toLibraryParameters(params), ...persistence(params) });
const parametersOf = (own: Partial<Params>): LibraryParameters => ({ ...toProductParameters(own), ...persistence(own) });

/** The input on the page as the library stores it. */
export function toLibraryInput(page: PageInput): LibraryInput {
  return {
    policy: page.defaults.policy,
    source: page.source,
    defaults: defaultsOf(page.defaults),
    products: page.skus.map((sku) => ({
      sku_id: sku,
      forecast: page.grouped[sku] || [],
      ...(page.bases[sku] ? { spread_basis: page.bases[sku] } : {}),
      parameters: parametersOf(ownParams(sku, page.own)),
    })),
  };
}

/**
 * The planning parameters of the page in one text, to tell whether they still
 * are what was saved. The forecasts cannot change on the page, so they are left out.
 */
export function parametersSignature(page: Pick<PageInput, 'skus' | 'defaults' | 'own'>): string {
  const { policy } = page.defaults;
  return JSON.stringify([policy, defaultsOf(page.defaults), page.skus.map((sku) => [sku, parametersOf(ownParams(sku, page.own))])]);
}

function fromApiLeadTime(config: Partial<ApiLeadTimeConfig>): LeadTimeConfig {
  return {
    type: config.type || 'deterministic',
    deterministicValue: config.deterministic_value ?? DEFAULT_LEAD_TIME.deterministicValue,
    values: config.values?.length ? config.values.map(({ value, probability }) => ({ value, probability })) : DEFAULT_LEAD_TIME.values,
    poissonLambda: config.poisson_lambda ?? DEFAULT_LEAD_TIME.poissonLambda,
    binomialN: config.binomial_n ?? DEFAULT_LEAD_TIME.binomialN,
    binomialP: config.binomial_p ?? DEFAULT_LEAD_TIME.binomialP,
    uniformMin: config.uniform_min ?? DEFAULT_LEAD_TIME.uniformMin,
    uniformMax: config.uniform_max ?? DEFAULT_LEAD_TIME.uniformMax,
  };
}

function fromLibraryParameters(parameters: LibraryParameters): Partial<Params> {
  const own: Partial<Params> = {};
  if (parameters.policy) own.policy = policyOf(parameters.policy);
  if (parameters.initial_stock != null) own.initialStock = parameters.initial_stock;
  if (parameters.lead_time_config) own.leadTimeConfig = fromApiLeadTime(parameters.lead_time_config);
  if (parameters.min_order_qty != null) own.moqValue = parameters.min_order_qty;
  if (parameters.order_quantity != null) own.orderQuantity = parameters.order_quantity;
  if (parameters.open_orders?.length) own.openOrders = parameters.open_orders.map((order) => ({ quantity: order.quantity, arrivalDate: order.arrival_date }));
  if (parameters.backorders != null) own.backorders = parameters.backorders;
  if (parameters.review_period != null) own.reviewPeriod = parameters.review_period;
  if (parameters.order_interval_reviews != null) own.orderInterval = parameters.order_interval_reviews;
  if (parameters.target_service_level != null) own.serviceLevel = parameters.target_service_level;
  if (parameters.service_measure) own.serviceMeasure = parameters.service_measure;
  if (parameters.error_persistence != null) own.errorPersistence = parameters.error_persistence;
  return own;
}

/** A stored input as the page holds it. Its per-product values are the user's own; no file stands behind them. */
export function fromLibraryInput(input: LibraryInput): PageInput {
  const grouped: Record<string, ForecastPoint[]> = {};
  const bases: Record<string, SpreadBasis> = {};
  const overrides: Record<string, Partial<Params>> = {};
  input.products.forEach((product) => {
    grouped[product.sku_id] = product.forecast;
    if (product.spread_basis) bases[product.sku_id] = product.spread_basis;
    const own = fromLibraryParameters(product.parameters || {});
    if (Object.keys(own).length) overrides[product.sku_id] = own;
  });
  return {
    source: input.source,
    skus: input.products.map((product) => product.sku_id),
    grouped,
    bases,
    // Stock on hand has no value for all products unless the input gives one.
    defaults: { ...DEFAULT_PARAMS, initialStock: null, ...fromLibraryParameters(input.defaults || {}), policy: policyOf(input.policy) },
    own: { overrides, file: {} },
  };
}

/** A stored product result as the page shows it: the policy and its figures, without a day-by-day run. */
export function storedOptimization(sku: string, figures: StoredFigures): OptimizationResult {
  const status: OptimizationStatus = figures.status === 'target_not_reachable' || figures.status === 'forecast_too_short' ? figures.status : 'tuned';
  return {
    skuId: sku,
    targetAlpha: figures.target_alpha ?? 0,
    achievedAlpha: figures.achieved_alpha ?? 0,
    achievedAlphaPeriod: figures.achieved_alpha_period ?? null,
    achievedBeta: figures.achieved_beta ?? 0,
    optimalSafetyFactor: figures.optimal_safety_factor ?? 1,
    avgSt: figures.avg_s_t ?? 0,
    avgST: figures.avg_S_t ?? 0,
    recommendedInitialStock: 0,
    iterationsUsed: 0,
    convergenceAchieved: status === 'tuned',
    status,
    serviceMeasure: serviceMeasureOf(figures.service_measure),
    policy: policyOf(figures.policy),
    orderQuantity: figures.order_quantity ?? null,
    judgedCyclesPerRun: figures.judged_cycles_per_run ?? null,
    demandModel: figures.demand_model === 'error_paths' || figures.demand_model === 'ratio_paths' ? figures.demand_model : 'gamma',
    pathGroup: figures.path_group === 'all' || (DEMAND_CLASSES as readonly string[]).includes(figures.path_group ?? '') ? figures.path_group as PathGroup : null,
    mcAvgInventory: figures.mc_avg_inventory ?? null,
    mcAvgStockoutDays: figures.mc_avg_stockout_days ?? null,
    orderToday: mapOrderDecision(figures.order_today),
    metrics: null,
  };
}

/** The stored results of a version, split into policies and the products that failed. */
export function storedResults(products: Record<string, StoredFigures>) {
  const results: Record<string, OptimizationResult> = {};
  const failures: Record<string, string> = {};
  Object.entries(products).forEach(([sku, figures]) => {
    if (figures.success === false) failures[sku] = figures.error || 'Optimization failed';
    else results[sku] = storedOptimization(sku, figures);
  });
  return { results, failures };
}
