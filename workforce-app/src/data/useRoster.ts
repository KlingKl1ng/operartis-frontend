// The state behind the page: the input, the server's check of it, the run and its roster, the changes made by hand, an
// absence and its repair, and what is saved.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api/roster';
import type { GoalKey } from '../domain/goals';
import { setCell as replaceCell, signature, withLock, withWards } from '../domain/roster';
import type { CellAnswer, Imported, JobStatus, Placement, Result, RuleSet, SaveAnswer, Scenario, TemplateInfo, Validation } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** 'tell' stands on the page until it is closed; 'alert' is a window that has to be answered. */
export interface Notice { kind: 'tell' | 'alert'; title: string; text?: string; wrong?: boolean }

/** The saved version on the page, and its input as it was saved, to tell changes since then. */
export interface SavedState { id: string; name: string; versionId: string; versionNumber: number; snapshot: string }
/** Where a roster is kept in the library. */
export interface Stored { inputId: string; versionId: string; rosterId: string }
/**
 * A roster with the input it was made from. `edited`: days were changed by hand since the run, so exports send the roster
 * as the page has it. `wards`: the wards it was planned for, `null` for all. `jobId`: `null` for one from the library.
 */
export interface Solved { jobId: string | null; result: Result; scenario: Scenario; signature: string; wards: string[] | null; edited?: boolean; stored?: Stored }
export interface Run { jobId: string | null; job: JobStatus | null; repair: boolean; stopping: boolean }
/** The day of one person that is looked at, with what the server says about every choice. */
export interface OpenCell { staffId: string; date: string; answer: CellAnswer | null; trouble: string | null }
export interface AbsenceInput { staff_id: string; start: string; end: string; from_date: string }
export type ExportFormat = 'xlsx' | 'json';

const CONNECTION = /Failed to fetch|NetworkError|Load failed/i;
/** The input is checked a moment after its last change. */
const CHECK_AFTER = 350;

