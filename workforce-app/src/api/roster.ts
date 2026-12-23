import { ApiError, askAgain, createApi, sleep } from '../../../app-shared/api';
import type { LangCode } from '../../../app-shared/hooks';
import type { Assignment, CellAnswer, Checked, Imported, JobStatus, OpenedVersion, Result, RotationOutcome, RuleSet, SaveAnswer, SavedInput, SavedRoster, Scenario, TemplateInfo, Validation } from '../domain/types';

const api = createApi('/workforce');

// The example hospitals come with their ward, role and shift names in the page language.
export const listTemplates = (lang: LangCode) =>
  api.get<{ templates: TemplateInfo[] }>(`/workforce/templates?lang=${lang}`).then((answer) => answer.templates);
export const openTemplate = (id: string, lang: LangCode) => api.post<Imported>(`/workforce/templates/${encodeURIComponent(id)}/import?lang=${lang}`);
export const downloadTemplate = (template: TemplateInfo, lang: LangCode) =>
  api.getForDownload(`/workforce/templates/${encodeURIComponent(template.id)}/download?lang=${lang}`, template.filename);
export const listRuleSets = () => api.get<{ rule_sets: RuleSet[] }>('/workforce/rule-sets').then((answer) => answer.rule_sets);
export const validate = (scenario: Scenario) => api.post<Validation>('/workforce/scenarios/validate', scenario);

export function importFile(file: File): Promise<Imported> {
  const form = new FormData();
  form.append('file', file);
  return api.postForm<Imported>('/workforce/scenarios/import', form);
}

/** Starts a run and follows it; ``null`` when it was cancelled. */
export const solve = (scenario: Scenario, onProgress: (job: JobStatus) => void) =>
  follow(api.post<JobStatus>('/workforce/solve', scenario), onProgress);

/** A roster as the page has it, with the input it belongs to. */
export interface RosterBody { scenario: Scenario; assignments: Assignment[]; rotations?: RotationOutcome[] }

/** Repairs the published roster after an absence that ``scenario`` already holds. */
export const repair = (body: RosterBody & { from_date: string }, onProgress: (job: JobStatus) => void) =>
  follow(api.post<JobStatus>('/workforce/repair', body), onProgress);
export const checkRoster = (body: RosterBody) => api.post<Checked>('/workforce/roster/check', body);
export const explainCell = (body: RosterBody & { staff_id: string; date: string }) => api.post<CellAnswer>('/workforce/roster/cell', body);
// `lang` is the language of the Excel file.
export const exportRoster = (body: RosterBody & { metadata: Result['metadata']; repair?: Result['repair'] }, format: 'xlsx' | 'json', lang: LangCode) =>
  api.postForDownload(`/workforce/roster/export?format=${format}&lang=${lang}`, body, `operartis-roster.${format}`);

async function follow(started: Promise<JobStatus>, onProgress: (job: JobStatus) => void): Promise<{ jobId: string; result: Result | null }> {
  let job = await started;
  onProgress(job);
  for (;;) {
    const path = `/workforce/jobs/${job.job_id}`;
    if (job.status === 'completed') return { jobId: job.job_id, result: await askAgain(() => api.get<Result>(`${path}/result`)) };
    if (job.status === 'canceled' || job.status === 'cancelled') return { jobId: job.job_id, result: null };
    if (job.status === 'failed') throw new Error(job.error || 'failed');
    await sleep(1000);
    job = await askAgain(() => api.get<JobStatus>(path));
    onProgress(job);
  }
}

export const cancelJob = (jobId: string) => api.post<JobStatus>(`/workforce/jobs/${jobId}/cancel`);
export const exportResult = (jobId: string, format: 'xlsx' | 'json', lang: LangCode) =>
  api.getForDownload(`/workforce/jobs/${jobId}/export?format=${format}&lang=${lang}`, `operartis-roster.${format}`);

/** The module is switched off on this server (404) or not open for this account (403). */
export const isUnavailable = (problem: unknown) => problem instanceof ApiError && (problem.status === 404 || problem.status === 403);

// ---- The private library of saved inputs ----
const saved = (path = '') => `/workforce/saved-inputs${path}`;
export const listSaved = () => api.get<{ inputs: SavedInput[] }>(saved()).then((answer) => answer.inputs);
export const saveNew = (name: string, scenario: Scenario, sourceFilename: string | null) =>
  api.post<SaveAnswer>(saved(), { name, scenario, source_filename: sourceFilename });
export const saveVersion = (inputId: string, scenario: Scenario) => api.post<SaveAnswer>(saved(`/${inputId}/versions`), { scenario });
export const openVersion = (inputId: string, versionId: string) => api.get<OpenedVersion>(saved(`/${inputId}/versions/${versionId}`));
/** A roster to keep with a version: a finished run, a roster saved before, or the roster as changed by hand. */
export type RosterSource =
  | { job_id: string }
  | { roster_id: string }
  | { assignments: Assignment[]; rotations?: RotationOutcome[]; metadata: Result['metadata']; repair?: Result['repair'] };
export const saveRoster = (inputId: string, versionId: string, wardIds: string[] | null, source: RosterSource) =>
  api.post<{ roster: SavedRoster; created: boolean }>(saved(`/${inputId}/versions/${versionId}/rosters`), { ward_ids: wardIds, ...source });
export const renameSaved = (inputId: string, name: string) => api.patch<SavedInput>(saved(`/${inputId}`), { name });
export const deleteSaved = (inputId: string) => api.delete(saved(`/${inputId}`));
export const exportSaved = (inputId: string, versionId: string, rosterId: string, format: 'xlsx' | 'json', lang: LangCode) =>
  api.getForDownload(saved(`/${inputId}/versions/${versionId}/rosters/${rosterId}/export?format=${format}&lang=${lang}`), `operartis-roster.${format}`);
