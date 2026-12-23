// The state behind the page: the scenario, the server's check of it, the run and its plan, the saved scenario, and
// which route and customer are picked on the map, in the list and in the day.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api/routing';
import { issuesOf } from '../domain/issues';
import type { SavedState } from '../domain/library';
import { buildPlan } from '../domain/plan';
import { finishDraft, type DepotChoice, type Draft } from '../domain/tables';
import type { SaveScenarioResult, Scenario, ScenarioCheck, ScenarioTemplate, Solution } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** 'tell' stands on the page until it is closed; 'alert' is a window that has to be answered. */
export interface Notice { kind: 'tell' | 'alert'; title: string; text?: string; wrong?: boolean }

/** What the server is doing for the plan, in the order it does it. */
export type Stage = 'checking' | 'submitting' | 'queued' | 'matrix' | 'constructing' | 'improving' | 'packing' | 'verifying' | 'cancelling' | 'working';
const STAGES = ['queued', 'matrix', 'constructing', 'improving', 'packing', 'verifying', 'cancelling'];
export interface Work { stage: Stage; percent: number }

/** The picked route and customer. `move` counts the times a list asked the map to go to the customer. */
export interface Picked { route: string | null; customer: string | null; move: number }

const EVERY_DEPOT: DepotChoice = { open: null, allowed: null };
const CONNECTION = /Failed to fetch|NetworkError|Load failed/i;

