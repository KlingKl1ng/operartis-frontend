import type { Limits, Source } from './types';

/** What the server is asked to measure and sort. It gets the columns by name; every column has a name of its own. */
export const analysisRequest = (source: Source, limits: Limits) => ({
  headers: source.headers,
  rows: source.rows,
  sku_col: source.headers[source.mapping.sku!],
  cost_col: source.headers[source.mapping.cost!],
  data_cols: source.mapping.data.map((index) => source.headers[index]),
  abc_thresholds: { a: limits.a, b: limits.b },
  xyz_thresholds: { x: limits.x, y: limits.y },
  input_filename: source.fileName,
  dataset_version_id: source.versionId || null,
  record_job: true,
});
