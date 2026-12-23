import { ApiError, askAgain, createApi, sleep } from '../../../app-shared/api';
import type { LangCode } from '../../../app-shared/hooks';
import { withDemand } from '../domain/plan';
import type {
  Checked, Imported, JobStatus, MoveOptions, OpenedVersion, Result, RosterList, RosterPreview, Row, SaveAnswer, SavedInput, SavedPlan, Scenario, TemplateInfo, TheatreDemand,
  TimeDemand, Validation,
} from '../domain/types';

const api = createApi('/surgery');

/** Answers only where the module is switched on for this server and account. */
export const health = () => api.get<{ status: string }>('/surgery/health');
// The example hospital comes with its room, surgeon and specialty names in the page language.
export const listTemplates = (lang: LangCode) =>
  api.get<{ templates: TemplateInfo[] }>(`/surgery/templates?lang=${lang}`).then((answer) => answer.templates);
export const openTemplate = (id: string, lang: LangCode) => api.post<Imported>(`/surgery/templates/${encodeURIComponent(id)}/import?lang=${lang}`);
export const downloadTemplate = (template: TemplateInfo, lang: LangCode) =>
  api.getForDownload(`/surgery/templates/${encodeURIComponent(template.id)}/download?lang=${lang}`, template.filename);
export const validate = (scenario: Scenario) => api.post<Validation>('/surgery/scenarios/validate', scenario);

export function importFile(file: File): Promise<Imported> {
  const form = new FormData();
  form.append('file', file);
  return api.postForm<Imported>('/surgery/scenarios/import', form);
}

/** The rule check and the figures of a plan as it stands, and what it changes against the dates already given. */
export const checkPlan = (scenario: Scenario, assignments: Row[]) => api.post<Checked>('/surgery/plan/check', { scenario, assignments });
/** Where one case could go: per session the rules that close it for the case, and the change of the plan's points. */
export const moveOptions = (scenario: Scenario, assignments: Row[], caseId: string) =>
  api.post<MoveOptions>('/surgery/plan/options', { scenario, assignments, case_id: caseId });
/** The input with the plan's dates as the dates already given. */
export const publishPlan = (scenario: Scenario, assignments: Row[]) => api.post<Imported>('/surgery/plan/publish', { scenario, assignments });
export const exportPlan = (scenario: Scenario, assignments: Row[], lang: LangCode) =>
  api.postForDownload(`/surgery/plan/export?lang=${lang}`, { scenario, assignments }, 'OPERARTIS_SURGERY_PLAN.xlsx');
/** The input in the template's layout, with the dates already given and the locks: the file to start from next time. */
export const exportInput = (scenario: Scenario, lang: LangCode) =>
  api.postForDownload(`/surgery/scenarios/export?lang=${lang}`, scenario, 'OPERARTIS_SURGERY_INPUT.xlsx');

// ---- The link to Workforce Scheduling ----

/** The rosters saved in the user's Workforce library, the newest of each version first. */
export const listRosters = () => api.get<RosterList>('/surgery/rosters');
type Team = Array<{ skill_id: string; per_room: number }>;
/** What a saved roster says about the input. Without a ward or a team the server proposes them. */
export const previewRoster = (scenario: Scenario, rosterId: string, wardId: string | null, team: Team | null) =>
  api.post<RosterPreview>('/surgery/roster/preview', { scenario, roster_id: rosterId, ward_id: wardId, team });
/** The input with the roster's surgeon days and team limits in place of its own. */
export const applyRoster = (scenario: Scenario, rosterId: string, wardId: string | null, team: Team | null) =>
  api.post<Imported>('/surgery/roster/apply', { scenario, roster_id: rosterId, ward_id: wardId, team });
/** The theatre staff the plan needs per day and time, as staffing times for the Workforce input. */
export const theatreDemand = (scenario: Scenario, assignments: Row[]) => api.post<TheatreDemand>('/surgery/roster/demand', { scenario, assignments });

// Writing into the Workforce library goes through Workforce's own API, which checks the input like any other it saves.
const workforce = createApi('/workforce');
interface WorkforceInput { [key: string]: unknown; start_date: string; days: number; time_demand?: Array<TimeDemand & { [key: string]: unknown }> }
interface WorkforceVersion { id: string; version_number: number }
/**
 * Saves the theatre staff a plan needs as a new version of the Workforce input the roster came from.
 * Starts from the newest version; ``created`` is false when that version already holds exactly these lines.
 */
export async function saveDemand(demand: TheatreDemand): Promise<{ version_number: number; created: boolean; lines: number }> {
  const saved = `/workforce/saved-inputs/${encodeURIComponent(demand.input_id)}`;
  const input = await workforce.get<{ latest_version: WorkforceVersion | null }>(saved);
  const versionId = input.latest_version?.id ?? demand.version_id;
  const opened = await workforce.get<{ scenario: WorkforceInput }>(`${saved}/versions/${encodeURIComponent(versionId)}`);
  const merged = withDemand(opened.scenario, demand);
  // The Workforce input covers no day of the plan: nothing to save.
  if (!merged.lines) return { version_number: input.latest_version?.version_number ?? 0, created: false, lines: 0 };
  const answer = await workforce.post<{ version: WorkforceVersion; created: boolean }>(`${saved}/versions`, { scenario: merged.scenario });
  return { version_number: answer.version.version_number, created: answer.created, lines: merged.lines };
}

// ---- The private library of saved inputs ----
const saved = (path = '') => `/surgery/saved-inputs${path}`;
export const listSaved = () => api.get<{ inputs: SavedInput[] }>(saved()).then((answer) => answer.inputs);
export const saveNew = (name: string, scenario: Scenario, sourceFilename: string | null) =>
  api.post<SaveAnswer>(saved(), { name, scenario, source_filename: sourceFilename });
export const saveVersion = (inputId: string, scenario: Scenario) => api.post<SaveAnswer>(saved(`/${inputId}/versions`), { scenario });
export const openVersion = (inputId: string, versionId: string) => api.get<OpenedVersion>(saved(`/${inputId}/versions/${versionId}`));
/** Keeps the plan on the page with a saved version. The server checks it against that version first. */
export const savePlan = (inputId: string, versionId: string, assignments: Row[]) =>
  api.post<{ plan: SavedPlan; created: boolean }>(saved(`/${inputId}/versions/${versionId}/plans`), { assignments });
export const renameSaved = (inputId: string, name: string) => api.patch<SavedInput>(saved(`/${inputId}`), { name });
export const deleteSaved = (inputId: string) => api.delete(saved(`/${inputId}`));

/** Starts a run and follows it; ``null`` when it was cancelled. */
export async function solve(scenario: Scenario, onProgress: (job: JobStatus) => void): Promise<Result | null> {
  let job = await api.post<JobStatus>('/surgery/solve', scenario);
  onProgress(job);
  for (;;) {
    const path = `/surgery/jobs/${job.job_id}`;
    if (job.status === 'completed') return askAgain(() => api.get<Result>(`${path}/result`));
    if (job.status === 'canceled' || job.status === 'cancelled') return null;
    if (job.status === 'failed') throw new Error(job.error || 'failed');
    await sleep(1000);
    job = await askAgain(() => api.get<JobStatus>(path));
    onProgress(job);
  }
}

export const cancelJob = (jobId: string) => api.post<JobStatus>(`/surgery/jobs/${jobId}/cancel`);

/** The module is switched off on this server (404) or not open for this account (403). */
export const isUnavailable = (problem: unknown) => problem instanceof ApiError && (problem.status === 404 || problem.status === 403);