export function useRoster(t: Translator) {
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

  /** The module is switched off on this server, or not open for this account. */
  const [unavailable, setUnavailable] = useState(false);
  const [ruleSets, setRuleSets] = useState<RuleSet[]>([]);
  useEffect(() => { api.listRuleSets().then(setRuleSets).catch((error) => { if (api.isUnavailable(error)) setUnavailable(true); }); }, []);

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [wardIds, setWardIds] = useState<string[]>([]);
  const [check, setCheck] = useState<Validation | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  /** Counts the inputs shown: a new one starts from its first day and with everybody. */
  const [shown, setShown] = useState(0);
  /** The settings were changed here since the input came in. */
  const [touched, setTouched] = useState(false);

  const [saved, setSaved] = useState<SavedState | null>(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);

  const [solved, setSolved] = useState<Solved | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [stopped, setStopped] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [cell, setCell] = useState<OpenCell | null>(null);
  const [checking, setChecking] = useState(false);
  const [showChanges, setShowChanges] = useState(true);
  const latest = useRef<Solved | null>(null);
  latest.current = solved;
  /** The run this page is waiting for; another one's answer is of no use any more. */
  const mine = useRef(0);
  const asked = useRef(0);

  /** What is planned: the input with only the chosen wards. */
  const effective = useMemo(() => (scenario ? withWards(scenario, wardIds) : null), [scenario, wardIds]);
  const current = useMemo(() => (effective ? signature(effective) : ''), [effective]);
  const json = useMemo(() => (scenario ? signature(scenario) : ''), [scenario]);
  const outdated = solved !== null && solved.signature !== current;
  /** The roster that belongs to the input as it is now. */
  const roster = outdated ? null : solved;
  const dirty = saved !== null && saved.snapshot !== json;
  /** The roster on the page is not in the library yet. */
  const rosterUnsaved = roster !== null && (saved === null || dirty || roster.stored?.versionId !== saved.versionId);
  const busy = run !== null;

  useEffect(() => {
    if (!effective) return;
    setCheck(null);
    let live = true;
    const timer = window.setTimeout(() => {
      api.validate(effective).then((answer) => { if (live) setCheck(answer); }).catch((error) => {
        // Kept as it came and put into words where it is shown, so that it follows the language of the page.
        const message = error instanceof Error ? error.message : String(error);
        if (live) setCheck({ valid: false, schema_version: '', counts: {}, warnings: [], errors: [{ severity: 'error', code: 'unreadable', message, entity_type: null, entity_id: null, field: null, details: null }] });
      });
    }, CHECK_AFTER);
    return () => { live = false; window.clearTimeout(timer); };
  }, [effective]);

  // ---------- A new input on the page ----------

  const show = (input: Scenario, wards: string[] | null, name: string | null) => {
    setNotice(null);
    setScenario(input);
    setWardIds(wards ?? input.wards.map((ward) => ward.id));
    setCheck(null);
    setFilename(name);
    setSaved(null);
    setSolved(null);
    setCell(null);
    setStopped(false);
    setTouched(false);
    setShown((count) => count + 1);
  };

  /** Something new replaces what is on the page: ask first if that loses changes or a roster that are not saved. */
  const mayReplace = async () => !scenario || !(touched || solved) || (saved !== null && !dirty && !rosterUnsaved) || discardChanges();

  /** Take a file or an example. Throws when it cannot be read; says whether the page shows it. */
  const take = async (load: () => Promise<Imported>, name: string | null): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try { show((await load()).scenario, null, name); return true; } finally { setOpening(false); }
  };
  const useFile = (file: File) => take(() => api.importFile(file), file.name);
  const useTemplate = (template: TemplateInfo) => take(() => api.openTemplate(template.id, t.lang), null);

  /** Open a version of a saved input, with the roster kept with it and the wards that one was planned for. */
  const openSaved = async (inputId: string, versionId: string): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try {
      const opened = await api.openVersion(inputId, versionId);
      const wards = opened.roster?.ward_ids ?? null;
      show(opened.scenario, wards, opened.input.source_filename);
      setSaved({ id: opened.input.id, name: opened.input.name, versionId: opened.version.id, versionNumber: opened.version.version_number, snapshot: signature(opened.scenario) });
      if (opened.roster?.result) {
        const planned = withWards(opened.scenario, wards ?? opened.scenario.wards.map((ward) => ward.id));
        setSolved({
          jobId: null, result: opened.roster.result, scenario: planned, signature: signature(planned), wards, edited: Boolean(opened.roster.result.metadata.edited),
          stored: { inputId: opened.input.id, versionId: opened.version.id, rosterId: opened.roster.id },
        });
        setShowChanges(Boolean(opened.roster.result.repair));
      }
      return true;
    } finally { setOpening(false); }
  };

  const startOver = () => {
    if (run?.jobId) void api.cancelJob(run.jobId).catch(() => undefined);
    mine.current += 1;
    setRun(null);
    setNotice(null);
    setScenario(null);
    setWardIds([]);
    setCheck(null);
    setFilename(null);
    setSaved(null);
    setSolved(null);
    setCell(null);
    setStopped(false);
    setTouched(false);
    setShown((count) => count + 1);
  };

  // ---------- Settings ----------

  const change = (part: Partial<Scenario>) => { setTouched(true); setStopped(false); setCell(null); setScenario((now) => (now ? { ...now, ...part } : now)); };
  const setGoal = (key: GoalKey, value: number) => { if (scenario) change({ goals: { ...scenario.goals, [key]: value } }); };
  /** One ward more or less; one always stays. Their order is that of the input. */
  const toggleWard = (id: string) => {
    if (!scenario) return;
    const next = wardIds.includes(id) ? wardIds.filter((ward) => ward !== id) : scenario.wards.map((ward) => ward.id).filter((ward) => ward === id || wardIds.includes(ward));
    if (!next.length) return;
    setTouched(true);
    setStopped(false);
    setCell(null);
    setWardIds(next);
  };
  /** The chosen wards, or `null` when every ward is planned. */
  const wardChoice = () => (scenario && wardIds.length < scenario.wards.length ? [...wardIds] : null);

  // ---------- The run ----------

  const start = async () => {
    if (!effective || !scenario || busy || !check?.valid) return;
    const planned = effective;
    const mark = current;
    const base = json;
    const wards = wardChoice();
    const token = (mine.current += 1);
    setNotice(null);
    setStopped(false);
    setCell(null);
    setRun({ jobId: null, job: null, repair: false, stopping: false });
    try {
      const { jobId, result } = await api.solve(planned, (job) => { if (mine.current === token) setRun((now) => ({ jobId: job.job_id, job, repair: false, stopping: now?.stopping ?? false })); });
      if (mine.current !== token) return;
      if (!result) { setStopped(true); return; }
      const made: Solved = { jobId, result, scenario: planned, signature: mark, wards };
      setSolved(made);
      setShowChanges(true);
      // A run from exactly the saved version is kept with it.
      if (saved && saved.snapshot === base) void attach(saved, made);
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

  const exportRoster = async (format: ExportFormat) => {
    if (!roster || exporting) return;
    const { stored, jobId } = roster;
    setExporting(format);
    try {
      await (roster.edited || (!stored && !jobId)
        ? api.exportRoster({ ...bodyOf(roster), metadata: roster.result.metadata, repair: roster.result.repair }, format, t.lang)
        : stored ? api.exportSaved(stored.inputId, stored.versionId, stored.rosterId, format, t.lang) : api.exportResult(jobId!, format, t.lang));
    } catch (error) { failed('notice.export_error', error); } finally { setExporting(null); }
  };

  // ---------- Daily work on the planned roster ----------

  const bodyOf = (from: Solved): api.RosterBody => ({ scenario: from.scenario, assignments: from.result.assignments, rotations: from.result.rotations });

  /** The input with a change, and the roster kept in step with it, so that it does not count as out of date. */
  const keepInStep = (next: Scenario, from: Solved, result: Result, edited: boolean): Solved => {
    const planned = withWards(next, wardIds);
    setScenario(next);
    // A roster changed by hand is no longer the one in the library; a lock alone leaves the roster as it is.
    const updated = { ...from, scenario: planned, signature: signature(planned), result, edited: from.edited || edited, stored: edited ? undefined : from.stored };
    setSolved(updated);
    return updated;
  };

  const askCell = (from: Solved, staffId: string, date: string) => {
    const question = (asked.current += 1);
    setCell({ staffId, date, answer: null, trouble: null });
    // Only the answer to the last question counts: the same day can be asked again after a change.
    api.explainCell({ ...bodyOf(from), staff_id: staffId, date })
      .then((answer) => { if (asked.current === question) setCell((now) => now && { ...now, answer }); })
      .catch((error) => { if (asked.current === question) setCell((now) => now && { ...now, trouble: explain(error) }); });
  };
  const openCell = (staffId: string, date: string) => { if (roster && !busy) askCell(roster, staffId, date); };
  const closeCell = () => setCell(null);

  /** Give the open day another shift, or a day off (`null`). `allowed`: the choice keeps every rule. */
  const chooseCell = (choice: Placement | null, allowed: boolean) => {
    const from = roster;
    if (!from || !scenario || !cell || checking || busy) return;
    const { staffId, date } = cell;
    const before = scenario;
    const assignments = replaceCell(from.result.assignments, staffId, date, choice);
    // A day changed by hand is locked, so the next run keeps it. A choice that breaks a rule is not: a lock that breaks a
    // rule would make the input itself wrong.
    const next = { ...scenario, fixed: withLock(scenario.fixed, staffId, date, choice, allowed) };
    const updated = keepInStep(next, from, { ...from.result, assignments, metadata: { ...from.result.metadata, edited: true } }, true);
    latest.current = updated;
    setTouched(true);
    setChecking(true);
    askCell(updated, staffId, date);
    api.checkRoster(bodyOf(updated))
      .then((checked) => setSolved((now) => (now && now.result.assignments === assignments
        ? { ...now, result: { ...now.result, ...checked, rotations: checked.rotations?.length ? checked.rotations : now.result.rotations } } : now)))
      .catch((error) => {
        // An unchecked roster is never shown: the change is taken back, unless another change came since.
        if (latest.current?.result.assignments === assignments) {
          setScenario(before);
          setSolved(from);
          setCell(null);
        }
        failed('notice.check_error', error);
      })
      .finally(() => setChecking(false));
  };

  const lockCell = (lock: boolean) => {
    const from = roster;
    if (!from || !scenario || !cell || checking || busy) return;
    const holds = from.result.assignments.find((item) => item.staff_id === cell.staffId && item.date === cell.date) ?? null;
    keepInStep({ ...scenario, fixed: withLock(scenario.fixed, cell.staffId, cell.date, holds, lock) }, from, from.result, false);
    setTouched(true);
    setCell((now) => (now?.answer ? { ...now, answer: { ...now.answer, locked: lock } } : now));
  };

  /** Enter an absence and repair the roster around it. */
  const reportAbsence = async (input: AbsenceInput) => {
    const from = roster;
    if (!from || !scenario || busy || checking) return;
    // Shifts locked on the days away would contradict the absence, so those locks go; locked days off stay.
    const next: Scenario = {
      ...scenario,
      absences: [...scenario.absences, { staff_id: input.staff_id, start: input.start, end: input.end, counts_towards_hours: true }],
      fixed: scenario.fixed.filter((day) => !(day.staff_id === input.staff_id && day.shift_id && day.date >= input.start && day.date <= input.end)),
    };
    const planned = withWards(next, wardIds);
    const token = (mine.current += 1);
    setNotice(null);
    setStopped(false);
    setCell(null);
    setRun({ jobId: null, job: null, repair: true, stopping: false });
    try {
      const { jobId, result } = await api.repair({ scenario: planned, assignments: from.result.assignments, rotations: from.result.rotations, from_date: input.from_date },
        (job) => { if (mine.current === token) setRun((now) => ({ jobId: job.job_id, job, repair: true, stopping: now?.stopping ?? false })); });
      if (mine.current !== token) return;
      if (!result) { setStopped(true); return; }
      setScenario(next);
      setSolved({
        jobId, scenario: planned, signature: signature(planned), wards: wardChoice(), edited: false,
        result: { ...result, rotations: result.rotations?.length ? result.rotations : from.result.rotations },
      });
      setTouched(true);
      setShowChanges(true);
    } catch (error) {
      if (mine.current === token) failed('notice.repair_error', error);
    } finally {
      if (mine.current === token) setRun(null);
    }
  };

  // ---------- The library ----------

  /** Keep a roster with the version it was planned from. The server checks it again first. */
  const attach = async (to: SavedState, from: Solved) => {
    try {
      const answer = await api.saveRoster(to.id, to.versionId, from.wards, {
        assignments: from.result.assignments, rotations: from.result.rotations, metadata: { ...from.result.metadata, edited: Boolean(from.edited) }, repair: from.result.repair,
      });
      const stored = { inputId: to.id, versionId: to.versionId, rosterId: answer.roster.id };
      setSolved((now) => (now && now.result === from.result ? { ...now, stored } : now));
      return true;
    } catch (error) {
      setNotice({ kind: 'tell', wrong: true, title: t('notice.roster_not_kept', { number: t.number(to.versionNumber) }), text: explain(error) });
      return false;
    }
  };

  /** Save the input: under a name as a new one, without a name as the next version. Says whether it worked. */
  const save = async (name: string | null): Promise<boolean> => {
    if (!scenario || saving || busy || (name === null && !saved)) return false;
    const input = scenario;
    const snapshot = json;
    // Only a roster made from exactly this input goes with it.
    const from = roster;
    setSaving(true);
    setNotice(null);
    try {
      const answer: SaveAnswer = name === null ? await api.saveVersion(saved!.id, input) : await api.saveNew(name, { ...input, name }, filename);
      const now: SavedState = { id: answer.input.id, name: answer.input.name, versionId: answer.version.id, versionNumber: answer.version.version_number, snapshot };
      setSaved(now);
      const wanted = from !== null && from.stored?.versionId !== now.versionId;
      const kept = wanted && await attach(now, from);
      // When the roster could not be kept, the page says so already.
      if (kept || !wanted) {
        tell(answer.created ? t('notice.saved', { name: now.name, number: t.number(now.versionNumber) }) : t(kept ? 'notice.roster_saved' : 'notice.nothing_new', { number: t.number(now.versionNumber) }),
          answer.created && kept ? t('notice.with_roster') : undefined);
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
    setNotice(null);
    setSolved((now) => now && { ...now, stored: undefined });
  };

  return {
    scenario, wardIds, effective, check, ruleSets, filename, shown, roster, outdated, run, busy, stopped, unavailable,
    saved, dirty, rosterUnsaved, saving, opening, exporting, cell, checking, showChanges, notice, question,
    setNotice, setShowChanges, explain, useFile, useTemplate, openSaved, startOver, change, setGoal, toggleWard, start, stop, exportRoster,
    openCell, closeCell, chooseCell, lockCell, reportAbsence, save, renamed, deleted,
  };
}

export type RosterState = ReturnType<typeof useRoster>;
