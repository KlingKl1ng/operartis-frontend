// The preview of the data: which rows it shows, what their cells say, the
// search, the layout of a horizontal file, and the download.
import { PREPARATION_METHODS } from './source';
import type { Cell, PreparationMethod, PreparationRecord, PreviewReview, ReviewItem } from './types';

/** How far the missing values are handled. The texts are English: t.dialog gives the reader's language. */
export interface HandlingStatus {
  readyToConfirm: boolean;
  tone: 'warning' | 'pending' | 'success';
  summary: string;
  items: string;
}
export const missingHandlingStatus = (
  review: (Pick<PreviewReview, 'missing_count' | 'unresolved' | 'policy' | 'conflict_count'> & { items: Array<Pick<ReviewItem, 'id' | 'missing' | 'unresolved' | 'error'>> }) | null | undefined,
  current: boolean,
  error: string | null | undefined,
): HandlingStatus => {
  if (review?.conflict_count) return { readyToConfirm: false, tone: 'warning', summary: 'Resolve calendar conflicts first', items: 'Calendar review required' };
  if (error) return { readyToConfirm: false, tone: 'warning', summary: 'Resolve the scan error first', items: 'Review paused' };
  if (!review || !current) return { readyToConfirm: false, tone: 'pending', summary: 'Updating handling status…', items: 'Updating…' };
  const affected = review.items.filter((item) => item.missing);
  const outstanding = affected.filter((item) => item.unresolved || item.error);
  const handled = review.missing_count - review.unresolved;
  const readyToConfirm = review.unresolved === 0 && outstanding.length === 0;
  const detail = review.unresolved ? `${review.unresolved} unresolved` : 'Resolve item errors';
  return {
    readyToConfirm, tone: readyToConfirm && review.policy.frequency_confirmed ? 'success' : 'warning',
    summary: readyToConfirm ? `All ${review.missing_count} gaps handled · ${review.policy.frequency_confirmed ? 'Review confirmed' : 'Confirm frequency & handling'}` : `${handled}/${review.missing_count} gaps handled · ${detail || 'Review required'}`,
    items: outstanding.length ? `${outstanding.length}/${affected.length} items need attention` : `All ${affected.length} items handled`,
  };
};

type FilterableRecord = Pick<PreparationRecord, 'unique_id' | 'prepared' | 'missing' | 'closed' | 'conflict'>;
/** The rows of one item ('' for all), only the unresolved ones, only open days. Prepared rows and rows of the file alike. */
export const filterPreparationRecords = <R extends FilterableRecord>(
  review: { records?: readonly R[] | null; items?: ReadonlyArray<Pick<ReviewItem, 'id' | 'error'>> | null; policy?: unknown } | null | undefined,
  itemFilter: string,
  onlyUnresolved: boolean,
  openOnly: boolean,
): R[] => {
  const pendingItems = new Set((review?.items || []).filter((item) => item.error).map((item) => item.id));
  return (review?.records || []).filter((row) => (
    (!itemFilter || row.unique_id === itemFilter) &&
    (!onlyUnresolved || row.conflict || row.prepared == null || (row.missing && pendingItems.has(row.unique_id))) &&
    (!openOnly || !row.closed || (onlyUnresolved && row.conflict))));
};

/** Item, period, original, prepared and handling; the words are English: t.dialog gives the reader's language. */
export type PreviewCells = [item: string, period: string, original: number | string, prepared: number | string, handling: string];
export const preparationPreviewCells = (row: PreparationRecord): PreviewCells => [
  row.unique_id, row.ds,
  row.original ?? ((row.original_kind ?? row.kind) === 'absent_period' || (row.original_kind === undefined && row.closed) ? 'Missing period' : 'Empty'),
  row.prepared ?? (row.conflict ? 'Conflict' : 'Unresolved'),
  row.conflict ? 'Calendar conflict · no change' : row.calendar_conflict_resolved || row.calendar_conflict_resolution ? (row.closed || row.calendar_conflict_resolution === 'closed' ? 'Closed · conflict resolved' : 'Open · conflict resolved') : row.closed ? (row.original == null ? 'No record · closed' : 'Closed') : row.set_aside ? 'Value set aside · usual level' : row.unusual ? 'Unusual · kept' : PREPARATION_METHODS[row.method as PreparationMethod] || (row.missing ? 'Unresolved' : 'Observed'),
];

// --- Search ---

