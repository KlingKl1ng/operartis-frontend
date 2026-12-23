// Runs on the server: their status, how often to ask for it, how their results
// come together in the table, and the report built from them.
import type { ExecutionBackend, JobFailureReason, JobStatus } from './types';

export const TERMINAL_JOB_STATUSES: ReadonlySet<string> = new Set<JobStatus>(['completed', 'failed', 'canceled']);

/** The status in the page's words. A status it does not know is passed through. */
export const normalizeJobStatus = (status: unknown): JobStatus => {
  const normalized = String(status || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized === 'cancelled') return 'canceled';
  if (normalized === 'cancelling' || normalized === 'canceling') return 'cancel_requested';
  if (normalized === 'running' || normalized === 'in_progress') return 'processing';
  if (normalized === 'pending') return 'queued';
  return (normalized || 'queued') as JobStatus;
};

export const normalizeExecutionBackend = (backend: unknown): ExecutionBackend | null => {
  const normalized = String(backend || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized.indexOf('cloud') !== -1 || normalized === 'remote') return 'cloud';
  if (normalized.indexOf('local') !== -1 || normalized.indexOf('cx32') !== -1 || normalized.indexOf('hetzner') !== -1) return 'local';
  return null;
};

// "A: ValueError: reason; B: ValueError: reason" from a failed job, as each reason once with its IDs.
export const forecastJobFailureReasons = (error: unknown): JobFailureReason[] => {
  const reasons = new Map<string, string[]>();
  for (const part of String(error || '').split('; ')) {
    const match = part.match(/^(.*?): [A-Za-z_.]*(?:Error|Exception): (.*)$/);
    const message = (match ? match[2] : part).trim();
    if (!message) continue;
    if (!reasons.has(message)) reasons.set(message, []);
    if (match) reasons.get(message)!.push(match[1]);
  }
  return [...reasons].map(([message, ids]) => ({ message, ids }));
};

// The name the server gives a download: the full form (any letters) before the plain one.
export const downloadFilename = (disposition: string | null | undefined, fallback: string): string => {
  const full = /filename\*\s*=\s*UTF-8''([^;\n]+)/i.exec(disposition || '');
  if (full) { try { return decodeURIComponent(full[1].trim()); } catch { /* Not valid: the plain name. */ } }
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;\n]*))/i.exec(disposition || '');
  return (plain && (plain[1] ?? plain[2] ?? '').trim()) || fallback;
};

type WithSku = { sku: string | number };

// The runs whose results the table shows, oldest first. The report is built from these,
// so it holds the same figures as the table and old runs do not pile up.
export const exportJobIdsFor = (
  finishedJobIds: string[] | null | undefined,
  resultJobs: Record<string, string> | null | undefined,
  results: WithSku[] | null | undefined,
): string[] => {
  const shown = new Set((results || []).map((result) => (resultJobs || {})[String(result.sku)]).filter(Boolean));
  return (finishedJobIds || []).filter((id) => shown.has(id));
};
export const MAX_EXPORT_JOBS = 100;

// Select all works on the rows on screen: all of them selected, it clears them; otherwise it
// adds the missing ones. Selected rows a search hides stay selected.
export const toggleShownSelection = (selected: string[], shown: string[]): string[] => {
  const chosen = new Set(selected), rows = new Set(shown);
  if (!rows.size) return selected;
  return [...rows].every((sku) => chosen.has(sku))
    ? selected.filter((sku) => !rows.has(sku))
    : [...selected, ...[...rows].filter((sku) => !chosen.has(sku))];
};

// Site storage can be blocked (private windows, company policy): the page then runs without remembering.
export const readStored = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
export const writeStored = (key: string, value: string): void => { try { localStorage.setItem(key, value); } catch { /* Not remembered. */ } };

export const readResponseError = async (response: Pick<Response, 'json'>, fallback: string): Promise<string> => {
  try {
    const data = await response.json();
    const detail = data && (data.detail || data.message || data.error);
    if (typeof detail === 'string' && detail.trim()) return detail;
  } catch { /* No JSON in the answer. */ }
  return fallback;
};

// Status responses repeat completed results as newly parsed JSON objects.
// Preserve unchanged IDs so their chart/playback state survives polling.
export const equalForecastResult = (previous: unknown, incoming: unknown): boolean => {
  if (previous === incoming) return true;
  if (previous == null || incoming == null || typeof previous !== 'object' || typeof incoming !== 'object') return false;
  if (Array.isArray(previous) !== Array.isArray(incoming)) return false;
  const before = previous as Record<string, unknown>, after = incoming as Record<string, unknown>;
  const keys = Object.keys(before);
  return keys.length === Object.keys(after).length && keys.every((key) => (
    Object.prototype.hasOwnProperty.call(after, key) && equalForecastResult(before[key], after[key])));
};

/** The results with the incoming ones put in; the same array when nothing changed. */
export function mergeForecastResults<T extends WithSku>(previous: T[], incoming: T[]): T[];
export function mergeForecastResults<T extends WithSku>(previous: T[] | null, incoming: T[]): T[] | null;
export function mergeForecastResults<T extends WithSku>(previous: T[] | null, incoming: T[]): T[] | null {
  if (!incoming.length) return previous;
  const results = new Map((previous || []).map((result) => [String(result.sku), result]));
  let changed = false;
  for (const result of incoming) {
    const key = String(result.sku);
    if (!equalForecastResult(results.get(key), result)) {
      results.set(key, result);
      changed = true;
    }
  }
  return changed ? Array.from(results.values()) : previous;
}

/** Milliseconds until the next status request: longer while nothing changes, and after an error. */
export const getAdaptivePollDelay = ({ cloud, unchangedPolls, hadError }: { cloud: boolean; unchangedPolls: number; hadError: boolean }): number => {
  const baseDelay = cloud ? 2000 : 1000;
  const maxDelay = cloud ? 15000 : 5000;
  const exponent = Math.min(Math.max(unchangedPolls, 0), cloud ? 6 : 4);
  const errorMultiplier = hadError ? 2 : 1;
  return Math.min(maxDelay, Math.round(baseDelay * Math.pow(1.5, exponent) * errorMultiplier));
};
