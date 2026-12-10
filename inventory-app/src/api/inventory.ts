// Calls to the inventory engine and the shapes it answers with.
import { createApi, ApiError, sleep } from '../../../app-shared/api';
import type { ForecastRun, ForecastRunSummary } from '../domain/forecastRun';
import type { LibraryInput, CheckReport, OpenedVersion, SaveAnswer, SavedInputInfo, StoredResultInfo, VersionInfo } from '../domain/library';
import { policyOf, serviceMeasureOf } from '../domain/params';
import type { SheetRead } from '../domain/parameterSheet';
import { mapOrderDecision, type ApiOrderDecision, type BatchRequest, type SimulationRequest } from '../domain/requests';
import { DEMAND_CLASSES } from '../domain/types';
import type { DemandModel, PathGroup, OptimizationResult, OptimizationStatus, OrderInfo, SimResult, TimelineDay, TimelineMetrics } from '../domain/types';

const api = createApi('/inventory');

interface ApiTimelineEntry {
  day: number;
  date: string;
  p50: number;
  p90: number;
  s_t: number;
  S_t: number;
  inv_before_arrival: number;
  arrived_qty: number;
  inv_after_arrival: number;
  actual_demand: number;
  fulfilled: number;
  inv_before_demand: number;
  inv_after_demand: number;
  shortage: number;
  backlog: number;
  stockout_event: boolean;
  order_placed: OrderInfo | null;
  pipeline_orders: OrderInfo[];
  inventory_position: number;
  in_transit: number;
  undershoot: number;
  is_review_day: boolean;
  is_decision_day?: boolean;
}


interface ApiMetrics {
  alpha: number;
  beta: number;
  avg_inventory: number;
  total_stockouts: number;
  total_days?: number;
  alpha_steady?: number | null;
  alpha_cycle?: number | null;
  beta_steady?: number | null;
  warmup_days?: number | null;
  warmup_stockout_days?: number | null;
  steady_state_days?: number | null;
}

interface ApiOptimization {
  job_id?: string | null;
  sku_id: string;
  target_alpha: number;
  achieved_alpha: number;
  policy?: string | null;
  order_quantity?: number | null;
  achieved_alpha_period?: number | null;
  achieved_beta: number;
  optimal_safety_factor: number;
  avg_s_t: number;
  avg_S_t: number;
  recommended_initial_stock: number;
  iterations_used: number;
  convergence_achieved: boolean;
  status?: string | null;
  service_measure?: string | null;
  judged_cycles_per_run?: number | null;
  demand_model?: string | null;
  path_group?: string | null;
  mc_avg_inventory?: number | null;
  mc_avg_stockout_days?: number | null;
  timeline?: ApiTimelineEntry[] | null;
  metrics?: ApiMetrics | null;
  order_today?: ApiOrderDecision | null;
}

export function mapTimeline(entries: ApiTimelineEntry[]): TimelineDay[] {
  return entries.map((entry) => ({
    day: entry.day,
    date: entry.date,
    p50: entry.p50,
    p90: entry.p90,
    s_t: entry.s_t,
    S_t: entry.S_t,
    invBeforeArrival: entry.inv_before_arrival,
    arrivedQty: entry.arrived_qty,
    invAfterArrival: entry.inv_after_arrival,
    actualDemand: entry.actual_demand,
    fulfilled: entry.fulfilled,
    invBeforeDemand: entry.inv_before_demand,
    invAfterDemand: entry.inv_after_demand,
    shortage: entry.shortage,
    backlog: entry.backlog,
    stockoutEvent: entry.stockout_event,
    orderPlaced: entry.order_placed,
    pipelineOrders: entry.pipeline_orders,
    inventoryPosition: entry.inventory_position,
    inTransit: entry.in_transit,
    undershoot: entry.undershoot,
    isReviewDay: entry.is_review_day,
    isDecisionDay: Boolean(entry.is_decision_day),
  }));
}

export function mapMetrics(metrics: ApiMetrics | null | undefined): TimelineMetrics | null {
  if (!metrics) return null;
  return {
    alpha: metrics.alpha,
    beta: metrics.beta,
    avgInventory: metrics.avg_inventory,
    totalStockouts: metrics.total_stockouts,
    totalDays: metrics.total_days,
    alpha_steady: metrics.alpha_steady,
    alpha_cycle: metrics.alpha_cycle,
    beta_steady: metrics.beta_steady,
    warmup_days: metrics.warmup_days,
    warmup_stockout_days: metrics.warmup_stockout_days,
    steady_state_days: metrics.steady_state_days,
  };
}

/** The engine's verdict on the search; an answer without one is read from its older convergence flag. */
function toStatus(result: ApiOptimization): OptimizationStatus {
  if (result.status === 'tuned' || result.status === 'target_not_reachable' || result.status === 'forecast_too_short') return result.status;
  return result.convergence_achieved ? 'tuned' : 'target_not_reachable';
}

