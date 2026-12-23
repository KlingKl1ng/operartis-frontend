// The state behind the page: the input, the server's check of it, the run and its plan, the changes made by hand, the
// dates marked as given, the Workforce roster the limits are read from, and what is saved.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, saveBlob } from '../../../app-shared/api';
import * as api from '../api/surgery';
import { lockCase, moveRow, newerRoster, planKey, published, rosterBasis, rowsOf, settingsSignature, signature, unlinkRoster } from '../domain/plan';
import type { Checked, Imported, JobStatus, MoveOptions, Placement, RosterList, Row, SaveAnswer, Scenario, TemplateInfo, Validation } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** 'tell' stands on the page until it is closed; 'alert' is a window that has to be answered. */
export interface Notice { kind: 'tell' | 'alert'; title: string; text?: string; wrong?: boolean }

/** The saved version on the page, and its input as it was saved, to tell changes since then. */
export interface SavedState { id: string; name: string; versionId: string; versionNumber: number; snapshot: string }
/** The plan on the page: where each case is, and the settings it was made for. `seconds`: how long the run took, until a change by hand. */
export interface Work { rows: Row[]; settings: string; seconds: number | null }
export interface Run { jobId: string | null; job: JobStatus | null; stopping: boolean }
/** The case that is looked at. `moving`: every session says whether it is open for it; `options` is null while the server looks. */
export interface OpenCase { id: string; moving: boolean; options: MoveOptions | null }
export type Team = Array<{ skill_id: string; per_room: number }>;
export type ExportFormat = 'xlsx' | 'json' | 'input';

const CONNECTION = /Failed to fetch|NetworkError|Load failed/i;
/** The input is checked a moment after its last change, the plan a little sooner, and a roster is read again last. */
const CHECK_INPUT_AFTER = 350;
const CHECK_PLAN_AFTER = 120;
const READ_ROSTER_AFTER = 400;

