import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle, CalendarRange, Check, CheckCircle2, Clock3, Download, FolderOpen, Gauge, Heart, Hospital, LoaderCircle,
  MoreHorizontal, RotateCcw, Save, Scale, ShieldCheck, Sparkles, Square, Upload, UserX,
} from 'lucide-react';
import { AppShell, EmptyWatermark } from '../../app-shared/Shell';
import { SettingsModal } from '../../app-shared/SettingsModal';
import { useLang, useStoredFlag, useTheme } from '../../app-shared/hooks';
import { SectionLabel, Toast, type ToastKind, type ToastMessage } from '../../app-shared/ui';
import {
  cancelJob, checkRoster, downloadTemplate, explainCell, exportResult, exportRoster, exportSaved, importFile, isUnavailable, listRuleSets, openTemplate, repair,
  saveNew, saveRoster, saveVersion, solve, validate,
} from './api';
import { AbsenceDialog, CellDialog, ChangesCard, type AbsenceInput } from './Editing';
import { InputDialog } from './Dialogs';
import { LibraryPane, SaveDialog, type OpenSaved } from './Library';
import { useTranslator, type TextKey, type Translator } from './i18n';
import { addDays, kpis, setCell as replaceCell, signature, withLock, withWards } from './model';
import type { CellAnswer, Goals, Imported, JobStatus, OpenedVersion, Placement, Result, RuleSet, RuleSetId, SaveAnswer, Scenario, TemplateInfo, Validation } from './types';
import { DayView, RotationView } from './RotationDay';
import { CoverageView, FairnessView, RosterView, RulesView } from './Views';

type View = 'roster' | 'day' | 'coverage' | 'rotation' | 'fairness' | 'rules';
const VIEWS: Array<[View, TextKey]> = [
  ['roster', 'viewRoster'], ['day', 'viewDay'], ['coverage', 'viewCoverage'], ['rotation', 'viewRotation'], ['fairness', 'viewFairness'], ['rules', 'viewRules'],
];
const RULE_SETS: RuleSetId[] = ['DE', 'VN', 'NEUTRAL'];
const SOLVE_SECONDS = [10, 30, 60, 120, 300];
// The goals a planner weighs; minimum staffing is not among them because it always comes first.
const GOALS: Array<[Exclude<keyof Goals, 'minimum_staffing'>, number]> = [
  ['preferred_staffing', 50], ['extra_staffing', 30], ['target_hours', 20], ['ergonomics', 15], ['wishes', 10], ['rotation', 20], ['fairness', 10],
];

/** Where a roster is kept in the library. */
interface Stored { inputId: string; versionId: string; rosterId: string }
/**
 * ``edited``: cells were changed by hand after the run, so exports send the roster as the page has it.
 * ``wards``: the wards it was planned for, ``null`` for all. ``jobId`` is ``null`` for a roster opened from the library.
 */
interface Solved { jobId: string | null; result: Result; scenario: Scenario; signature: string; wards: string[] | null; edited?: boolean; stored?: Stored }
interface Run { jobId: string | null; job: JobStatus | null; repair?: boolean }
interface OpenCell { staffId: string; date: string; answer: CellAnswer | null; trouble: string | null }

function ActionsMenu({ canExport, onExport, onReset, t }: { canExport: boolean; onExport: (format: 'xlsx' | 'json') => void; onReset: () => void; t: Translator }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setConfirm(false); };
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return (
    <div className="wfs-actions" ref={root}>
      <button className="ops-icon-button" type="button" aria-label={t('actions')} title={t('actions')} aria-haspopup="menu" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}><MoreHorizontal size={18} /></button>
      {open && (
        <div className="wfs-actions-panel" role="menu">
          <button type="button" role="menuitem" disabled={!canExport} onClick={() => { close(); onExport('xlsx'); }}><Download size={15} />{t('exportExcel')}</button>
          <button type="button" role="menuitem" disabled={!canExport} onClick={() => { close(); onExport('json'); }}><Download size={15} />{t('exportJson')}</button>
          <hr />
          <button type="button" role="menuitem" className={`is-danger ${confirm ? 'is-confirm' : ''}`} onClick={() => { if (confirm) { close(); onReset(); } else setConfirm(true); }}><RotateCcw size={15} />{t(confirm ? 'confirmReset' : 'reset')}</button>
          {confirm && <p>{t('resetNote')}</p>}
        </div>
      )}
    </div>
  );
}