/** How the engine drew demand; a result from before it said so used the gamma distribution. */
export const pathGroupOf = (value: string | null | undefined): PathGroup | null => (
  value === 'all' || (DEMAND_CLASSES as readonly string[]).includes(value ?? '') ? value as PathGroup : null
);

export const demandModelOf = (value: string | null | undefined): DemandModel => (
  value === 'error_paths' || value === 'ratio_paths' ? value : 'gamma'
);

export function mapOptimization(result: ApiOptimization): OptimizationResult {
  return {
    jobId: result.job_id,
    skuId: result.sku_id,
    targetAlpha: result.target_alpha,
    achievedAlpha: result.achieved_alpha,
    achievedAlphaPeriod: result.achieved_alpha_period ?? null,
    achievedBeta: result.achieved_beta,
    optimalSafetyFactor: result.optimal_safety_factor,
    avgSt: result.avg_s_t,
    avgST: result.avg_S_t,
    recommendedInitialStock: result.recommended_initial_stock,
    iterationsUsed: result.iterations_used,
    convergenceAchieved: result.convergence_achieved,
    status: toStatus(result),
    serviceMeasure: serviceMeasureOf(result.service_measure),
    policy: policyOf(result.policy),
    orderQuantity: result.order_quantity ?? null,
    judgedCyclesPerRun: result.judged_cycles_per_run ?? null,
    demandModel: demandModelOf(result.demand_model),
    pathGroup: pathGroupOf(result.path_group),
    mcAvgInventory: result.mc_avg_inventory ?? null,
    mcAvgStockoutDays: result.mc_avg_stockout_days ?? null,
    orderToday: mapOrderDecision(result.order_today),
    timeline: result.timeline ? mapTimeline(result.timeline) : undefined,
    metrics: mapMetrics(result.metrics),
  };
}

/** One simulated run, for the day-by-day chart. */
export async function simulateTimeline(body: SimulationRequest): Promise<SimResult> {
  const result = await api.post<{ job_id?: string | null; timeline: ApiTimelineEntry[]; metrics: ApiMetrics }>('/inventory/simulate-timeline', body);
  return { jobId: result.job_id, timeline: mapTimeline(result.timeline), metrics: mapMetrics(result.metrics) };
}

// ---------- Batches (optimize every product; runs in the server's queue) ----------

export interface BatchStatus {
  job_id: string;
  status: 'queued' | 'processing' | 'cancel_requested' | 'completed' | 'canceled' | 'failed';
  progress?: number;
  /** Place in the queue while waiting; 1 = next. */
  position?: number;
  total_skus?: number;
  completed_skus?: number;
  successful?: number;
  failed?: number;
  workers_used?: number | null;
  error?: string | null;
}

export interface BatchProgress {
  status: BatchStatus['status'];
  position: number;
  completed: number;
  total: number;
}

export interface BatchOutcome {
  jobId: string;
  totalSkus: number;
  successful: number;
  workersUsed: number | null;
  results: Record<string, OptimizationResult>;
  /** Products the engine could not optimize, with its reason. */
  failures: Record<string, string>;
}

type ApiBatchItem = (ApiOptimization & { success: true }) | { success: false; sku_id?: string; error?: string };

export const submitBatch = (body: BatchRequest) => api.post<BatchStatus>('/inventory/optimize-batch', body);
export const cancelBatch = (jobId: string) => api.post<{ status: string }>(`/inventory/batch-cancel/${encodeURIComponent(jobId)}`);

/**
 * Follow a queued batch until it ends. Returns its results, or null if it was
 * cancelled. The batch keeps running on the server, so up to five failed
 * status checks in a row are ridden out; a refusal (4xx) ends the wait at once.
 */
