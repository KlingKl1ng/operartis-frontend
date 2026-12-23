// The loading backend (backend/container/router.py and library.py).
import { askAgain, createApi, sleep } from '../../../app-shared/api';
import type { LangCode } from '../../../app-shared/hooks';
import type { BoxPlace, Container, Item, LayoutCheck, LoadPlan, OpenedVersion, Result, SaveAnswer, SavedList, SavedPlan, SavedResult } from '../domain/types';

const api = createApi('/container');
const id = encodeURIComponent;

export const listContainers = async () => (await api.get<{ containers: Container[] }>('/container/containers')).containers;
export const openTemplate = (lang: LangCode) => api.get<LoadPlan>(`/container/template?lang=${lang}`);
export const downloadTemplate = (lang: LangCode) => api.getForDownload(`/container/template/download?lang=${lang}`, 'OPERARTIS_CONTAINER_TEMPLATE.xlsx');

// ---------- A file ----------

export interface RowProblem { sheet: string; row: number | null; field: string; code: 'column_missing' | 'value_invalid' }
/** A file the server could not use, with the cells to correct. */
export class ImportError extends Error {
  constructor(public code: string, message: string, public rows: RowProblem[]) { super(message); }
}
export interface ImportedFile { items: Item[]; container: Container | null }

export async function importFile(file: File): Promise<ImportedFile> {
  const form = new FormData();
  form.append('file', file);
  if (!window.OperartisApi?.apiFetch) return api.postForm('/container/import', form);
  // The shared client turns an error into one sentence; here its list of cells is needed too.
  const local = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  const response = await window.OperartisApi.apiFetch(`${local ? '/api' : ''}/container/import`, { method: 'POST', body: form });
  const body = await response.json().catch(() => null);
  if (response.ok) return body;
  const detail = body?.detail;
  if (detail?.code) throw new ImportError(detail.code, detail.message, detail.rows || []);
  throw new Error(typeof detail === 'string' ? detail : `${response.status} ${response.statusText}`);
}

// ---------- A run ----------

export interface Job { job_id: string; status: string; progress: number; error: string | null; result: Result | null }
export const submitSolve = (plan: LoadPlan) => api.post<{ job_id: string }>('/container/solve', plan);
export const cancelJob = (jobId: string) => api.post(`/container/jobs/${id(jobId)}/cancel`);

/** Thrown when a run was cancelled, here or on the server. */
export class Cancelled extends Error {}
const POLL_MS = 1000;

/** Asks how a run stands until it is over. */
export async function waitForResult(jobId: string, onProgress: (job: Job) => void, signal: AbortSignal): Promise<Result> {
  while (!signal.aborted) {
    await sleep(POLL_MS);
    if (signal.aborted) break;
    const job = await askAgain(() => api.get<Job>(`/container/jobs/${id(jobId)}`));
    if (signal.aborted || job.status === 'cancelled') break;
    if (job.status === 'completed' && job.result) return job.result;
    if (job.status === 'failed') throw new Error(job.error || 'Optimization failed');
    onProgress(job);
  }
  throw new Cancelled();
}

const EXPORT_NAME = 'operartis-load-plan.xlsx';
export const exportResult = (jobId: string, lang: LangCode) => api.getForDownload(`/container/jobs/${id(jobId)}/export?lang=${lang}`, EXPORT_NAME);

// ---------- Boxes moved by hand: checked on every change, kept as a run of its own ----------

const layout = (plan: LoadPlan, loads: BoxPlace[][]) => ({ plan, containers: loads.map((placements) => ({ placements: placements.map(({ item_id, x, y, z, l, w, h }) => ({ item_id, x, y, z, l, w, h })) })) });
export const checkLayout = (plan: LoadPlan, loads: BoxPlace[][]) => api.post<LayoutCheck>('/container/layout/check', layout(plan, loads));
export const keepLayout = (plan: LoadPlan, loads: BoxPlace[][]) => api.post<{ job_id: string; result: Result }>('/container/layout', layout(plan, loads));

// ---------- The private library of saved plans ----------

const saved = '/container/saved-plans';
const version = (planId: string, versionId: string) => `${saved}/${id(planId)}/versions/${id(versionId)}`;
export const listSaved = () => api.get<SavedList>(saved);
export const saveNew = (name: string, plan: LoadPlan, filename: string | null) => api.post<SaveAnswer>(saved, { name, plan, source_filename: filename });
export const saveVersion = (planId: string, plan: LoadPlan) => api.post<SaveAnswer>(`${saved}/${id(planId)}/versions`, { plan });
export const openVersion = (planId: string, versionId: string) => api.get<OpenedVersion>(version(planId, versionId));
export const attachResult = (planId: string, versionId: string, jobId: string) => api.post<{ result: SavedResult; created: boolean }>(`${version(planId, versionId)}/results`, { job_id: jobId });
export const renameSaved = (planId: string, name: string) => api.patch<SavedPlan>(`${saved}/${id(planId)}`, { name });
export const deleteSaved = (planId: string) => api.delete(`${saved}/${id(planId)}`);
export const exportSaved = (planId: string, versionId: string, resultId: string, lang: LangCode) => api.getForDownload(`${version(planId, versionId)}/results/${id(resultId)}/export?lang=${lang}`, EXPORT_NAME);
