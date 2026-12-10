// A completed forecast run as the inventory engine reads it, and what the page
// keeps of it. The server builds this view from the run's forecast export
// (backend/FORECAST_EXPORT_CONTRACT.md), so nothing is estimated here.
import type { LibrarySource } from './library';
import type { FileValidation, ForecastPoint } from './types';

/**
 * Where a product's forecast error spread comes from: its own past forecasts,
 * the run's other products (too few of its own), or only the model's fit to
 * its training data, which is usually too small.
 */
export type SpreadBasis = 'validation' | 'group' | 'in_sample';

/** One row of GET /inventory/forecast-runs. */
export interface ForecastRunSummary {
  forecast_run_id: string;
  module: string;
  input_filename: string | null;
  /** UTC, without a zone suffix. */
  completed_at: string | null;
}

/** GET /inventory/forecast-runs/{id}. */
export interface ForecastRun {
  forecast_run_id: string;
  export_sha256: string;
  module?: string | null;
  input_filename?: string | null;
  frequency?: string | null;
  /** Last day of the sales the forecast was made from. */
  data_cutoff?: string | null;
  /** Share of one forecast period's error carried into the next; null when the run cannot say. */
  error_persistence: number | null;
  /**
   * How many past paths the run has for the simulation to draw demand from: error paths, and the same
   * paths as actual ÷ forecast for slow movers. Null when it has too few.
   */
  error_paths?: { paths: number; horizon: number; products: number; ratio_paths?: number } | null;
  warnings: string[];
  series: Array<{
    sku_id: string;
    basis: SpreadBasis;
    pairs: number;
    bias: number | null;
    forecast_data: Array<{ date: string; p50: number; p90: number; resid_std: number | null }>;
  }>;
  /** Products of the run the optimizer cannot use, with the reason. */
  refused: Array<{ sku_id: string; reason: string }>;
}

export interface LoadedForecastRun {
  runId: string;
  /** The name of the sales file the forecast was made from, if it had one. */
  name: string | null;
  /** The run as the source of a saved input: its ID and the exact export the forecasts were read from. */
  source: LibrarySource;
  skus: string[];
  grouped: Record<string, ForecastPoint[]>;
  bases: Record<string, SpreadBasis>;
  validation: FileValidation;
  /** Past error paths the simulation draws demand from; 0 when the run has too few. */
  errorPaths: number;
  refused: Array<{ sku: string; reason: string }>;
  warnings: string[];
}

/** The page's data for a forecast run: the same shapes an uploaded forecast report gives. */
export function readForecastRun(run: ForecastRun): LoadedForecastRun {
  const grouped: Record<string, ForecastPoint[]> = {};
  const bases: Record<string, SpreadBasis> = {};
  run.series.forEach((item) => {
    if (!item.forecast_data.length) return;
    grouped[item.sku_id] = item.forecast_data.map((row, index) => ({
      date: row.date,
      p50: row.p50,
      p90: row.p90,
      // Marks the forecast as one that carries its own error spread, as a forecast report does.
      resid_std: row.resid_std ?? 0,
      horizon_index: index + 1,
    }));
    bases[item.sku_id] = item.basis;
  });
  const skus = Object.keys(grouped);
  return {
    runId: run.forecast_run_id,
    name: run.input_filename || null,
    source: {
      kind: 'forecast_run',
      filename: run.input_filename || null,
      forecast_run_id: run.forecast_run_id,
      export_sha256: run.export_sha256,
      module: run.module ?? null,
      frequency: run.frequency ?? null,
      data_cutoff: run.data_cutoff ?? null,
    },
    skus,
    grouped,
    bases,
    validation: {
      persistence: run.error_persistence,
      spreadProducts: skus.filter((sku) => bases[sku] === 'validation').length,
    },
    errorPaths: Math.max(run.error_paths?.paths ?? 0, run.error_paths?.ratio_paths ?? 0),
    refused: run.refused.map((item) => ({ sku: item.sku_id, reason: item.reason })),
    warnings: run.warnings || [],
  };
}

/**
 * The newest forecast run made from the same sales file, by the same forecaster,
 * after the run an input uses. Null when there is none, or when the run in use
 * is no longer among the runs (so nothing can be said).
 */
export function newerRun(runs: ForecastRunSummary[], runInUse: string | null | undefined): ForecastRunSummary | null {
  const current = runs.find((run) => run.forecast_run_id === runInUse);
  if (!current?.completed_at) return null;
  const later = runs.filter((run) => (
    run.forecast_run_id !== current.forecast_run_id
    && run.module === current.module
    && (run.input_filename || '') === (current.input_filename || '')
    && run.completed_at != null
    && run.completed_at > current.completed_at!
  ));
  // Timestamps are ISO text, so the latest sorts last.
  return later.sort((a, b) => (a.completed_at! < b.completed_at! ? 1 : -1))[0] ?? null;
}
