import { askAgain, createApi, sleep } from '../../app-shared/api';
import type { LangCode } from '../../app-shared/hooks';
import type { BoxPlace, Container, Item, LayoutCheck, LoadPlan, OpenedVersion, Result, SaveAnswer, SavedPlan, SavedResult } from './types';

const api = createApi('/container');

export interface RowProblem { sheet: string; row: number | null; field: string; code: 'column_missing' | 'value_invalid' }

/** A file the server could not use, with the cells to correct. */
export class ImportError extends Error {
  constructor(public code: string, message: string, public rows: RowProblem[]) { super(message); }
}

export const listContainers = () => api.get<{ containers: Container[] }>('/container/containers').then((answer) => answer.containers);
export const openTemplate = (lang: LangCode) => api.get<LoadPlan>(`/container/template?lang=${lang}`);
export const downloadTemplate = (lang: LangCode) => api.getForDownload(`/container/template/download?lang=${lang}`, 'OPERARTIS_CONTAINER_TEMPLATE.xlsx');

export async function importFile(file: File): Promise<{ items: Item[]; container: Container | null }> {
  const form = new FormData();
  form.append('file', file);
  // The shared client turns an error into one sentence; here its list of cells is needed too.
  const local = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  if (window.OperartisApi?.apiFetch) {
    const response = await window.OperartisApi.apiFetch(`${local ? '/api' : ''}/container/import`, { method: 'POST', body: form });
    const body = await response.json().catch(() => null);
    if (response.ok) return body;
    const detail = body?.detail;
    if (detail?.code) throw new ImportError(detail.code, detail.message, detail.rows || []);
    throw new Error(typeof detail === 'string' ? detail : `${response.status} ${response.statusText}`);
  }
  return api.postForm('/container/import', form);
}

interface Job { job_id: string; status: string; progress: number; error: string | null; result: Result | null }

export async function solve(plan: LoadPlan, onProgress: (job: Job) => void): Promise<{ jobId: string; result: Result | null }> {
  const { job_id } = await api.post<{ job_id: string }>('/container/solve', plan);
  onProgress({ job_id, status: 'queued', progress: 0, error: null, result: null });
  for (;;) {
    await sleep(1000);
    const job = await askAgain(() => api.get<Job>(`/container/jobs/${job_id}`));
    if (job.status === 'completed') return { jobId: job_id, result: job.result };
    if (job.status === 'cancelled') return { jobId: job_id, result: null };
    if (job.status === 'failed') throw new Error(job.error || 'failed');
    onProgress(job);
  }
}

// Boxes moved by hand: checked on every change, kept as a run of its own.
const layout = (plan: LoadPlan, loads: BoxPlace[][]) => ({ plan, containers: loads.map((placements) => ({ placements: placements.map(({ item_id, x, y, z, l, w, h }) => ({ item_id, x, y, z, l, w, h })) })) });
export const checkLayout = (plan: LoadPlan, loads: BoxPlace[][]) => api.post<LayoutCheck>('/container/layout/check', layout(plan, loads));
export const keepLayout = (plan: LoadPlan, loads: BoxPlace[][]) => api.post<{ job_id: string; result: Result }>('/container/layout', layout(plan, loads));

export const cancelJob =(jobId: string) => api.post(`/container/jobs/${jobId}/cancel`);
export const exportResult = (jobId: string, lang: LangCode) => api.getForDownload(`/container/jobs/${jobId}/export?lang=${lang}`, 'operartis-load-plan.xlsx');

// The private library of saved plans.
const saved = (path = '') => `/container/saved-plans${path}`;
export const listSaved = () => api.get<{ plans: SavedPlan[] }>(saved()).then((answer) => answer.plans);
export const saveNew = (name: string, plan: LoadPlan, sourceFilename: string | null) => api.post<SaveAnswer>(saved(), { name, plan, source_filename: sourceFilename });
export const saveVersion = (planId: string, plan: LoadPlan) => api.post<SaveAnswer>(saved(`/${planId}/versions`), { plan });
export const openVersion = (planId: string, versionId: string) => api.get<OpenedVersion>(saved(`/${planId}/versions/${versionId}`));
export const attachResult = (planId: string, versionId: string, jobId: string) => api.post<{ result: SavedResult; created: boolean }>(saved(`/${planId}/versions/${versionId}/results`), { job_id: jobId });
export const renameSaved = (planId: string, name: string) => api.patch<SavedPlan>(saved(`/${planId}`), { name });
export const deleteSaved = (planId: string) => api.delete(saved(`/${planId}`));
export const exportSaved = (planId: string, versionId: string, resultId: string, lang: LangCode) =>
  api.getForDownload(saved(`/${planId}/versions/${versionId}/results/${resultId}/export?lang=${lang}`), 'operartis-load-plan.xlsx');