/** Without accents and in lower case, so "da ghi nhan" finds "Đã ghi nhận". */
export const normalizePreviewSearch = (value: unknown): string => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
/** The words of a query; words in quotes stay together. */
export const previewSearchTerms = (query: string): string[] => Array.from(query.matchAll(/"([^"]*)"|(\S+)/g), (match) => normalizePreviewSearch(match[1] ?? match[2]).trim()).filter(Boolean);
export type PreviewSearchIndex<R> = Array<{ row: R; values: string[] }>;
export const indexPreviewRows = <R>(rows: readonly R[], cells: (row: R) => readonly unknown[]): PreviewSearchIndex<R> => rows.map((row) => ({ row, values: cells(row).map((cell) => normalizePreviewSearch(cell)) }));
/** The rows in which every term is found in some cell. */
export const searchPreviewRows = <R>(index: PreviewSearchIndex<R>, terms: readonly string[]): R[] => index.filter(({ values }) => terms.every((term) => values.some((value) => value.includes(term)))).map(({ row }) => row);

// --- Horizontal layout ---

export interface HorizontalPreviewItem<R> {
  id: string;
  /** Period → the row of that period; none where the item has no such period. */
  cells: Record<string, R>;
  /** The periods the search found. */
  matches: Set<string>;
}
export interface HorizontalPreview<R> {
  dates: string[];
  /** Items before the search. */
  total: number;
  searched: boolean;
  items: Array<HorizontalPreviewItem<R>>;
}
// A horizontal file is previewed as it is laid out: one row per item, one column per period.
// `records` are the rows of the preview; `matched` are those a search found (all of them without one).
// An item is shown when one of its periods matched, with all of its periods.
export const horizontalForecastPreview = <R extends { unique_id: string; ds: Cell }>(records: readonly R[], matched: readonly R[] = records, sortDates = false): HorizontalPreview<R> => {
  const hit = matched === records ? null : new Set(matched);
  const dates: string[] = [], seen = new Set<string>(), items = new Map<string, HorizontalPreviewItem<R>>();
  for (const record of records) {
    const date = String(record.ds);
    if (!seen.has(date)) { seen.add(date); dates.push(date); }
    let item = items.get(record.unique_id);
    if (!item) items.set(record.unique_id, item = { id: record.unique_id, cells: {}, matches: new Set() });
    item.cells[date] = record;
    if (!hit || hit.has(record)) item.matches.add(date);
  }
  if (sortDates && dates.every((date) => /^\d{4}-\d{2}-\d{2}/.test(date))) dates.sort();
  return { dates, total: items.size, searched: !!hit, items: [...items.values()].filter((item) => item.matches.size > 0) };
};

export interface HorizontalPreviewCell {
  text: number | string;
  tone: 'missing' | 'estimate' | 'unusual' | null;
  /** Only with prepared data. */
  original?: number | string;
  method?: string;
}
// What one cell of that preview shows. With prepared data: the prepared value, and how it came about.
export const horizontalPreviewCell = (row: PreparationRecord | { unique_id: string; ds: Cell; quantity?: Cell } | null | undefined, prepared: boolean): HorizontalPreviewCell => {
  if (!row) return { text: '', tone: null };
  if (!prepared) return { text: String((row as { quantity?: Cell }).quantity ?? ''), tone: null };
  const record = row as PreparationRecord;
  const cells = preparationPreviewCells(record);
  const tone = record.conflict || record.prepared == null ? 'missing' : record.missing || record.set_aside || (record.closed && record.original !== record.prepared) ? 'estimate' : record.unusual && !record.closed ? 'unusual' : null;
  return { text: cells[3], tone, original: cells[2], method: cells[4] };
};
// At most about 6,000 cells a page, so a file with very many periods stays quick to scroll.
export const horizontalPreviewPageSize = (periods: number): number => Math.max(5, Math.min(20, Math.floor(6000 / Math.max(1, periods))));

// --- Download ---

/** The prepared data as the text of a CSV file. The page writes a byte order mark (\uFEFF) before it. */
export const preparedPreviewCsv = (review: { records: readonly PreparationRecord[] }): string => {
  const data: unknown[][] = [['Item ID', 'Date', 'Quantity', 'Original Quantity', 'Imputed', 'Method', 'Missing type', 'Closed', 'Unusual', 'Set aside'], ...review.records.map((r) => [r.unique_id, r.ds, r.prepared, r.original, r.missing, r.method, r.kind, r.closed || false, r.unusual || '', r.set_aside || false])];
  const quote = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  // An item ID must not be read as a formula by a spreadsheet.
  return data.map((row) => row.map((value, index) => quote(index === 0 && /^[=+@-]/.test(String(value)) ? "'" + value : value)).join(',')).join('\r\n');
};
