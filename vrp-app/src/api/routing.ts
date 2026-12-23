// The routing backend (backend/vrp/router.py).
import { askAgain, createApi, sleep } from '../../../app-shared/api';
import type {
  AttachPlanResult, JobStatus, OpenedScenarioVersion, SavedScenario, SavedScenarioList, SaveScenarioResult, Scenario, ScenarioCheck, ScenarioTemplate, Solution, SolveAccepted,
} from '../domain/types';

const api = createApi('/vrp');
const id = encodeURIComponent;

export const importFile = (file: File) => { const form = new FormData(); form.append('file', file); return api.postForm<ScenarioCheck>('/vrp/scenarios/import', form); };
export const validateScenario = (scenario: Scenario) => api.post<ScenarioCheck>('/vrp/scenarios/validate', scenario);

export const listTemplates = async () => (await api.get<{ templates: ScenarioTemplate[] }>('/vrp/templates')).templates;
export const importTemplate = (templateId: string) => api.post<ScenarioCheck>(`/vrp/templates/${id(templateId)}/import`);
export const downloadTemplate = (template: ScenarioTemplate) => api.getForDownload(`/vrp/templates/${id(template.id)}/download`, template.filename);

export const submitSolve = (scenario: Scenario) => api.post<SolveAccepted>('/vrp/solve', scenario);
export const cancelJob = (jobId: string) => api.post<{ job_id: string; status: string }>(`/vrp/jobs/${id(jobId)}/cancel`);
export type ExportFormat = 'xlsx' | 'json' | 'geojson';
export const downloadPlan = (jobId: string, format: ExportFormat) => api.getForDownload(`/vrp/jobs/${id(jobId)}/export?format=${format}`, `operartis-vrp-result.${format}`);

/** Thrown when a run was cancelled, here or on the server. */
export class Cancelled extends Error {}

const POLL_MS = 1000;

/** Asks how a run stands until it is over, and fetches its plan. */
export async function waitForPlan(jobId: string, onProgress: (job: JobStatus) => void, signal: AbortSignal): Promise<Solution> {
  while (!signal.aborted) {
    const job = await askAgain(() => api.get<JobStatus>(`/vrp/jobs/${id(jobId)}`));
    if (signal.aborted) break;
    onProgress(job);
    if (job.status === 'completed') return askAgain(() => api.get<Solution>(`/vrp/jobs/${id(jobId)}/result`));
    if (job.status === 'failed') throw new Error(job.error || 'Optimization failed');
    if (job.status === 'cancelled') break;
    await sleep(POLL_MS);
  }
  throw new Cancelled();
}

const saved = '/vrp/saved-scenarios';
export const listSaved = () => api.get<SavedScenarioList>(saved);
export const saveNew = (name: string, scenario: Scenario, filename: string | null) => api.post<SaveScenarioResult>(saved, { name, scenario, source_filename: filename });
export const saveVersion = (scenarioId: string, scenario: Scenario) => api.post<SaveScenarioResult>(`${saved}/${id(scenarioId)}/versions`, { scenario });
export const openVersion = (scenarioId: string, versionId: string) => api.get<OpenedScenarioVersion>(`${saved}/${id(scenarioId)}/versions/${id(versionId)}`);
export const renameSaved = (scenarioId: string, name: string) => api.patch<SavedScenario>(`${saved}/${id(scenarioId)}`, { name });
export const deleteSaved = (scenarioId: string) => api.delete<{ deleted: boolean; id: string }>(`${saved}/${id(scenarioId)}`);
export const attachPlan = (scenarioId: string, versionId: string, jobId: string) => api.post<AttachPlanResult>(`${saved}/${id(scenarioId)}/versions/${id(versionId)}/plans`, { job_id: jobId });