// Shows which server the page talks to, like the Inventory page: "Local" or "Staging", nothing in production.
function environmentLabel(): 'environmentLocal' | 'environmentStaging' | null {
  const host = window.location.hostname;
  if (['localhost', '127.0.0.1', '::1'].includes(host)) return 'environmentLocal';
  return host.startsWith('staging.') ? 'environmentStaging' : null;
}

export default function App() {
  const environment = environmentLabel();
  const { theme, dark, setTheme } = useTheme();
  const { lang, setLang } = useLang();
  // "Setting" in the account menu (operartis-auth-ui.js) asks the page to open its settings popup, as on the other module pages
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const open = () => setSettingsOpen(true);
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);
  const t = useTranslator(lang);
  const [collapsed, setCollapsed] = useStoredFlag('wfs-sidebar-collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const notify = useCallback((kind: ToastKind, title: string, detail?: string) => setToast({ id: Date.now() + Math.random(), kind, title, detail }), []);
  const explain = useCallback((problem: unknown) => {
    const text = problem instanceof Error ? problem.message : String(problem);
    return /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('connectionFailed') : text;
  }, [t]);

  const [unavailable, setUnavailable] = useState(false);
  const [ruleSets, setRuleSets] = useState<RuleSet[]>([]);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [wardIds, setWardIds] = useState<string[]>([]);
  const [check, setCheck] = useState<Validation | null>(null);
  const [solved, setSolved] = useState<Solved | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [dialog, setDialog] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [view, setView] = useState<View>('roster');
  const [cell, setCell] = useState<OpenCell | null>(null);
  const [absence, setAbsence] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showChanges, setShowChanges] = useState(true);
  // The saved version on screen, and its input as saved, to tell unsaved changes.
  const [saved, setSaved] = useState<OpenSaved | null>(null);
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [sourceFile, setSourceFile] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const latest = useRef<Solved | null>(null);
  latest.current = solved;

  useEffect(() => {
    listRuleSets().then(setRuleSets).catch((problem) => { if (isUnavailable(problem)) setUnavailable(true); });
  }, []);

  // What is planned: the input with only the chosen wards.
  const effective = useMemo(() => (scenario ? withWards(scenario, wardIds) : null), [scenario, wardIds]);
  const current = useMemo(() => (effective ? signature(effective) : ''), [effective]);
  const outdated = Boolean(solved && solved.signature !== current);

  // The input is checked by the server after each change, a moment after the last one.
  useEffect(() => {
    if (!effective) return;
    setCheck(null);
    let live = true;
    const timer = window.setTimeout(() => {
      validate(effective).then((answer) => { if (live) setCheck(answer); }).catch((problem) => {
        if (live) setCheck({ valid: false, schema_version: '', counts: {}, warnings: [], errors: [{ severity: 'error', code: 'unreadable', message: explain(problem), entity_type: null, entity_id: null, field: null, details: null }] });
      });
    }, 350);
    return () => { live = false; window.clearTimeout(timer); };
  }, [effective, explain]);

  const take = (answer: Imported, file: string | null = null) => {
    setSaved(null);
    setSavedSignature(null);
    setSourceFile(file);
    setScenario(answer.scenario);
    setWardIds(answer.scenario.wards.map((ward) => ward.id));
    setSolved(null);
    setCheck(null);
    setView('roster');
    setDialog(false);
    setTrouble(null);
    if (answer.errors.length) setView('rules');
  };
  const takeTemplate = async (template: TemplateInfo) => {
    setReading(template.id);
    try { take(await openTemplate(template.id, lang)); } catch (problem) { notify('error', t('importFailed'), explain(problem)); } finally { setReading(null); }
  };
  const takeFile = async (file: File) => {
    setReading('file');
    setTrouble(null);
    try { take(await importFile(file), file.name); } catch (problem) { setTrouble(explain(problem)); } finally { setReading(null); }
  };

  const change = (part: Partial<Scenario>) => setScenario((now) => (now ? { ...now, ...part } : now));
  const setGoal = (key: keyof Goals, value: number) => setScenario((now) => (now ? { ...now, goals: { ...now.goals, [key]: value } } : now));

  /** The chosen wards, or ``null`` when every ward is planned. */
  const wardChoice = () => (scenario && wardIds.length < scenario.wards.length ? [...wardIds] : null);

  const start = async () => {
    if (!effective || !scenario || run) return;
    const planned = effective;
    const mark = current;
    const base = signature(scenario);
    const wards = wardChoice();
    setRun({ jobId: null, job: null });
    try {
      const { jobId, result } = await solve(planned, (job) => setRun({ jobId: job.job_id, job }));
      if (!result) { notify('warning', t('cancelledTitle')); return; }
      const made: Solved = { jobId, result, scenario: planned, signature: mark, wards };
      setSolved(made);
      // A run from exactly the saved version is kept with it.
      if (saved && savedSignature === base) void attach(saved, made);
      const missing = result.verification.missing_staff;
      notify(missing ? 'warning' : 'success', missing === 1 ? t('doneShortOne') : missing ? t('doneShort', t.n(missing)) : t('doneComplete'), t('doneDetail', t.n(result.assignments.length), t.n(result.metadata.seconds, 1)));
    } catch (problem) {
      notify('error', t('failedTitle'), explain(problem));
    } finally {
      setRun(null);
    }
  };

  const exportNow = (format: 'xlsx' | 'json') => {
    if (!solved) return;
    const { stored, jobId } = solved;
    const done = solved.edited || (!stored && !jobId)
      ? exportRoster({ ...rosterBody(solved), metadata: solved.result.metadata, repair: solved.result.repair }, format, lang)
      : stored ? exportSaved(stored.inputId, stored.versionId, stored.rosterId, format, lang) : exportResult(jobId!, format, lang);
    done.catch((problem) => notify('error', t(format === 'xlsx' ? 'exportExcel' : 'exportJson'), explain(problem)));
  };
  const reset = () => { setScenario(null); setSolved(null); setCheck(null); setWardIds([]); setCell(null); setSaved(null); setSavedSignature(null); setSourceFile(null); };

  // -- daily work on the planned roster ------------------------------------------------------
  const rosterBody = (from: Solved) => ({ scenario: from.scenario, assignments: from.result.assignments, rotations: from.result.rotations });

  /** The input with a change, and the planned result kept in step with it, so it does not count as outdated. */
  const keepInStep = (next: Scenario, from: Solved, result: Result, edited: boolean): Solved => {
    const planned = withWards(next, wardIds);
    setScenario(next);
    // A roster changed by hand is no longer the one kept in the library; a lock alone leaves the roster as it is.
    const updated = { ...from, scenario: planned, signature: signature(planned), result, edited: from.edited || edited, stored: edited ? undefined : from.stored };
    setSolved(updated);
    return updated;
  };

  const openCell = (staffId: string, date: string) => {
    const from = solved && !outdated ? solved : null;
    if (!from) return;
    setCell({ staffId, date, answer: null, trouble: null });
    explainCell({ ...rosterBody(from), staff_id: staffId, date })
      .then((answer) => setCell((now) => (now && now.staffId === staffId && now.date === date ? { ...now, answer } : now)))
      .catch((problem) => setCell((now) => (now && now.staffId === staffId && now.date === date ? { ...now, trouble: explain(problem) } : now)));
  };

  const chooseCell = (choice: Placement | null, allowed: boolean) => {
    const from = solved && !outdated ? solved : null;
    if (!from || !scenario || !cell) return;
    const { staffId, date } = cell;
    const before = scenario;
    const assignments = replaceCell(from.result.assignments, staffId, date, choice);
    // A cell changed by hand is locked, so the next run keeps it. A choice that breaks a rule is not:
    // a lock that breaks a rule would make the input itself wrong.
    const next = { ...scenario, fixed: withLock(scenario.fixed, staffId, date, choice, allowed) };
    const updated = keepInStep(next, from, { ...from.result, assignments, metadata: { ...from.result.metadata, edited: true } }, true);
    setCell(null);
    setChecking(true);
    checkRoster(rosterBody(updated))
      .then((checked) => setSolved((now) => (now && now.result.assignments === assignments
        ? { ...now, result: { ...now.result, ...checked, rotations: checked.rotations?.length ? checked.rotations : now.result.rotations } } : now)))
      .catch((problem) => {
        // An unchecked roster is never shown: the change is taken back, unless another change came since.
        if (latest.current?.result.assignments === assignments) {
          setScenario(before);
          setSolved(from);
        }
        notify('error', t('checkFailed'), explain(problem));
      })
      .finally(() => setChecking(false));
  };

  const lockCell = (lock: boolean) => {
    const from = solved && !outdated ? solved : null;
    if (!from || !scenario || !cell) return;
    const holds = from.result.assignments.find((item) => item.staff_id === cell.staffId && item.date === cell.date) ?? null;
    keepInStep({ ...scenario, fixed: withLock(scenario.fixed, cell.staffId, cell.date, holds, lock) }, from, from.result, false);
    setCell((now) => (now?.answer ? { ...now, answer: { ...now.answer, locked: lock } } : now));
  };

  const reportAbsence = async (input: AbsenceInput) => {
    const from = solved && !outdated ? solved : null;
    if (!from || !scenario || run) return;
    // Shifts locked on the sick days would contradict the absence, so those locks go; locked days off stay.
    const next: Scenario = {
      ...scenario,
      absences: [...scenario.absences, { staff_id: input.staff_id, start: input.start, end: input.end, counts_towards_hours: true }],
      fixed: scenario.fixed.filter((day) => !(day.staff_id === input.staff_id && day.shift_id && day.date >= input.start && day.date <= input.end)),
    };
    const planned = withWards(next, wardIds);
    setAbsence(false);
    setRun({ jobId: null, job: null, repair: true });
    try {
      const { jobId, result } = await repair({ scenario: planned, assignments: from.result.assignments, rotations: from.result.rotations, from_date: input.from_date },
        (job) => setRun({ jobId: job.job_id, job, repair: true }));
      if (!result) { notify('warning', t('cancelledTitle')); return; }
      setScenario(next);
      setSolved({ jobId, scenario: planned, signature: signature(planned), wards: wardChoice(), edited: false,
        result: { ...result, rotations: result.rotations?.length ? result.rotations : from.result.rotations } });
      setShowChanges(true);
      setView('roster');
      const changed = result.repair?.changed_days ?? 0;
      const missing = result.verification.missing_staff;
      notify(missing ? 'warning' : 'success', changed ? t('repairDone', t.n(changed), t.n(result.repair?.people_changed ?? 0)) : t('repairNone'),
        missing ? (missing === 1 ? t('doneShortOne') : t('doneShort', t.n(missing))) : t('doneComplete'));
    } catch (problem) {
      notify('error', t('repairFailed'), explain(problem));
    } finally {
      setRun(null);
    }
  };

  // -- library ------------------------------------------------------------------------------
  const changed = Boolean(scenario && saved && savedSignature !== signature(scenario));

  /** Keep a roster with the version it was planned from. The server checks it again first. */
  const attach = async (to: OpenSaved, from: Solved) => {
    try {
      const answer = await saveRoster(to.id, to.versionId, from.wards, {
        assignments: from.result.assignments, rotations: from.result.rotations, metadata: { ...from.result.metadata, edited: Boolean(from.edited) }, repair: from.result.repair,
      });
      const stored = { inputId: to.id, versionId: to.versionId, rosterId: answer.roster.id };
      setSolved((now) => (now && now.result === from.result ? { ...now, stored } : now));
      return true;
    } catch (problem) {
      notify('error', t('rosterNotSaved', to.versionNumber), explain(problem));
      return false;
    }
  };
  const save = async (action: (snapshot: Scenario) => Promise<SaveAnswer>) => {
    if (!scenario || saving || run) return;
    const snapshot = scenario;
    // Only a roster made from exactly this input goes with it.
    const roster = solved && !outdated ? solved : null;
    setSaving(true);
    setSaveError(null);
    try {
      const answer = await action(snapshot);
      const next = { id: answer.input.id, name: answer.input.name, versionId: answer.version.id, versionNumber: answer.version.version_number };
      setSaved(next);
      setSavedSignature(signature(snapshot));
      const withRoster = Boolean(roster && roster.stored?.versionId !== next.versionId && await attach(next, roster));
      setSaveOpen(false);
      notify('success', answer.created ? t('savedToast', next.name, next.versionNumber) : withRoster ? t('rosterSavedToast', next.versionNumber) : t('noChanges', next.versionNumber),
        answer.created && withRoster ? t('withRoster') : undefined);
    } catch (problem) {
      setSaveError(explain(problem));
    } finally {
      setSaving(false);
    }
  };
  const opened = (version: OpenedVersion) => {
    const input = version.scenario;
    const stored = version.roster;
    const wards = stored?.ward_ids ?? null;
    setScenario(input);
    setWardIds(wards ?? input.wards.map((ward) => ward.id));
    setCheck(null);
    setCell(null);
    setDialog(false);
    setTrouble(null);
    setView('roster');
    const now = { id: version.input.id, name: version.input.name, versionId: version.version.id, versionNumber: version.version.version_number };
    setSaved(now);
    setSavedSignature(signature(input));
    setSourceFile(version.input.source_filename);
    if (stored?.result) {
      const planned = withWards(input, wards ?? input.wards.map((ward) => ward.id));
      setSolved({ jobId: null, result: stored.result, scenario: planned, signature: signature(planned), wards, edited: Boolean(stored.result.metadata.edited),
        stored: { inputId: now.id, versionId: now.versionId, rosterId: stored.id } });
      setShowChanges(Boolean(stored.result.repair));
    } else setSolved(null);
    notify('success', t('openedToast', now.name, now.versionNumber), stored ? t('openedWithRoster') : undefined);
  };
  const library = (showTemplates: () => void) => (
    <LibraryPane
      t={t} current={saved} onOpened={opened} onTemplates={showTemplates}
      onRenamed={(id, name) => { if (saved?.id === id) setSaved({ ...saved, name }); }}
      // Deleting the open input keeps it on screen, but it is no longer saved.
      onDeleted={(id) => { if (saved?.id === id) { setSaved(null); setSavedSignature(null); setSolved((now) => now && { ...now, stored: undefined }); } }}
    />
  );

  // The views show the result with the input it was made from; before a run, the input as it is now.
  const shown = solved && !outdated ? solved : null;
  const viewScenario = shown?.scenario ?? effective;
  const figures = shown ? kpis(shown.result) : null;
  const problems = check?.errors.length ?? 0;

  let status: string;
  let tone = '';
  if (run) {
    const job = run.job;
    status = !job || job.status === 'queued' ? (job?.position ? t('waitingAhead', job.position) : t('waiting')) : t(run.repair ? 'repairing' : 'planning', job.progress);
  } else if (checking) status = t('statusCheckingRoster');
  else if (!check) status = t('statusChecking');
  else if (!check.valid) { status = t('statusInvalid'); tone = 'is-bad'; }
  else if (outdated) { status = t('statusOutdated'); tone = 'is-warn'; }
  else if (shown) {
    const missing = shown.result.verification.missing_staff;
    status = missing === 1 ? t('doneShortOne') : missing ? t('doneShort', t.n(missing)) : t('doneComplete');
  }
  else status = t('statusReady');
  const canRun = Boolean(check?.valid) && !run;

  const sidebar = (
    <>
      <section>
        <SectionLabel>{t('inputData')}</SectionLabel>
        {!scenario ? (
          <button type="button" className="wfs-source is-empty" disabled={unavailable} onClick={() => setDialog(true)}><Upload size={20} /><strong>{t('chooseData')}</strong><small>{t('chooseDataHint')}</small></button>
        ) : (
          // Same card as the Inventory sidebar: the name opens the data popup, one status line, the meta and save state, then equal buttons below.
          <div className="wfs-source">
            <button type="button" className="wfs-source-name" disabled={Boolean(run)} onClick={() => setDialog(true)} title={`${saved?.name ?? scenario.name} · ${t('replaceData')}`}>{saved?.name ?? scenario.name}</button>
            {check && problems > 0 ? (
              <button type="button" className="wfs-source-status is-bad" onClick={() => setView('rules')}><AlertTriangle size={11} />{problems === 1 ? t('inputProblemOne') : t('inputProblems', problems)}</button>
            ) : check && check.warnings.length > 0 ? (
              <button type="button" className="wfs-source-status is-warn" onClick={() => setView('rules')}><AlertTriangle size={11} />{check.warnings.length === 1 ? t('inputNoteOne') : t('inputNotesCount', check.warnings.length)}</button>
            ) : (
              <span className="wfs-source-status"><Check size={11} />{check ? t('inputReady') : t('loaded')}</span>
            )}
            <small>{t('sourceMeta', t.n(scenario.staff.length), t.n(scenario.wards.length), t.n(scenario.shifts.length))}</small>
            <small className={`wfs-save-state ${changed ? 'is-changed' : saved ? 'is-saved' : 'is-new'}`}>
              {!saved ? t('notSaved') : t(changed ? 'unsavedVersion' : 'savedVersion', saved.versionNumber)}
            </small>
            <div className="wfs-source-actions">
              <button type="button" className="wfs-source-action" disabled={Boolean(run)} onClick={() => setDialog(true)} title={t('replaceData')} aria-label={t('replaceData')}><FolderOpen size={15} /></button>
              <button type="button" className={`wfs-source-action ${!saved || changed ? 'is-attention' : ''}`} disabled={Boolean(run)} onClick={() => { setSaveError(null); setSaveOpen(true); }} title={t('save')} aria-label={t('save')}><Save size={15} /></button>
            </div>
          </div>
        )}
      </section>
      {scenario && (
        <>
          <section>
            <SectionLabel>{t('period')}</SectionLabel>
            <div className="wfs-box">
              <div className="wfs-pair">
                <label className="ops-field"><span>{t('startDate')}</span>
                  <input className="ops-input" type="date" value={scenario.start_date} disabled={Boolean(run)} onChange={(event) => event.target.value && change({ start_date: event.target.value })} />
                </label>
                <label className="ops-field"><span>{t('length')}</span>
                  <select className="ops-select" value={scenario.days} disabled={Boolean(run)} onChange={(event) => change({ days: Number(event.target.value) })}>
                    {scenario.days % 7 !== 0 && <option value={scenario.days}>{t('daysN', scenario.days)}</option>}
                    {Array.from({ length: 12 }, (_, index) => (index + 1) * 7).map((days) => <option key={days} value={days}>{days === 7 ? t('oneWeek') : t('weeksN', days / 7)}</option>)}
                  </select>
                </label>
              </div>
              <p>{t('periodRange', t.day(scenario.start_date, { weekday: 'short', day: 'numeric', month: 'short' }), t.day(addDays(scenario.start_date, scenario.days - 1), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('ruleSet')}</SectionLabel>
            <div className="wfs-box">
              <select className="ops-select" value={scenario.rules.rule_set} disabled={Boolean(run)} aria-label={t('ruleSet')} onChange={(event) => change({ rules: { ...scenario.rules, rule_set: event.target.value as RuleSetId } })}>
                {RULE_SETS.map((id) => <option key={id} value={id}>{t(`ruleSet${id}` as TextKey)}</option>)}
              </select>
              <p>{t('ruleSetHint')}</p>
            </div>
          </section>
          {scenario.wards.length > 1 && (
            <section>
              <SectionLabel>{t('wards')}</SectionLabel>
              <div className="wfs-box">
                {scenario.wards.map((ward) => {
                  const on = wardIds.includes(ward.id);
                  return (
                    <label key={ward.id} className="wfs-check">
                      <input type="checkbox" checked={on} disabled={Boolean(run) || (on && wardIds.length === 1)} onChange={() => setWardIds(on ? wardIds.filter((id) => id !== ward.id) : scenario.wards.map((item) => item.id).filter((id) => id === ward.id || wardIds.includes(id)))} />
                      <span>{ward.name}</span>
                      <small>{scenario.staff.filter((person) => person.home_ward_id === ward.id).length}</small>
                    </label>
                  );
                })}
                <p>{t('wardsHint')}</p>
              </div>
            </section>
          )}
          <section>
            <SectionLabel>{t('goals')}</SectionLabel>
            <div className="wfs-box">
              {GOALS.filter(([key]) => key !== 'rotation' || (effective?.rotations ?? []).length > 0).map(([key, base]) => {
                const value = scenario.goals[key] ?? base;
                return (
                  <label key={key} className="wfs-slider">
                    <span><strong>{t(`goal_${key}` as TextKey)}</strong><b>{t.n(value)}</b></span>
                    <input type="range" min={0} max={Math.max(base * 4, value)} step={Math.max(1, Math.round(base / 10))} value={value} disabled={Boolean(run)} onChange={(event) => setGoal(key, Number(event.target.value))} aria-label={t(`goal_${key}` as TextKey)} />
                  </label>
                );
              })}
              <p>{t('goalsHint')}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('solveTime')}</SectionLabel>
            <div className="wfs-box">
              <select className="ops-select" value={scenario.solver.time_limit_seconds} disabled={Boolean(run)} aria-label={t('solveTime')} onChange={(event) => change({ solver: { ...scenario.solver, time_limit_seconds: Number(event.target.value) } })}>
                {!SOLVE_SECONDS.includes(scenario.solver.time_limit_seconds) && <option value={scenario.solver.time_limit_seconds}>{t('secondsN', t.n(scenario.solver.time_limit_seconds))}</option>}
                {SOLVE_SECONDS.map((seconds) => <option key={seconds} value={seconds}>{seconds >= 120 ? t('minutesN', seconds / 60) : t('secondsN', seconds)}</option>)}
              </select>
            </div>
          </section>
        </>
      )}
    </>
  );

  const runButton = run
    ? <button type="button" className="wfs-run is-stop" disabled={!run.jobId} onClick={() => run.jobId && void cancelJob(run.jobId).catch(() => undefined)}><Square size={14} />{t('stop')}</button>
    : <button type="button" className={`wfs-run ${outdated ? 'is-attention' : ''}`} disabled={!canRun} onClick={() => void start()}><Sparkles size={16} />{t('run')}</button>;

  const kpi = (icon: ReactNode, key: TextKey, value: string, note: string, state: '' | 'good' | 'bad' | 'warn' = '') => (
    <div className={`wfs-kpi ${state ? `is-${state}` : ''}`}>
      <span>{icon}{t(key)}</span><strong>{value}</strong>
      <small>{state === 'good' && <Check size={11} />}{note}</small>
    </div>
  );

  return (
    <>
      <AppShell
        title={t('title')}
        headerActions={environment && <span className="ops-pill is-good">{t(environment)}</span>}
        labels={{ expandSidebar: t('expandSidebar'), collapseSidebar: t('collapseSidebar'), openMenu: t('openMenu'), closeMenu: t('closeMenu'), footerTitle: t('footerTitle'), footerTagline: t('footerTagline') }}
        collapsed={collapsed} onCollapsedChange={setCollapsed} mobileOpen={mobileOpen} onMobileOpenChange={setMobileOpen}
        sidebar={sidebar}
        sidebarFooter={scenario ? (
          <>
            <p className={`wfs-status ${tone}`} role="status">{(run || !check) && <LoaderCircle size={13} className="wfs-spin" />}{status}</p>
            {run?.job && run.job.status !== 'queued' && <div className="wfs-progress"><i style={{ width: `${run.job.progress}%` }} /></div>}
            {runButton}
          </>
        ) : undefined}
        rail={(
          <>
            <button type="button" className="ops-rail-button" onClick={() => setDialog(true)} title={t('chooseData')} aria-label={t('chooseData')}><Hospital size={18} /></button>
            {run ? (
              // While planning, the collapsed sidebar shows what the full one does: progress as a ring with the percentage, and Stop.
              <div className="wfs-rail-progress" role="status" title={status}>
                <button type="button" className="ops-rail-button wfs-rail-stop" disabled={!run.jobId} onClick={() => run.jobId && void cancelJob(run.jobId).catch(() => undefined)} title={`${t('stop')} · ${status}`} aria-label={`${t('stop')} · ${status}`}>
                  {run.job && run.job.status !== 'queued' && (
                    <svg className="wfs-rail-ring" viewBox="0 0 44 44" aria-hidden="true"><rect x="1.5" y="1.5" width="41" height="41" rx="11" pathLength={100} strokeDasharray={`${run.job.progress} 100`} /></svg>
                  )}
                  <Square size={14} />
                </button>
                <small>{run.job && run.job.status !== 'queued' ? `${Math.round(run.job.progress)} %` : <LoaderCircle size={12} className="wfs-spin" />}</small>
              </div>
            ) : (
              <button type="button" className="ops-rail-button is-primary" disabled={!canRun} onClick={() => void start()} title={t('run')} aria-label={t('run')}><Sparkles size={18} /></button>
            )}
          </>
        )}
        belowHeader={scenario && (
          <div className="wfs-tab-row">
            <div className="wfs-views" role="tablist">
              {VIEWS.map(([id, text]) => (
                <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'is-active' : ''} onClick={() => setView(id)}>
                  {t(text)}
                  {id === 'coverage' && figures && figures.missing > 0 && <em className="is-bad">{figures.missing}</em>}
                  {id === 'day' && shown && (shown.result.verification.break_gaps?.length ?? 0) > 0 && <em className="is-bad">{shown.result.verification.break_gaps?.length}</em>}
                  {id === 'rules' && problems > 0 && <em className="is-bad">{problems}</em>}
                </button>
              ))}
            </div>
            <ActionsMenu t={t} canExport={Boolean(shown)} onExport={exportNow} onReset={reset} />
          </div>
        )}
      >
        {unavailable ? (
          <div className="wfs-closed"><ShieldCheck size={30} /><h2>{t('unavailableTitle')}</h2><p>{t('unavailableText')}</p></div>
        ) : !viewScenario ? <EmptyWatermark /> : (
          <div className="wfs-page">
            {figures && (
              <div className="wfs-kpis">
                {kpi(<Gauge size={13} />, 'kpiCover', `${t.n(figures.coverPercent, figures.coverPercent < 100 ? 1 : 0)} %`, t('kpiCoverNote', t.n(figures.required - figures.missing), t.n(figures.required)), figures.missing ? 'bad' : 'good')}
                {kpi(<UserX size={13} />, 'kpiOpen', t.n(figures.missing), t('kpiOpenNote', t.n(figures.belowPreferred)), figures.missing ? 'bad' : '')}
                {kpi(<ShieldCheck size={13} />, 'kpiBreaches', t.n(figures.breaches), figures.openPoints ? t('kpiOpenPoints', t.n(figures.openPoints)) : t('kpiChecked'), figures.breaches ? 'bad' : 'good')}
                {kpi(<Clock3 size={13} />, 'kpiOvertime', t('hoursN', t.n(figures.overtimeHours)), t('kpiOvertimeNote', t.n(figures.peopleOver)))}
                {kpi(<Heart size={13} />, 'kpiWishes', figures.wishesTotal ? `${t.n((100 * figures.wishesMet) / figures.wishesTotal)} %` : '–', figures.wishesTotal ? `${t.n(figures.wishesMet)} / ${t.n(figures.wishesTotal)}` : t('kpiNoWishes'))}
                {kpi(<Scale size={13} />, 'kpiFairness', figures.weekends ? `${figures.weekends.min}–${figures.weekends.max}` : '–', figures.nights ? t('kpiFairnessNote', figures.nights.min, figures.nights.max) : t('kpiNoNights'))}
              </div>
            )}
            {!figures && outdated && solved && (
              <p className="wfs-banner"><CalendarRange size={14} />{t('statusOutdated')}</p>
            )}
            {view === 'roster' && shown?.result.repair && showChanges && (
              <ChangesCard scenario={viewScenario} result={shown.result} dark={dark} onClose={() => setShowChanges(false)} t={t} />
            )}
            {view === 'roster' && (
              <RosterView scenario={viewScenario} result={shown?.result ?? null} dark={dark} t={t}
                onCell={shown && !run ? openCell : undefined} onAbsence={shown && !run ? () => setAbsence(true) : undefined} />
            )}
            {view === 'day' && <DayView scenario={viewScenario} result={shown?.result ?? null} dark={dark} t={t} />}
            {view === 'coverage' && <CoverageView scenario={viewScenario} result={shown?.result ?? null} t={t} />}
            {view === 'rotation' && <RotationView scenario={viewScenario} result={shown?.result ?? null} dark={dark} t={t} />}
            {view === 'fairness' && <FairnessView scenario={viewScenario} result={shown?.result ?? null} t={t} />}
            {view === 'rules' && <RulesView scenario={viewScenario} result={shown?.result ?? null} check={check} ruleSets={ruleSets} t={t} />}
            {shown && view !== 'rules' && shown.result.verification.legal && (
              <p className="wfs-foot"><CheckCircle2 size={12} />{t('checkLegal')}</p>
            )}
          </div>
        )}
      </AppShell>
      {/* Phones and tablets: the sidebar is a slide-in panel, so the status and the main button also stand at the bottom of the screen */}
      {!unavailable && (
        <div className="wfs-mobile-bar">
          {scenario ? (
            <>
              <div>
                <p className={`wfs-status ${tone}`} role="status">{(run || !check) && <LoaderCircle size={13} className="wfs-spin" />}{status}</p>
                {run?.job && run.job.status !== 'queued' && <div className="wfs-progress"><i style={{ width: `${run.job.progress}%` }} /></div>}
              </div>
              {runButton}
            </>
          ) : (
            <button type="button" className="wfs-run" onClick={() => setDialog(true)}><Upload size={16} />{t('chooseData')}</button>
          )}
        </div>
      )}
      {dialog && (
        <InputDialog
          t={t} lang={lang} busy={reading ?? (run ? 'run' : null)} trouble={trouble} library={library}
          onTemplate={(template) => void takeTemplate(template)}
          onDownload={(template) => void downloadTemplate(template, lang).catch((problem) => notify('error', t('downloadTemplate'), explain(problem)))}
          onFile={(file) => void takeFile(file)}
          onClose={() => { setDialog(false); setTrouble(null); }}
        />
      )}
      {cell && shown && (
        <CellDialog scenario={shown.scenario} staffId={cell.staffId} date={cell.date} answer={cell.answer} trouble={cell.trouble} busy={checking || Boolean(run)} dark={dark}
          onChoose={chooseCell} onLock={lockCell} onClose={() => setCell(null)} t={t} />
      )}
      {absence && shown && (
        <AbsenceDialog scenario={shown.scenario} result={shown.result} busy={Boolean(run)} onSubmit={(input) => void reportAbsence(input)} onClose={() => setAbsence(false)} t={t} />
      )}
      {saveOpen && scenario && (
        <SaveDialog
          t={t} current={saved} changed={changed} defaultName={scenario.name} saving={saving} error={saveError} onClose={() => setSaveOpen(false)}
          withRoster={Boolean(shown && (!saved || changed || shown.stored?.versionId !== saved.versionId))}
          onSaveVersion={() => saved && void save((snapshot) => saveVersion(saved.id, snapshot))}
          onSaveNew={(name) => void save((snapshot) => saveNew(name, { ...snapshot, name }, sourceFile))}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} closeLabel={t('close')} />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />
    </>
  );
}