export function useRouting(t: Translator) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const tell = useCallback((title: string, text?: string) => setNotice({ kind: 'tell', title, text }), []);
  const explain = useCallback((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return CONNECTION.test(message) ? t('notice.connection') : t.message(message);
  }, [t]);
  const failed = useCallback((title: TextKey, error: unknown) => setNotice({ kind: 'alert', title: t(title), text: explain(error) }), [explain, t]);

  /** A question the page asks before it goes on; the answer comes back as a promise. */
  const [question, setQuestion] = useState<{ answer: (yes: boolean) => void } | null>(null);
  const discardChanges = () => new Promise<boolean>((resolve) => setQuestion({ answer: (yes) => { setQuestion(null); resolve(yes); } }));

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [check, setCheck] = useState<ScenarioCheck | null>(null);
  const [choice, setChoice] = useState<DepotChoice>(EVERY_DEPOT);
  const [filename, setFilename] = useState<string | null>(null);
  /** Counts the scenarios shown: a new one starts with the whole map. */
  const [shown, setShown] = useState(0);
  /** The data were changed here since they came in. */
  const [touched, setTouched] = useState(false);

  const [saved, setSaved] = useState<SavedState | null>(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);

  const [solution, setSolution] = useState<Solution | null>(null);
  const [planJob, setPlanJob] = useState<string | null>(null);
  const [solvedAt, setSolvedAt] = useState<string | null>(null);
  /** The data the last plan was made from. */
  const [solvedFrom, setSolvedFrom] = useState<string | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [exporting, setExporting] = useState<api.ExportFormat | null>(null);
  const run_ = useRef<{ stop: AbortController; job: string | null } | null>(null);
  const busy = work !== null;

  const [picked, setPicked] = useState<Picked>({ route: null, customer: null, move: 0 });

  const json = useMemo(() => (scenario ? JSON.stringify(scenario) : null), [scenario]);
  const plan = useMemo(() => (scenario ? buildPlan(scenario, solution) : null), [scenario, solution]);
  const issues = useMemo(() => issuesOf(check, solution), [check, solution]);
  const dirty = saved !== null && saved.snapshot !== json;
  const outdated = !solution && solvedFrom !== null && solvedFrom !== json;
  const planned = useMemo(() => scenario?.customers.filter((customer) => customer.enabled !== false) ?? [], [scenario]);
  const vehicles = useMemo(() => scenario?.vehicles.filter((vehicle) => vehicle.enabled) ?? [], [scenario]);
  const depots = useMemo(() => scenario?.depots.filter((depot) => !choice.open || choice.open.includes(depot.id)) ?? [], [scenario, choice]);

  // A run belongs to the page: when the page goes, nothing asks for it any more.
  useEffect(() => () => run_.current?.stop.abort(), []);

  // ---------- A new scenario on the page ----------

  const clearPlan = () => {
    setSolution(null);
    setPlanJob(null);
    setSolvedAt(null);
    setCancelled(false);
    setPicked((current) => ({ ...current, route: null, customer: null }));
  };

  /** Show the scenario of a check, also when it has errors: the page then says what to correct. */
  const show = (report: ScenarioCheck, name: string) => {
    clearPlan();
    setNotice(null);
    setScenario(report.normalized_scenario);
    setCheck(report);
    setChoice(EVERY_DEPOT);
    setFilename(name);
    setSaved(null);
    setSolvedFrom(null);
    setTouched(false);
    setShown((current) => current + 1);
  };

  /** Something new replaces what is on the page: ask first if that loses changes or a plan that are not saved. */
  const mayReplace = async () => !scenario || !(touched || solution) || (saved !== null && !dirty) || discardChanges();

  /** Take a file or a template. Throws when it cannot be read; says whether the page shows it. */
  const take = async (load: () => Promise<ScenarioCheck>, name: string): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try { show(await load(), name); return true; } finally { setOpening(false); }
  };
  const useFile = (file: File) => take(() => api.importFile(file), file.name);
  const useTemplate = (template: ScenarioTemplate) => take(() => api.importTemplate(template.id), template.filename);

  /** Open a version of a saved scenario, with the plan kept with it. */
  const openSaved = async (scenarioId: string, versionId: string): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try {
      const opened = await api.openVersion(scenarioId, versionId);
      show(opened.report, opened.scenario.source_filename || opened.scenario.name);
      const snapshot = JSON.stringify(opened.report.normalized_scenario);
      setSaved({ id: opened.scenario.id, name: opened.scenario.name, versionId: opened.version.id, versionNumber: opened.version.version_number, snapshot });
      if (opened.plan && opened.report.valid) {
        setSolution(opened.plan.solution);
        setPlanJob(opened.plan.job_id);
        setSolvedAt(opened.plan.created_at);
        setSolvedFrom(snapshot);
      }
      return true;
    } finally { setOpening(false); }
  };

  const startOver = () => {
    const current = run_.current;
    if (current?.job) void api.cancelJob(current.job).catch(() => undefined);
    current?.stop.abort();
    run_.current = null;
    setWork(null);
    clearPlan();
    setNotice(null);
    setScenario(null);
    setCheck(null);
    setChoice(EVERY_DEPOT);
    setFilename(null);
    setSaved(null);
    setSolvedFrom(null);
    setTouched(false);
    setShown((count) => count + 1);
  };

  // ---------- Saving ----------

  const attach = async (to: SavedState, jobId: string) => {
    try { await api.attachPlan(to.id, to.versionId, jobId); return true; } catch (error) {
      setNotice({ kind: 'tell', wrong: true, title: t('notice.plan_not_kept', { number: t.number(to.versionNumber) }), text: explain(error) });
      return false;
    }
  };

  /** Save the scenario: under a name as a new one, without a name as the next version. Says whether it worked. */
  const save = async (name: string | null): Promise<boolean> => {
    if (!scenario || saving || busy || (name === null && !saved)) return false;
    const data = scenario;
    const snapshot = JSON.stringify(data);
    setSaving(true);
    try {
      const result: SaveScenarioResult = name === null ? await api.saveVersion(saved!.id, data) : await api.saveNew(name, data, filename);
      const now: SavedState = { id: result.scenario.id, name: result.scenario.name, versionId: result.version.id, versionNumber: result.version.version_number, snapshot };
      setSaved(now);
      // A plan belongs to a version only if it was made from exactly that version's data.
      const kept = !solution?.verification.passed || !planJob || solvedFrom !== snapshot || await attach(now, planJob);
      if (kept) tell(t(result.created ? 'notice.saved_as' : 'notice.nothing_new', { name: now.name, number: t.number(now.versionNumber) }), solution?.verification.passed && planJob && solvedFrom === snapshot ? t('notice.with_plan') : undefined);
      return true;
    } catch (error) {
      failed('notice.save_error', error);
      return false;
    } finally { setSaving(false); }
  };

  const renamed = (id: string, name: string) => setSaved((current) => (current?.id === id ? { ...current, name } : current));
  /** Deleting the saved scenario keeps its data on the page, but they are no longer saved. */
  /** The data stay on the page, but "saved as version 2" is no longer true. */
  const deleted = (id: string) => { if (saved?.id === id) { setSaved(null); setNotice(null); } };

  // ---------- The run ----------

  const run = async () => {
    if (busy || !scenario) return;
    const mine = { stop: new AbortController(), job: null as string | null };
    run_.current = mine;
    setNotice(null);
    clearPlan();
    setWork({ stage: 'checking', percent: 5 });
    try {
      const report = await api.validateScenario(scenario);
      if (mine.stop.signal.aborted) return;
      setScenario(report.normalized_scenario);
      setCheck(report);
      // The page lists what has to be corrected.
      if (!report.valid) return;
      setWork({ stage: 'submitting', percent: 10 });
      const accepted = await api.submitSolve(report.normalized_scenario);
      if (mine.stop.signal.aborted) { void api.cancelJob(accepted.job_id).catch(() => undefined); return; }
      mine.job = accepted.job_id;
      const result = await api.waitForPlan(accepted.job_id, (job) => setWork((current) => (current?.stage === 'cancelling' ? current : { stage: STAGES.includes(job.status) ? job.status as Stage : 'working', percent: job.progress })), mine.stop.signal);
      if (mine.stop.signal.aborted) return;
      const from = JSON.stringify(report.normalized_scenario);
      setSolution(result);
      setPlanJob(accepted.job_id);
      setSolvedAt(new Date().toISOString());
      setSolvedFrom(from);
      if (result.verification.passed && saved && saved.snapshot === from) void attach(saved, accepted.job_id);
      window.OperartisApi?.broadcastDashboardDataChanged('vrp');
    } catch (error) {
      if (error instanceof api.Cancelled) { if (run_.current === mine) setCancelled(true); }
      else if (!mine.stop.signal.aborted) failed('notice.run_error', error);
    } finally {
      if (run_.current === mine) { run_.current = null; setWork(null); }
    }
  };

  const cancelRun = async () => {
    const current = run_.current;
    if (!current) return;
    setWork((now) => ({ stage: 'cancelling', percent: now?.percent ?? 0 }));
    if (current.job) await api.cancelJob(current.job).catch(() => undefined);
    current.stop.abort();
    if (run_.current === current) { run_.current = null; setWork(null); }
    setCancelled(true);
  };

  const exportPlan = async (format: api.ExportFormat): Promise<boolean> => {
    if (!planJob || exporting) return false;
    setExporting(format);
    try { await api.downloadPlan(planJob, format); return true; } catch (error) { failed('notice.export_error', error); return false; } finally { setExporting(null); }
  };

  // ---------- The tables ----------

  /**
   * Take over changed tables. The server checks them first; what it finds comes back and nothing on the page changes.
   * An empty list means the page shows the new data.
   */
  const applyTables = async (draft: Draft): Promise<ScenarioCheck['errors']> => {
    if (!scenario || busy) return [];
    const next = finishDraft(draft);
    const chosen: DepotChoice = { open: draft.open, allowed: draft.allowed };
    if (JSON.stringify(next) === json) { setChoice(chosen); return []; }
    const report = await api.validateScenario(next);
    if (!report.valid) return report.errors;
    clearPlan();
    setNotice(null);
    setChoice(chosen);
    setScenario(report.normalized_scenario);
    setCheck(report);
    setTouched(true);
    return [];
  };

  // ---------- What is picked ----------

  const pickRoute = useCallback((route: string | null) => setPicked((current) => ({ ...current, route, customer: null })), []);
  /** Picked on the map, which is already where the customer is. */
  const pickOnMap = useCallback((customer: string, route: string | null) => setPicked((current) => ({ ...current, route: route ?? current.route, customer })), []);
  /** Picked in the list or in the day: its route is shown, and the map goes there. A customer on no route is shown among all. */
  const pickCustomer = useCallback((customer: string) => setPicked((current) => ({ route: plan?.placed.get(customer)?.route.id ?? null, customer, move: current.move + 1 })), [plan]);
  const leaveCustomer = useCallback(() => setPicked((current) => ({ ...current, customer: null })), []);

  return {
    scenario, check, issues, choice, filename, shown, planned, vehicles, depots, plan, solution, planJob, solvedAt, outdated, cancelled, work, busy,
    saved, dirty, saving, opening, exporting, notice, question, picked,
    setNotice, explain, useFile, useTemplate, openSaved, startOver, save, renamed, deleted, run, cancelRun, exportPlan, applyTables, pickRoute, pickOnMap, pickCustomer, leaveCustomer,
  };
}

export type Routing = ReturnType<typeof useRouting>;