export async function waitForBatch(
  accepted: BatchStatus,
  onProgress: (progress: BatchProgress) => void,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<BatchOutcome | null> {
  const jobId = encodeURIComponent(accepted.job_id);
  let status = accepted;
  let polls = 0;
  let failedPolls = 0;
  for (;;) {
    onProgress({
      status: status.status,
      position: status.position || 0,
      completed: status.completed_skus || 0,
      total: status.total_skus || 0,
    });
    if (status.status === 'completed') break;
    if (status.status === 'canceled') return null;
    if (status.status === 'failed') throw new Error(status.error || 'Batch optimization failed');

    // Small batches finish in seconds: check quickly at first, then once a second.
    await wait(polls < 6 ? 400 : 1000);
    polls += 1;
    try {
      status = await api.get<BatchStatus>(`/inventory/batch-status/${jobId}`);
      failedPolls = 0;
    } catch (error) {
      const refused = error instanceof ApiError && error.status < 500;
      failedPolls += 1;
      if (refused || failedPolls > 5) throw error;
    }
  }

  const result = await api.get<{ job_id: string; total_skus: number; successful: number; workers_used?: number | null; results: Record<string, ApiBatchItem> }>(
    `/inventory/batch-result/${jobId}`,
  );
  const results: Record<string, OptimizationResult> = {};
  const failures: Record<string, string> = {};
  for (const [sku, item] of Object.entries(result.results)) {
    if (item.success) results[sku] = mapOptimization(item);
    else failures[sku] = item.error || 'Optimization failed';
  }
  return { jobId: result.job_id, totalSkus: result.total_skus, successful: result.successful, workersUsed: result.workers_used ?? null, results, failures };
}

// ---------- Forecast runs (the forecast straight from the forecaster, no file) ----------

/** Completed forecast runs the user may plan on, newest first. */
export const listForecastRuns = () => api.get<{ runs: ForecastRunSummary[] }>('/inventory/forecast-runs');
/** One run's forecast as the engine reads it. */
export const getForecastRun = (runId: string) => api.get<ForecastRun>(`/inventory/forecast-runs/${encodeURIComponent(runId)}`);

// ---------- The parameter sheet (planning parameters per product, through Excel) ----------

/** Download the sheet to fill in: the products with the values they have of their own. */
export const downloadParameterSheet = (body: unknown) => api.postForDownload('/inventory/parameter-sheet', body, 'Operartis_Inventory_Parameters.xlsx');

/** Have the server read a filled-in sheet for the products on screen. Nothing is saved. */
export function readParameterSheet(file: File, skus: string[], policy: string): Promise<SheetRead> {
  const form = new FormData();
  form.append('file', file);
  form.append('sku_ids', JSON.stringify(skus));
  form.append('policy', policy);
  return api.postForm<SheetRead>('/inventory/parameter-sheet/read', form);
}

// ---------- The library of saved inputs, and the Operartis example ----------

const inputPath = (inputId: string) => `/inventory/saved-inputs/${encodeURIComponent(inputId)}`;
const versionPath = (inputId: string, versionId: string) => `${inputPath(inputId)}/versions/${encodeURIComponent(versionId)}`;

export const listSavedInputs = () => api.get<{ saved_inputs: SavedInputInfo[]; limits: { saved_inputs: number } }>('/inventory/saved-inputs');
/** One saved input with all its versions. */
export const getSavedInput = (inputId: string) => api.get<SavedInputInfo>(inputPath(inputId));
export const createSavedInput = (name: string, input: LibraryInput, sourceFilename: string | null) => (
  api.post<SaveAnswer>('/inventory/saved-inputs', { name, input, source_filename: sourceFilename })
);
/** Save the input as the next version; the same content again is not a new version. */
export const saveInputVersion = (inputId: string, input: LibraryInput) => api.post<SaveAnswer>(`${inputPath(inputId)}/versions`, { input });
export const openInputVersion = (inputId: string, versionId: string) => api.get<OpenedVersion>(versionPath(inputId, versionId));
export const renameSavedInput = (inputId: string, name: string) => api.patch<SavedInputInfo>(inputPath(inputId), { name });
export const deleteSavedInput = (inputId: string) => api.delete<{ deleted: boolean }>(inputPath(inputId));
/** What taking a newer forecast into a saved input changed. */
export interface ForecastUpdateChanges {
  /** New in the run: they have no parameters yet. */
  added: string[];
  /** No longer in the run. */
  dropped: string[];
  refused: Array<{ sku_id: string; reason: string }>;
  warnings: string[];
}
/** Next version with the forecasts of a run; every product keeps the parameters of the base version. */
export const updateForecastFromRun = (inputId: string, forecastRunId: string, baseVersionId: string) => (
  api.post<SaveAnswer & { changes: ForecastUpdateChanges }>(`${inputPath(inputId)}/versions/from-forecast-run`, { forecast_run_id: forecastRunId, base_version_id: baseVersionId })
);
/** Queue the optimization of a saved version on the server; followed like any batch. */
export const optimizeInputVersion = (inputId: string, versionId: string, skus: string[], runs: number) => (
  api.post<BatchStatus>(`${versionPath(inputId, versionId)}/optimize`, { sku_ids: skus, num_simulation_runs: runs })
);
/** Keep a finished optimization with the version it was started from. */
export const attachVersionResult = (inputId: string, versionId: string, jobId: string) => (
  api.post<{ result: StoredResultInfo; version: VersionInfo; created: boolean }>(`${versionPath(inputId, versionId)}/results`, { job_id: jobId })
);

/** One of the Operartis example inputs (GET /inventory/templates). */
export interface TemplateInfo {
  id: string;
  name: string;
  description: string;
  products: number;
  periods: number;
  frequency: string;
  filename: string;
}
export const listTemplates = () => api.get<{ templates: TemplateInfo[] }>('/inventory/templates');
/** The Operartis example as an input to work with. */
export const openTemplate = () => api.get<{ input: LibraryInput; report: CheckReport }>('/inventory/templates/example');
/** The example as an Excel file in the layout the upload reads. */
export const downloadTemplate = () => api.getForDownload('/inventory/templates/example/download', 'Operartis_Inventory_Template.xlsx');

/** Download the Excel report for the results on screen. */
export const exportReport = (body: unknown) => api.postForDownload('/inventory/export-report', body, 'Operartis_Inventory_Report.xlsx');