export function usePlan(t: Translator) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const tell = useCallback((title: string, text?: string) => setNotice({ kind: 'tell', title, text }), []);
  const explain = useCallback((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return CONNECTION.test(message) ? t('notice.connection') : t.message(message);
  }, [t]);
  const failed = useCallback((title: TextKey, error: unknown) => setNotice({ kind: 'alert', title: t(title), text: explain(error) }), [explain, t]);
  // Effects that wait for the server speak the language of the moment without running again when it changes.
  const say = useRef({ t, explain, failed });
  say.current = { t, explain, failed };

  /** A question the page asks before it goes on; the answer comes back as a promise. */
  const [question, setQuestion] = useState<{ answer: (yes: boolean) => void } | null>(null);
  const discardChanges = () => new Promise<boolean>((resolve) => setQuestion({ answer: (yes) => { setQuestion(null); resolve(yes); } }));

  /** The module is switched off on this server, or not open for this account. */
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => { api.health().catch((error) => { if (api.isUnavailable(error)) setUnavailable(true); }); }, []);

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [check, setCheck] = useState<Validation | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  /** Counts the inputs shown: a new one starts from its first day and with every case. */
  const [shown, setShown] = useState(0);
  /** The input was changed here since it came in. */
  const [touched, setTouched] = useState(false);

  const [saved, setSaved] = useState<SavedState | null>(null);
  const [kept, setKept] = useState<{ versionId: string; key: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);

  const [work, setWork] = useState<Work | null>(null);
  /** The plan as the server judged it last, and for which input and rows (`key`). */
  const [seen, setSeen] = useState<{ key: string; checked: Checked } | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [stopped, setStopped] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [open, setOpen] = useState<OpenCase | null>(null);
  /** The run this page is waiting for; another one's answer is of no use any more. */
  const mine = useRef(0);

  const current = useMemo(() => (scenario ? signature(scenario) : ''), [scenario]);
  const settings = useMemo(() => (scenario ? settingsSignature(scenario) : ''), [scenario]);
  /** What the page shows: the plan, or before any plan the dates patients already know. */
  const rows = useMemo(() => (scenario ? work?.rows ?? published(scenario) : []), [scenario, work]);
  const key = useMemo(() => `${current}|${JSON.stringify(rows)}`, [current, rows]);
  const planned = work !== null;
  /** The input or its settings changed since the plan was made. */
  const outdated = work !== null && work.settings !== settings;
  /** While the server looks at a change, the page keeps the figures from before it. */
  const checked = check && !check.valid ? null : seen?.checked ?? null;
  /** The figures belong to the input and the plan as they are now. */
  const settled = Boolean(check?.valid) && seen?.key === key;

  const dirty = saved !== null && saved.snapshot !== current;
  const planNow = useMemo(() => (work ? planKey(work.rows) : null), [work]);
  /** The plan on the page is not in the library yet. A plan is kept only with an input without errors. */
  const planUnsaved = planNow !== null && !(saved !== null && !dirty && kept?.versionId === saved.versionId && kept.key === planNow);

  // For a run that ends later: the version on the page then.
  const savedNow = useRef(saved);
  savedNow.current = saved;

  useEffect(() => {
    if (!scenario) return;
    setCheck(null);
    let live = true;
    const timer = window.setTimeout(() => {
      api.validate(scenario).then((answer) => { if (live) setCheck(answer); }).catch((error) => {
        // Kept as it came and put into words where it is shown, so that it follows the language of the page.
        const message = error instanceof Error ? error.message : String(error);
        if (live) setCheck({ valid: false, schema_version: '', counts: {}, warnings: [], errors: [{ severity: 'error', code: 'unreadable', message, entity_type: null, entity_id: null, field: null, details: null }] });
      });
    }, CHECK_INPUT_AFTER);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scenario]);

  // The plan is judged against the input as it is, after every change of either: a surgeon marked away shows at once which
  // cases no longer fit, and a case moved by hand shows what that does to the plan.
  const valid = Boolean(check?.valid);
  const seenKey = seen?.key;
  useEffect(() => {
    if (!scenario || !valid || seenKey === key) return;
    let live = true;
    const timer = window.setTimeout(() => {
      api.checkPlan(scenario, rows).then((answer) => { if (live) setSeen({ key, checked: answer }); }).catch((error) => { if (live) say.current.failed('notice.check_error', error); });
    }, CHECK_PLAN_AFTER);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scenario, rows, key, valid, seenKey]);

  // A case being moved: the server says for every session whether it is open for the case, again after each change.
  const moving = open?.moving ? open.id : null;
  useEffect(() => {
    if (!moving || !scenario || !valid) return;
    let live = true;
    api.moveOptions(scenario, rows, moving)
      .then((options) => { if (live) setOpen((now) => (now?.moving && now.id === options.case_id ? { ...now, options } : now)); })
      .catch((error) => { if (live) { setOpen((now) => now && { ...now, moving: false, options: null }); say.current.failed('notice.options_error', error); } });
    return () => { live = false; };
  }, [moving, key, valid]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` stands for the input and the rows
  useEffect(() => {
    if (!moving) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen((now) => now && { ...now, moving: false, options: null }); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [moving]);

  // ---------- The roster from Workforce Scheduling ----------

  const [rosters, setRosters] = useState<RosterList | null>(null);
  const [rostersFailed, setRostersFailed] = useState(false);
  const [linking, setLinking] = useState(false);
  const busy = run !== null || publishing || linking;
  const link = scenario?.roster ?? null;
  const newer = useMemo(() => newerRoster(rosters?.rosters ?? [], link), [rosters, link]);
  // The saved rosters are read with the input, after a change of the link, and whenever the planner comes back to this
  // page, so that a roster saved meanwhile in Workforce Scheduling is noticed.
  const linked = link?.roster_id ?? null;
  const hasInput = scenario !== null;
  const readRosters = useCallback(() => { api.listRosters().then((answer) => { setRosters(answer); setRostersFailed(false); }).catch(() => setRostersFailed(true)); }, []);
  useEffect(() => {
    if (!hasInput) return;
    readRosters();
    window.addEventListener('focus', readRosters);
    return () => window.removeEventListener('focus', readRosters);
  }, [hasInput, linked, readRosters]);
  // The limits read from a roster depend on the period and on each surgeon's own limit and absences. After a change of
  // those the roster is read again, so that a surgeon who is back gets the roster's hours, not the usual ones.
  const applied = useRef<string | null>(null);
  const basis = useMemo(() => (scenario?.roster ? rosterBasis(scenario) : null), [scenario]);
  const running = run !== null;
  useEffect(() => {
    if (!scenario?.roster || basis === null || applied.current === basis || running) return;
    let live = true;
    const from = scenario.roster;
    const timer = window.setTimeout(() => {
      api.applyRoster(scenario, from.roster_id, from.ward_id, from.team).then((answer) => {
        if (!live) return;
        applied.current = basis;
        setScenario(answer.scenario);
      }).catch((error) => {
        if (!live) return;
        applied.current = basis; // not asked again for the same change
        const gone = error instanceof ApiError && error.status === 404;
        setNotice({ kind: 'tell', wrong: true, title: say.current.t(gone ? 'notice.roster_gone' : 'notice.roster_error'), text: gone ? say.current.t('notice.roster_gone_text') : say.current.explain(error) });
      });
    }, READ_ROSTER_AFTER);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scenario, basis, running]);

  /** Read a roster. The plan on the page stays: it is judged against the new limits at once, and a new run repairs it. */
  const useRoster = async (rosterId: string, wardId: string, team: Team): Promise<boolean> => {
    if (!scenario || busy) return false;
    setLinking(true);
    setNotice(null);
    try {
      const answer = await api.applyRoster(scenario, rosterId, wardId, team);
      applied.current = rosterBasis(answer.scenario);
      edit(answer.scenario);
      const from = answer.scenario.roster;
      tell(t('notice.roster_used', { name: from?.name ?? '' }), t('notice.roster_used_text', { count: t.number(from?.matched.length ?? 0), all: t.number(answer.scenario.surgeons.length) }));
      return true;
    } catch (error) {
      failed('notice.roster_error', error);
      return false;
    } finally { setLinking(false); }
  };
  /** The newer roster of the same input, with the ward and the team as they are. */
  const useNewer = () => { if (newer && link) void useRoster(newer.roster_id, link.ward_id, link.team); };
  const removeRoster = () => {
    if (!scenario || busy) return;
    applied.current = null;
    edit(unlinkRoster(scenario));
    tell(t('notice.roster_removed'), t('notice.roster_removed_text'));
  };

  // ---------- A new input on the page ----------

  const clear = () => {
    setNotice(null);
    setCheck(null);
    setSeen(null);
    setWork(null);
    setOpen(null);
    setSaved(null);
    setKept(null);
    setStopped(false);
    setTouched(false);
    setShown((count) => count + 1);
  };
  const show = (input: Scenario, name: string | null) => {
    clear();
    applied.current = input.roster ? rosterBasis(input) : null;
    setScenario(input);
    setFilename(name);
  };

  /** Something new replaces what is on the page: ask first if that loses changes or a plan that are not saved. */
  const mayReplace = async () => !scenario || !(touched || work) || (saved !== null && !dirty && !planUnsaved) || discardChanges();

  /** Take a file or the example. Throws when it cannot be read; says whether the page shows it. */
  const take = async (load: () => Promise<Imported>, name: string | null): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try { show((await load()).scenario, name); return true; } finally { setOpening(false); }
  };
  const useFile = (file: File) => take(() => api.importFile(file), file.name);
  const useTemplate = (template: TemplateInfo) => take(() => api.openTemplate(template.id, t.lang), null);

  /** Open a version of a saved input, with the plan kept with it. */
  const openSaved = async (inputId: string, versionId: string): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try {
      const { input, version, scenario: opened, plan } = await api.openVersion(inputId, versionId);
      show(opened, input.source_filename);
      setSaved({ id: input.id, name: input.name, versionId: version.id, versionNumber: version.version_number, snapshot: signature(opened) });
      if (plan?.assignments) {
        const from = rowsOf(plan.assignments);
        setWork({ rows: from, settings: settingsSignature(opened), seconds: null });
        setKept({ versionId: version.id, key: planKey(from) });
      }
      return true;
    } finally { setOpening(false); }
  };

  const startOver = () => {
    if (run?.jobId) void api.cancelJob(run.jobId).catch(() => undefined);
    mine.current += 1;
    setRun(null);
    clear();
    applied.current = null;
    setScenario(null);
    setFilename(null);
  };

  // ---------- Settings ----------

  const edit = (next: Scenario) => { setTouched(true); setStopped(false); setScenario(next); };
  const change = (part: Partial<Scenario>) => { if (scenario) edit({ ...scenario, ...part }); };

  // ---------- The run ----------

  /** Plan with the dates already given: frozen days and locked cases stay, every other moved date counts against the plan. */
  const start = async () => {
    if (!scenario || busy || !check?.valid) return;
    const input = scenario;
    const mark = current;
    const token = (mine.current += 1);
    setNotice(null);
    setStopped(false);
    setOpen(null);
    setRun({ jobId: null, job: null, stopping: false });
    try {
      const result = await api.solve(input, (job) => { if (mine.current === token) setRun((now) => ({ jobId: job.job_id, job, stopping: now?.stopping ?? false })); });
      if (mine.current !== token) return;
      if (!result) { setStopped(true); return; }
      const made = rowsOf(result.assignments);
      setWork({ rows: made, settings: settingsSignature(input), seconds: result.metadata.seconds });
      setSeen({ key: `${mark}|${JSON.stringify(made)}`, checked: result });
      // A plan made from exactly the saved version is kept with it.
      const version = savedNow.current;
      if (version && version.snapshot === mark) void attach(version, made);
    } catch (error) {
      if (mine.current === token) failed('notice.run_error', error);
    } finally {
      if (mine.current === token) setRun(null);
    }
  };
  const stop = () => {
    if (!run?.jobId) return;
    setRun({ ...run, stopping: true });
    void api.cancelJob(run.jobId).catch(() => setRun((now) => now && { ...now, stopping: false }));
  };

  // ---------- Changes by hand ----------

  /** Other rows for the plan. Before a run they start a plan of their own from the dates already given. */
  const setRows = (next: Row[]) => { setStopped(false); setWork((now) => ({ rows: next, settings: now?.settings ?? settings, seconds: null })); };
  const openCase = (id: string) => setOpen({ id, moving: false, options: null });
  const closeCase = () => setOpen(null);
  const startMove = () => setOpen((now) => now && { ...now, moving: true, options: null });
  const stopMove = () => setOpen((now) => now && { ...now, moving: false, options: null });
  const placeCase = (place: Placement) => {
    if (!open || busy) return;
    setRows(moveRow(rows, open.id, place));
    stopMove();
  };
  const takeOff = () => { if (open && !busy) setRows(moveRow(rows, open.id, null)); };
  /** A locked case keeps its place in every later plan; its date counts as given. */
  const lock = (locked: boolean) => {
    const place = rows.find((row) => row.case_id === open?.id);
    if (!scenario || !open || busy || (locked && !place)) return;
    edit(lockCase(scenario, open.id, locked ? place! : null));
  };

  /** The dates of the plan become the dates patients know: the starting point of the next plan. */
  const publish = async () => {
    if (!scenario || !work || busy || !settled) return;
    setPublishing(true);
    setNotice(null);
    try {
      const answer = await api.publishPlan(scenario, work.rows);
      edit(answer.scenario);
      if (!outdated) setWork({ ...work, settings: settingsSignature(answer.scenario) });
      tell(work.rows.length === 1 ? t('notice.published_one') : t('notice.published', { count: t.number(work.rows.length) }), t('notice.published_text'));
    } catch (error) { failed('notice.publish_error', error); } finally { setPublishing(false); }
  };

  const exportAs = async (format: ExportFormat) => {
    if (!scenario || exporting) return;
    setExporting(format);
    try {
      if (format === 'input') await api.exportInput(scenario, t.lang);
      else if (format === 'xlsx') await api.exportPlan(scenario, rows, t.lang);
      else if (checked) {
        const body = { name: scenario.name, assignments: checked.assignments, changes: checked.changes, released_locks: checked.released_locks, verification: checked.verification };
        saveBlob(new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' }), 'operartis-surgery-plan.json');
      }
    } catch (error) { failed('notice.export_error', error); } finally { setExporting(null); }
  };

  // ---------- The library ----------

  /** Keep a plan with the version it was made from. The server checks it again first. */
  const attach = async (to: SavedState, plan: Row[]) => {
    try {
      await api.savePlan(to.id, to.versionId, plan);
      setKept({ versionId: to.versionId, key: planKey(plan) });
      return true;
    } catch (error) {
      setNotice({ kind: 'tell', wrong: true, title: t('notice.plan_not_kept', { number: t.number(to.versionNumber) }), text: explain(error) });
      return false;
    }
  };

  /** Save the input: under a name as a new one, without a name as the next version. Says whether it worked. */
  const save = async (name: string | null): Promise<boolean> => {
    if (!scenario || saving || run || (name === null && !saved)) return false;
    const input = scenario;
    const snapshot = current;
    const plan = work && check?.valid ? work.rows : null;
    setSaving(true);
    setNotice(null);
    try {
      const answer: SaveAnswer = name === null ? await api.saveVersion(saved!.id, input) : await api.saveNew(name, { ...input, name }, filename);
      const now: SavedState = { id: answer.input.id, name: answer.input.name, versionId: answer.version.id, versionNumber: answer.version.version_number, snapshot };
      setSaved(now);
      const wanted = plan !== null && !(kept?.versionId === now.versionId && kept.key === planKey(plan));
      const done = wanted && await attach(now, plan);
      // When the plan could not be kept, the page says so already.
      if (done || !wanted) {
        tell(answer.created ? t('notice.saved', { name: now.name, number: t.number(now.versionNumber) }) : t(done ? 'notice.plan_saved' : 'notice.nothing_new', { number: t.number(now.versionNumber) }),
          answer.created && done ? t('notice.with_plan') : undefined);
      }
      return true;
    } catch (error) {
      failed('notice.save_error', error);
      return false;
    } finally { setSaving(false); }
  };
  const renamed = (id: string, name: string) => setSaved((now) => (now?.id === id ? { ...now, name } : now));
  /** The input stays on the page, but it is no longer saved. */
  const deleted = (id: string) => {
    if (saved?.id !== id) return;
    setSaved(null);
    setKept(null);
    setNotice(null);
  };

  return {
    scenario, check, filename, shown, rows, planned, checked, settled, outdated, seconds: work?.seconds ?? null, run, busy, publishing, linking, stopped, unavailable,
    saved, dirty, planUnsaved, saving, opening, exporting, open, rosters, rostersFailed, newer, notice, question,
    setNotice, explain, useFile, useTemplate, openSaved, startOver, edit, change, start, stop, openCase, closeCase, startMove, stopMove, placeCase, takeOff, lock, publish, exportAs,
    useRoster, useNewer, removeRoster, save, renamed, deleted,
  };
}

export type PlanState = ReturnType<typeof usePlan>;
