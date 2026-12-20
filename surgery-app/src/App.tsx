import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle, CalendarCheck, CalendarClock, CalendarRange, CalendarX2, Check, CheckCircle2, Clock3, Download, FileSpreadsheet, FolderOpen, Gauge, Hospital, Hourglass,
  ListChecks, LoaderCircle, MoreHorizontal, RotateCcw, Save, ShieldCheck, Sparkles, Square, Upload, Users,
} from 'lucide-react';
import { AppShell, EmptyWatermark } from '../../app-shared/Shell';
import { SettingsModal } from '../../app-shared/SettingsModal';
import { saveBlob } from '../../app-shared/api';
import { useLang, useStoredFlag, useTheme } from '../../app-shared/hooks';
import { SectionLabel, Toast, type ToastKind, type ToastMessage } from '../../app-shared/ui';
import { ApiError } from '../../app-shared/api';
import {
  applyRoster, cancelJob, checkPlan, downloadTemplate, exportInput, exportPlan, health, importFile, isUnavailable, listRosters, moveOptions, openTemplate, publishPlan, saveNew, savePlan,
  saveVersion, solve, validate,
} from './api';
import { CaseDialog, ChangeDialog, InputDialog } from './Dialogs';
import { useTranslator, type TextKey, type Translator } from './i18n';
import { LibraryPane, SaveDialog, type OpenSaved } from './Library';
import {
  absences, addDays, BALANCED, breachCases, closuresInPeriod, lockCase, moveRow, nameOf, newerRoster, planKey, presetGoals, presetOf, published, rosterBasis, rowsOf, settingsSignature,
  signature, unlinkRoster, type PresetId,
} from './model';
import { DemandDialog, RosterDialog, savedAt } from './Roster';
import type {
  Checked, Goals, Imported, JobStatus, MoveOption, MoveOptions, OpenedVersion, Planning, RosterList, Row, SaveAnswer, Scenario, TemplateInfo, Validation,
} from './types';
import { BedsView, ChangesView, RulesView, ScheduleView, SurgeonsView, WaitingView } from './Views';

type View = 'schedule' | 'waiting' | 'changes' | 'beds' | 'surgeons' | 'rules';
const VIEWS: Array<[View, TextKey]> = [
  ['schedule', 'viewSchedule'], ['waiting', 'viewWaiting'], ['changes', 'viewChanges'], ['beds', 'viewBeds'], ['surgeons', 'viewSurgeons'], ['rules', 'viewRules'],
];
const SOLVE_SECONDS = [5, 10, 20, 30, 60, 120];
const PRESET_IDS: PresetId[] = ['balanced', 'dueDates', 'fullRooms', 'stable'];
// The weights a planner moves by hand; the others follow the preset.
const SLIDERS: Array<[keyof Goals, number]> = [['late_day', 0.5], ['unscheduled', 5], ['overtime_minute', 0.25], ['ward_over_target', 1], ['move_day', 5]];

/** The plan on the page: from a run, perhaps changed by hand since. ``settings`` is the input it was made for, without given dates and locks. */
interface Work { rows: Row[]; settings: string }
interface Run { jobId: string | null; job: JobStatus | null }
/** What the server says about the rows on screen (the plan, or before a run the dates already given) with the input as it is. */
interface Seen { key: string; checked: Checked }
interface MenuItem { icon: ReactNode; text: string; disabled: boolean; run: () => void }

function ActionsMenu({ items, onReset, t }: { items: MenuItem[]; onReset: () => void; t: Translator }) {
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
    <div className="sgs-actions" ref={root}>
      <button className="ops-icon-button" type="button" aria-label={t('actions')} title={t('actions')} aria-haspopup="menu" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}><MoreHorizontal size={18} /></button>
      {open && (
        <div className="sgs-actions-panel" role="menu">
          {items.map((item) => (
            <button key={item.text} type="button" role="menuitem" disabled={item.disabled} onClick={() => { close(); item.run(); }}>{item.icon}{item.text}</button>
          ))}
          <hr />
          <button type="button" role="menuitem" className={`is-danger ${confirm ? 'is-confirm' : ''}`} onClick={() => { if (confirm) { close(); onReset(); } else setConfirm(true); }}><RotateCcw size={15} />{t(confirm ? 'confirmReset' : 'reset')}</button>
          {confirm && <p>{t('resetNote')}</p>}
        </div>
      )}
    </div>
  );
}

// Shows which server the page talks to, like the other module pages: "Local" or "Staging", nothing in production.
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
  const [collapsed, setCollapsed] = useStoredFlag('sgs-sidebar-collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const notify = useCallback((kind: ToastKind, title: string, detail?: string) => setToast({ id: Date.now() + Math.random(), kind, title, detail }), []);
  const explain = useCallback((problem: unknown) => {
    const text = problem instanceof Error ? problem.message : String(problem);
    return /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('connectionFailed') : text;
  }, [t]);

  const [unavailable, setUnavailable] = useState(false);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [check, setCheck] = useState<Validation | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [dialog, setDialog] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [view, setView] = useState<View>('schedule');
  const [openCase, setOpenCase] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ caseId: string; options: MoveOptions | null } | null>(null);
  const [rosterList, setRosterList] = useState<RosterList | null>(null);
  const [rostersFailed, setRostersFailed] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [demandOpen, setDemandOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  // The saved version on screen, its input as saved (to tell unsaved changes), and the plan kept with a version.
  const [saved, setSaved] = useState<OpenSaved | null>(null);
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [keptPlan, setKeptPlan] = useState<{ versionId: string; key: string } | null>(null);
  const [sourceFile, setSourceFile] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // For a run that ends later: the version that is on screen then.
  const savedNow = useRef<{ saved: OpenSaved | null; signature: string | null }>({ saved: null, signature: null });
  savedNow.current = { saved, signature: savedSignature };

  useEffect(() => { health().catch((problem) => { if (isUnavailable(problem)) setUnavailable(true); }); }, []);

  const current = useMemo(() => (scenario ? signature(scenario) : ''), [scenario]);
  const settings = useMemo(() => (scenario ? settingsSignature(scenario) : ''), [scenario]);
  // What the views show: the plan, or before any plan the dates patients already know.
  const rows = useMemo(() => (scenario ? work?.rows ?? published(scenario) : []), [scenario, work]);
  const key = useMemo(() => `${current}|${JSON.stringify(rows)}`, [current, rows]);

  // The input is checked by the server after each change, a moment after the last one.
  useEffect(() => {
    if (!scenario) return;
    setCheck(null);
    let live = true;
    const unreadable = (problem: unknown): Validation => ({ valid: false, schema_version: '', counts: {}, warnings: [],
      errors: [{ severity: 'error', code: 'unreadable', message: explain(problem), entity_type: null, entity_id: null, field: null, details: null }] });
    const timer = window.setTimeout(() => {
      validate(scenario).then((answer) => { if (live) setCheck(answer); }).catch((problem) => { if (live) setCheck(unreadable(problem)); });
    }, 350);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scenario, explain]);

  // The rows on screen are checked against the input as it is, after every change of either: a surgeon marked
  // away shows at once which cases no longer fit, and a case moved by hand shows what that does to the plan.
  const inputValid = Boolean(check?.valid);
  const seenKey = seen?.key;
  useEffect(() => {
    if (!scenario || !inputValid || seenKey === key) return;
    let live = true;
    const timer = window.setTimeout(() => {
      checkPlan(scenario, rows).then((checked) => { if (live) setSeen({ key, checked }); })
        .catch((problem) => { if (live) notify('error', t('connectionFailed'), explain(problem)); });
    }, 120);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scenario, rows, key, inputValid, seenKey, notify, explain, t]);

  // A case being moved by hand: the server says for every session whether it is open for the case, again after each change.
  const movingCase = moving?.caseId ?? null;
  useEffect(() => {
    if (!movingCase || !scenario || !inputValid) return;
    let live = true;
    moveOptions(scenario, rows, movingCase)
      .then((options) => { if (live) setMoving((now) => (now && now.caseId === options.case_id ? { ...now, options } : now)); })
      .catch((problem) => { if (live) { setMoving(null); notify('error', t('connectionFailed'), explain(problem)); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the input and the rows
  }, [movingCase, key, inputValid]);
  useEffect(() => {
    if (!movingCase) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMoving(null); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [movingCase]);

  // ---- The link to Workforce Scheduling ----
  // The rosters saved in the user's Workforce library: read with the input, after a change of the link, and whenever the
  // planner comes back to this page, so a roster saved meanwhile in Workforce is noticed.
  const linkedRoster = scenario?.roster?.roster_id ?? null;
  const hasInput = Boolean(scenario);
  const readRosters = useCallback(() => { listRosters().then((answer) => { setRosterList(answer); setRostersFailed(false); }).catch(() => setRostersFailed(true)); }, []);
  useEffect(() => {
    if (!hasInput) return;
    readRosters();
    window.addEventListener('focus', readRosters);
    return () => window.removeEventListener('focus', readRosters);
  }, [hasInput, linkedRoster, readRosters]);
  // The rows read from a roster depend on the period and on each surgeon's own limit and absences: after a change of
  // those the roster is read again, so a surgeon who is back gets the roster's hours, not the usual ones.
  const applied = useRef<string | null>(null);
  const basis = useMemo(() => (scenario?.roster ? rosterBasis(scenario) : null), [scenario]);
  const planning = Boolean(run);
  useEffect(() => {
    if (!scenario?.roster || basis === null || applied.current === basis || planning) return;
    let live = true;
    const link = scenario.roster;
    const timer = window.setTimeout(() => {
      applyRoster(scenario, link.roster_id, link.ward_id, link.team).then((answer) => {
        if (!live) return;
        applied.current = basis;
        setScenario(answer.scenario);
      }).catch((problem) => {
        if (!live) return;
        applied.current = basis;   // not asked again for the same change
        const gone = problem instanceof ApiError && problem.status === 404;
        notify('warning', t(gone ? 'rosterGone' : 'rosterFailed'), gone ? t('rosterGoneDetail') : explain(problem));
      });
    }, 400);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scenario, basis, planning, notify, explain, t]);
  /** The plan on the page stays: it is checked against the roster's limits at once, and a new run repairs what no longer fits. */
  const linkRoster = async (rosterId: string, wardId: string, team: Array<{ skill_id: string; per_room: number }>) => {
    if (!scenario || linking) return;
    setLinking(true);
    try {
      const { scenario: linked } = await applyRoster(scenario, rosterId, wardId, team);
      applied.current = rosterBasis(linked);
      setScenario(linked);
      setRosterOpen(false);
      notify('success', t('rosterAppliedToast', linked.roster?.name ?? ''), t('rosterAppliedDetail', t.n(linked.roster?.matched.length ?? 0), t.n(linked.surgeons.length)));
    } catch (problem) {
      notify('error', t('rosterFailed'), explain(problem));
    } finally {
      setLinking(false);
    }
  };
  const removeRoster = () => {
    applied.current = null;
    setScenario((now) => (now ? unlinkRoster(now) : now));
    setRosterOpen(false);
    notify('success', t('rosterRemovedToast'), t('rosterRemovedDetail'));
  };

  const take = (answer: Imported, file: string | null = null) => {
    applied.current = answer.scenario.roster ? rosterBasis(answer.scenario) : null;
    setScenario(answer.scenario);
    setWork(null);
    setSeen(null);
    setMoving(null);
    setCheck(null);
    setOpenCase(null);
    setView(answer.errors.length ? 'rules' : 'schedule');
    setDialog(false);
    setTrouble(null);
    setSaved(null);
    setSavedSignature(null);
    setKeptPlan(null);
    setSourceFile(file);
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

  /** Keeps a plan with a saved version. The server checks it against that version first. */
  const attach = async (to: OpenSaved, plan: Row[]) => {
    try {
      await savePlan(to.id, to.versionId, plan);
      setKeptPlan({ versionId: to.versionId, key: planKey(plan) });
      return true;
    } catch (problem) {
      notify('error', t('planNotSavedToast', to.versionNumber), explain(problem));
      return false;
    }
  };

  const change = (part: Partial<Scenario>) => setScenario((now) => (now ? { ...now, ...part } : now));
  const plan = (part: Partial<Planning>) => setScenario((now) => (now ? { ...now, planning: { ...now.planning, ...part } } : now));
  const setGoal = (key: keyof Goals, value: number) => setScenario((now) => (now ? { ...now, goals: { ...now.goals, [key]: value } } : now));

  // A run plans with the dates already given: frozen days and locked cases stay, every other moved date counts against the plan.
  const start = async () => {
    if (!scenario || run) return;
    const planned = scenario;
    setMoving(null);
    setRun({ jobId: null, job: null });
    try {
      const result = await solve(planned, (job) => setRun({ jobId: job.job_id, job }));
      if (!result) { notify('warning', t('cancelledTitle')); return; }
      const next = rowsOf(result.assignments);
      setWork({ rows: next, settings: settingsSignature(planned) });
      setSeen({ key: `${signature(planned)}|${JSON.stringify(next)}`, checked: result });
      // A plan made from a saved version as it is saved goes with that version, as in Workforce Scheduling.
      const open = savedNow.current;
      if (open.saved && open.signature === signature(planned)) void attach(open.saved, next);
      const { summary } = result.verification;
      const changed = result.changes.filter((item) => item.kind !== 'new').length;
      // A waiting list is the normal outcome of a full theatre, not a fault: the plan is valid either way.
      notify('success', summary.waiting ? t('doneWaiting', t.n(summary.scheduled), t.n(summary.cases)) : t('doneComplete', t.n(summary.cases)),
        `${t('doneDetail', t.n(result.metadata.seconds, 1))}${changed ? ` · ${t('doneChanged', t.n(changed))}` : ''}`);
    } catch (problem) {
      notify('error', t('failedTitle'), explain(problem));
    } finally {
      setRun(null);
    }
  };

  const reset = () => {
    applied.current = null;
    setScenario(null); setWork(null); setSeen(null); setMoving(null); setCheck(null); setOpenCase(null);
    setSaved(null); setSavedSignature(null); setKeptPlan(null); setSourceFile(null);
  };

  // ---- The library of saved inputs ----
  const changed = Boolean(scenario && saved && savedSignature !== current);
  const planNow = useMemo(() => (work ? planKey(work.rows) : null), [work]);
  // A plan is kept only with an input that passes the input check; the server says the same.
  const withPlan = Boolean(work && check?.valid);
  const planKept = Boolean(saved && !changed && planNow !== null && keptPlan?.versionId === saved.versionId && keptPlan.key === planNow);
  const save = async (action: (snapshot: Scenario) => Promise<SaveAnswer>) => {
    if (!scenario || saving || run) return;
    const snapshot = scenario;
    const plan = work && check?.valid ? work.rows : null;
    setSaving(true);
    setSaveError(null);
    try {
      const answer = await action(snapshot);
      const next = { id: answer.input.id, name: answer.input.name, versionId: answer.version.id, versionNumber: answer.version.version_number };
      setSaved(next);
      setSavedSignature(signature(snapshot));
      const already = Boolean(plan && keptPlan?.versionId === next.versionId && keptPlan.key === planKey(plan));
      const withIt = Boolean(plan && !already && await attach(next, plan));
      setSaveOpen(false);
      notify('success', answer.created ? t('savedToast', next.name, next.versionNumber) : withIt ? t('planSavedToast', next.versionNumber) : t('noChanges', next.versionNumber),
        answer.created && withIt ? t('withPlan') : undefined);
    } catch (problem) {
      setSaveError(explain(problem));
    } finally {
      setSaving(false);
    }
  };
  const opened = (version: OpenedVersion) => {
    const input = version.scenario;
    const plan = version.plan?.assignments ? rowsOf(version.plan.assignments) : null;
    applied.current = input.roster ? rosterBasis(input) : null;
    setScenario(input);
    setWork(plan ? { rows: plan, settings: settingsSignature(input) } : null);
    setSeen(null);
    setMoving(null);
    setCheck(null);
    setOpenCase(null);
    setView('schedule');
    setDialog(false);
    setTrouble(null);
    const now = { id: version.input.id, name: version.input.name, versionId: version.version.id, versionNumber: version.version.version_number };
    setSaved(now);
    setSavedSignature(signature(input));
    setKeptPlan(plan ? { versionId: now.versionId, key: planKey(plan) } : null);
    setSourceFile(version.input.source_filename);
    notify('success', t('openedToast', now.name, now.versionNumber), plan ? t('openedWithPlan') : undefined);
  };
  const library = (showTemplates: () => void) => (
    <LibraryPane
      t={t} current={saved} onOpened={opened} onTemplates={showTemplates}
      onRenamed={(id, name) => { if (saved?.id === id) setSaved({ ...saved, name }); }}
      // Deleting the open input keeps it on screen, but it is no longer saved.
      onDeleted={(id) => { if (saved?.id === id) { setSaved(null); setSavedSignature(null); setKeptPlan(null); } }}
    />
  );

  const busy = Boolean(run) || publishing || linking;
  const planned = Boolean(work);
  // While the server looks at a change, the views keep the figures from before it.
  const checked: Checked | null = check && !check.valid ? null : seen?.checked ?? null;
  const summary = planned && checked ? checked.verification.summary : null;
  const problems = check?.errors.length ?? 0;
  const knownDates = scenario ? scenario.cases.filter((item) => item.planned).length : 0;
  const breaks = planned && checked ? checked.verification.findings.length : 0;
  const breaches = useMemo(() => (planned ? breachCases(checked) : new Set<string>()), [planned, checked]);
  const changedDates = planned && checked ? checked.changes.filter((item) => item.kind !== 'new').length : 0;
  const firstDates = planned && checked ? checked.changes.length - changedDates : 0;
  // The same count as the Changes view: another day, the same day in another room or session, and dates lost.
  const kinds = useMemo(() => {
    const count = (...which: string[]) => (planned && checked ? checked.changes.filter((item) => which.includes(item.kind)).length : 0);
    return { day: count('day'), place: count('room', 'session'), dropped: count('dropped') };
  }, [planned, checked]);
  const stale = Boolean(work && work.settings !== settings);
  const away = useMemo(() => (scenario ? absences(scenario) : []), [scenario]);
  const closed = useMemo(() => (scenario ? closuresInPeriod(scenario) : []), [scenario]);
  const link = scenario?.roster ?? null;
  const newer = useMemo(() => newerRoster(rosterList?.rosters ?? [], link), [rosterList, link]);
  // The demand follows from the plan and the team of one room, so it needs both, and a plan that fits the input as it is.
  const demandBlock: TextKey | null = !link?.team.length ? 'demandNeedsTeam' : !planned || !checked || stale ? 'demandNeedsPlan' : null;

  // ---- Changes by hand ----
  const edit = (next: Row[]) => setWork((now) => ({ rows: next, settings: now?.settings ?? settings }));
  const startMove = (caseId: string) => { setOpenCase(null); setView('schedule'); setMoving({ caseId, options: null }); };
  const placeCase = (option: MoveOption) => {
    if (!moving) return;
    edit(moveRow(rows, moving.caseId, option));
    notify('success', t('movedToast', moving.caseId));
    setMoving(null);
  };
  const takeOff = (caseId: string) => { edit(moveRow(rows, caseId, null)); setOpenCase(null); notify('success', t('takenOffToast', caseId)); };
  const lock = (caseId: string, locked: boolean) => {
    const place = rows.find((row) => row.case_id === caseId);
    if (locked && !place) return;
    setScenario((now) => (now ? lockCase(now, caseId, locked ? place! : null) : now));
    notify('success', t(locked ? 'lockedToast' : 'unlockedToast', caseId));
  };
  /** The dates of the plan become the dates patients know: the starting point of the next plan. */
  const publish = async () => {
    if (!scenario || !work || busy) return;
    setPublishing(true);
    try {
      const answer = await publishPlan(scenario, work.rows);
      setScenario(answer.scenario);
      if (!stale) setWork({ ...work, settings: settingsSignature(answer.scenario) });
      notify('success', t('publishedToast', t.n(work.rows.length)), t('publishedDetail'));
    } catch (problem) {
      notify('error', t('failedTitle'), explain(problem));
    } finally {
      setPublishing(false);
    }
  };

  const download = (file: Promise<void>) => void file.catch((problem) => notify('error', t('exportFailed'), explain(problem)));
  const exportJson = () => {
    if (!scenario || !checked) return;
    const body = { name: scenario.name, assignments: checked.assignments, changes: checked.changes, released_locks: checked.released_locks, verification: checked.verification };
    saveBlob(new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' }), 'operartis-surgery-plan.json');
  };
  const menu: MenuItem[] = [
    { icon: <FileSpreadsheet size={15} />, text: t('exportPlan'), disabled: !checked, run: () => scenario && download(exportPlan(scenario, rows, lang)) },
    { icon: <FileSpreadsheet size={15} />, text: t('exportInput'), disabled: !check?.valid, run: () => scenario && download(exportInput(scenario, lang)) },
    { icon: <Download size={15} />, text: t('exportJson'), disabled: !checked, run: exportJson },
    ...(link ? [{ icon: <Users size={15} />, text: t('demandButton'), disabled: Boolean(demandBlock), run: () => setDemandOpen(true) }] : []),
  ];

  let status: string;
  let tone = '';
  if (run) {
    const job = run.job;
    status = !job || job.status === 'queued' ? (job?.position ? t('waitingAhead', job.position) : t('waitingToStart')) : t('planning', job.progress);
  } else if (!check) status = t('statusChecking');
  else if (!check.valid) { status = t('statusInvalid'); tone = 'is-bad'; }
  else if (breaks) { status = breaks === 1 ? t('statusBrokenOne') : t('statusBroken', t.n(breaks)); tone = 'is-bad'; }
  else if (stale) { status = t('statusOutdated'); tone = 'is-warn'; }
  else if (summary) status = summary.waiting ? t('doneWaiting', t.n(summary.scheduled), t.n(summary.cases)) : t('doneComplete', t.n(summary.cases));
  else status = t('statusReady');
  const canRun = Boolean(check?.valid) && !busy;
  const runText = t(planned ? 'rerun' : 'run');
  const preset = scenario ? presetOf(scenario.goals) : null;

  const sidebar = (
    <>
      <section>
        <SectionLabel>{t('inputData')}</SectionLabel>
        {!scenario ? (
          <button type="button" className="sgs-source is-empty" disabled={unavailable} onClick={() => setDialog(true)}><Upload size={20} /><strong>{t('chooseData')}</strong><small>{t('chooseDataHint')}</small></button>
        ) : (
          <div className="sgs-source">
            <button type="button" className="sgs-source-name" disabled={busy} onClick={() => setDialog(true)} title={`${saved?.name ?? scenario.name} · ${t('replaceData')}`}>{saved?.name ?? scenario.name}</button>
            {check && problems > 0 ? (
              <button type="button" className="sgs-source-status is-bad" onClick={() => setView('rules')}><AlertTriangle size={11} />{problems === 1 ? t('inputProblemOne') : t('inputProblems', problems)}</button>
            ) : check && check.warnings.length > 0 ? (
              <button type="button" className="sgs-source-status is-warn" onClick={() => setView('rules')}><AlertTriangle size={11} />{check.warnings.length === 1 ? t('inputNoteOne') : t('inputNotesCount', check.warnings.length)}</button>
            ) : (
              <span className="sgs-source-status"><Check size={11} />{check ? t('inputReady') : t('loaded')}</span>
            )}
            <small>{t('sourceMeta', t.n(scenario.cases.length), t.n(scenario.rooms.length), t.n(scenario.surgeons.length))}</small>
            <small className={`sgs-save-state ${!saved ? 'is-new' : changed || (withPlan && !planKept) ? 'is-changed' : 'is-saved'}`}>
              {!saved ? t('notSaved') : changed ? t('unsavedVersion', saved.versionNumber) : withPlan && !planKept ? t('planNotSaved', saved.versionNumber) : t('savedVersion', saved.versionNumber)}
            </small>
            <div className="sgs-source-actions">
              <button type="button" className="sgs-source-action" disabled={busy} onClick={() => setDialog(true)} title={t('replaceData')} aria-label={t('replaceData')}><FolderOpen size={15} /></button>
              <button type="button" className={`sgs-source-action ${!saved || changed || (withPlan && !planKept) ? 'is-attention' : ''}`} disabled={busy} onClick={() => { setSaveError(null); setSaveOpen(true); }} title={t('save')} aria-label={t('save')}><Save size={15} /></button>
            </div>
          </div>
        )}
      </section>
      {scenario && (
        <>
          <section>
            <SectionLabel>{t('period')}</SectionLabel>
            <div className="sgs-box">
              <div className="sgs-pair">
                <label className="ops-field"><span>{t('startDate')}</span>
                  <input className="ops-input" type="date" value={scenario.start_date} disabled={busy} onChange={(event) => event.target.value && change({ start_date: event.target.value })} />
                </label>
                <label className="ops-field"><span>{t('length')}</span>
                  <select className="ops-select" value={scenario.days} disabled={busy} onChange={(event) => change({ days: Number(event.target.value) })}>
                    {scenario.days % 7 !== 0 && <option value={scenario.days}>{t('daysN', scenario.days)}</option>}
                    {Array.from({ length: 8 }, (_, index) => (index + 1) * 7).map((days) => <option key={days} value={days}>{days === 7 ? t('oneWeek') : t('weeksN', days / 7)}</option>)}
                  </select>
                </label>
              </div>
              <p>{t('periodRange', t.day(scenario.start_date, { weekday: 'short', day: 'numeric', month: 'short' }), t.day(addDays(scenario.start_date, scenario.days - 1), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('publishedPlan')}</SectionLabel>
            <div className="sgs-box">
              <label className="ops-field"><span>{t('frozenDays')}</span>
                <select className="ops-select" value={scenario.planning.freeze_days} disabled={busy} onChange={(event) => plan({ freeze_days: Number(event.target.value) })}>
                  {[...new Set([0, 1, 2, 3, 5, 7, 14, scenario.planning.freeze_days])].sort((a, b) => a - b).map((days) => <option key={days} value={days}>{days === 0 ? t('frozenNone') : days === 1 ? t('frozenOne') : t('daysN', days)}</option>)}
                </select>
              </label>
              <p>{knownDates ? t('frozenHint', t.n(knownDates)) : t('frozenHintNone')}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('availability')}</SectionLabel>
            <div className="sgs-box">
              <p>{t('availabilityCount', t.n(away.length), t.n(closed.length))}</p>
              <button type="button" className="sgs-button" disabled={busy} onClick={() => setReporting(true)}><CalendarX2 size={14} />{t('reportChange')}</button>
            </div>
          </section>
          {(link || rosterList?.workforce_open) && (
            <section>
              <SectionLabel>{t('roster')}</SectionLabel>
              {link ? (
                <div className="sgs-box sgs-roster">
                  <strong title={link.name}>{link.name}</strong>
                  <p>{t('rosterVersion', link.version_number, savedAt(link.saved_at, t))}</p>
                  <p>
                    {t('rosterWardLine', link.ward_name ?? link.ward_id)}
                    {' · '}
                    {link.first_day && link.last_day
                      ? t('rosterCovers', t.day(link.first_day, { day: 'numeric', month: 'short' }), t.day(link.last_day, { day: 'numeric', month: 'short' })) : t('rosterCoversNone')}
                  </p>
                  <p>{link.team.length ? t('rosterTeamLine', link.team.map((role) => `${role.per_room} × ${role.name ?? role.skill_id}`).join(', ')) : t('rosterNoTeam')}</p>
                  <p className={link.unmatched.length ? 'is-warn' : ''}>{t('rosterMatched', t.n(link.matched.length), t.n(scenario.surgeons.length))}</p>
                  {link.unmatched.length > 0 && (
                    <p className="is-warn">{t('rosterUnmatched', link.unmatched.map((id) => nameOf(scenario.surgeons.find((item) => item.id === id), id)).join(', '))}</p>
                  )}
                  <button type="button" className="sgs-button" disabled={busy} onClick={() => setRosterOpen(true)}><Users size={14} />{t('rosterOther')}</button>
                  <button type="button" className="sgs-button" disabled={busy || Boolean(demandBlock)} title={demandBlock ? t(demandBlock) : undefined} onClick={() => setDemandOpen(true)}>
                    <CalendarCheck size={14} />{t('demandButton')}
                  </button>
                </div>
              ) : (
                <div className="sgs-box">
                  <p>{t('rosterHint')}</p>
                  <button type="button" className="sgs-button" disabled={busy} onClick={() => setRosterOpen(true)}><Users size={14} />{t('rosterChoose')}</button>
                </div>
              )}
            </section>
          )}
          <section>
            <SectionLabel>{t('reserves')}</SectionLabel>
            <div className="sgs-box">
              <label className="sgs-slider">
                <span><strong>{t('safetyLevel')}</strong><b>{t.n(scenario.planning.safety_level, 2)}</b></span>
                <input type="range" min={0} max={Math.max(2, scenario.planning.safety_level)} step={0.25} value={scenario.planning.safety_level} disabled={busy} onChange={(event) => plan({ safety_level: Number(event.target.value) })} aria-label={t('safetyLevel')} />
              </label>
              <p>{t('safetyHint')}</p>
              <label className="sgs-slider">
                <span><strong>{t('wardTarget')}</strong><b>{t.n(100 * scenario.planning.ward_target)} %</b></span>
                <input type="range" min={50} max={100} step={5} value={Math.round(100 * scenario.planning.ward_target)} disabled={busy} onChange={(event) => plan({ ward_target: Number(event.target.value) / 100 })} aria-label={t('wardTarget')} />
              </label>
              <p>{t('wardTargetHint')}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('priorities')}</SectionLabel>
            <div className="sgs-box">
              <select className="ops-select" value={preset ?? 'custom'} disabled={busy} aria-label={t('priorities')} onChange={(event) => event.target.value !== 'custom' && change({ goals: presetGoals(event.target.value as PresetId) })}>
                {PRESET_IDS.map((id) => <option key={id} value={id}>{t(`preset_${id}` as TextKey)}</option>)}
                {!preset && <option value="custom">{t('presetCustom')}</option>}
              </select>
              {SLIDERS.map(([key, step]) => {
                const value = scenario.goals[key];
                return (
                  <label key={key} className="sgs-slider">
                    <span><strong>{t(`goal_${key}` as TextKey)}</strong><b>{t.n(value, step < 1 ? 2 : 0)}</b></span>
                    <input type="range" min={0} max={Math.max(BALANCED[key] * 4, value)} step={step} value={value} disabled={busy} onChange={(event) => setGoal(key, Number(event.target.value))} aria-label={t(`goal_${key}` as TextKey)} />
                  </label>
                );
              })}
              <p>{t('prioritiesHint')}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('solveTime')}</SectionLabel>
            <div className="sgs-box">
              <select className="ops-select" value={scenario.solver.time_limit_seconds} disabled={busy} aria-label={t('solveTime')} onChange={(event) => change({ solver: { ...scenario.solver, time_limit_seconds: Number(event.target.value) } })}>
                {!SOLVE_SECONDS.includes(scenario.solver.time_limit_seconds) && <option value={scenario.solver.time_limit_seconds}>{t('secondsN', t.n(scenario.solver.time_limit_seconds))}</option>}
                {SOLVE_SECONDS.map((seconds) => <option key={seconds} value={seconds}>{seconds >= 120 ? t('minutesN', seconds / 60) : t('secondsN', seconds)}</option>)}
              </select>
            </div>
          </section>
        </>
      )}
    </>
  );

  const stop = () => run?.jobId && void cancelJob(run.jobId).catch(() => undefined);
  const runButton = run
    ? <button type="button" className="sgs-run is-stop" disabled={!run.jobId} onClick={stop}><Square size={14} />{t('stop')}</button>
    : <button type="button" className={`sgs-run ${stale || breaks ? 'is-attention' : ''}`} disabled={!canRun} onClick={() => void start()}><Sparkles size={16} />{runText}</button>;
  const again = <button type="button" className="sgs-button" disabled={!canRun} onClick={() => void start()}><Sparkles size={14} />{t('rerun')}</button>;

  const kpi = (icon: ReactNode, key: TextKey, value: string, note: string, state: '' | 'good' | 'bad' | 'warn' = '') => (
    <div className={`sgs-kpi ${state ? `is-${state}` : ''}`}>
      <span>{icon}{t(key)}</span><strong>{value}</strong>
      <small>{state === 'good' && <Check size={11} />}{note}</small>
    </div>
  );
  const overtimeSessions = summary && checked ? checked.verification.sessions.filter((item) => item.overtime_minutes > 0).length : 0;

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
            <p className={`sgs-status ${tone}`} role="status">{(run || !check) && <LoaderCircle size={13} className="sgs-spin" />}{status}</p>
            {run?.job && run.job.status !== 'queued' && <div className="sgs-progress"><i style={{ width: `${run.job.progress}%` }} /></div>}
            {runButton}
          </>
        ) : undefined}
        rail={(
          <>
            <button type="button" className="ops-rail-button" onClick={() => setDialog(true)} title={t('chooseData')} aria-label={t('chooseData')}><Hospital size={18} /></button>
            {run ? (
              // While planning, the collapsed sidebar shows what the full one does: progress as a ring with the percentage, and Stop.
              <div className="sgs-rail-progress" role="status" title={status}>
                <button type="button" className="ops-rail-button sgs-rail-stop" disabled={!run.jobId} onClick={stop} title={`${t('stop')} · ${status}`} aria-label={`${t('stop')} · ${status}`}>
                  {run.job && run.job.status !== 'queued' && (
                    <svg className="sgs-rail-ring" viewBox="0 0 44 44" aria-hidden="true"><rect x="1.5" y="1.5" width="41" height="41" rx="11" pathLength={100} strokeDasharray={`${run.job.progress} 100`} /></svg>
                  )}
                  <Square size={14} />
                </button>
                <small>{run.job && run.job.status !== 'queued' ? `${Math.round(run.job.progress)} %` : <LoaderCircle size={12} className="sgs-spin" />}</small>
              </div>
            ) : (
              <button type="button" className="ops-rail-button is-primary" disabled={!canRun} onClick={() => void start()} title={runText} aria-label={runText}><Sparkles size={18} /></button>
            )}
          </>
        )}
        belowHeader={scenario && (
          <div className="sgs-tab-row">
            <div className="sgs-views" role="tablist">
              {VIEWS.map(([id, text]) => (
                <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'is-active' : ''} onClick={() => setView(id)}>
                  {t(text)}
                  {id === 'waiting' && summary && summary.waiting > 0 && <em>{summary.waiting}</em>}
                  {id === 'changes' && changedDates > 0 && <em>{changedDates}</em>}
                  {id === 'rules' && (problems > 0 || breaks > 0) && <em className="is-bad">{problems || breaks}</em>}
                </button>
              ))}
            </div>
            <ActionsMenu t={t} items={menu} onReset={reset} />
          </div>
        )}
      >
        {unavailable ? (
          <div className="sgs-closed"><ShieldCheck size={30} /><h2>{t('unavailableTitle')}</h2><p>{t('unavailableText')}</p></div>
        ) : !scenario ? <EmptyWatermark /> : (
          <div className="sgs-page">
            {summary && (
              <div className="sgs-kpis">
                {kpi(<ListChecks size={13} />, 'kpiScheduled', t.n(summary.scheduled), t('kpiScheduledNote', t.n(summary.cases)), summary.waiting ? '' : 'good')}
                {kpi(<Hourglass size={13} />, 'kpiWaiting', t.n(summary.waiting), summary.waiting ? t('kpiWaitingNote', t.n(summary.cases ? (100 * summary.waiting) / summary.cases : 0)) : t('kpiWaitingNone'), summary.waiting ? 'warn' : 'good')}
                {kpi(<CalendarClock size={13} />, 'kpiMissed', t.n(summary.missed_due_dates), summary.missed_due_dates ? t('kpiMissedNote', t.n(summary.missed_due_dates_most_urgent)) : t('kpiMissedNone'), summary.missed_due_dates_most_urgent ? 'bad' : summary.missed_due_dates ? 'warn' : 'good')}
                {kpi(<Gauge size={13} />, 'kpiRoomUse', `${t.n(summary.room_use_percent, 1)} %`, t('kpiRoomUseNote'))}
                {kpi(<Clock3 size={13} />, 'kpiOvertime', t('minutesShort', t.n(summary.planned_overtime_minutes)), overtimeSessions === 1 ? t('kpiOvertimeOne') : t('kpiOvertimeNote', t.n(overtimeSessions)))}
                {kpi(<CalendarRange size={13} />, 'kpiMoved', t.n(changedDates), knownDates ? t('kpiMovedNote', t.n(kinds.day), t.n(kinds.place), t.n(kinds.dropped)) : t('kpiMovedNone'),
                  kinds.dropped ? 'bad' : changedDates ? 'warn' : knownDates ? 'good' : '')}
              </div>
            )}
            {!planned && check?.valid && (
              <p className="sgs-banner"><CalendarRange size={14} /><span>{knownDates ? t('beforeRunPublished', t.n(knownDates)) : t('beforeRun')}</span></p>
            )}
            {link && newer && (
              <p className="sgs-banner is-plain" role="status">
                <Users size={14} /><span>{t('rosterNewer', newer.version_number, savedAt(newer.saved_at, t))}</span>
                <button type="button" className="sgs-button is-primary" disabled={busy} onClick={() => void linkRoster(newer.roster_id, link.ward_id, link.team)}>{t('rosterUseNewer')}</button>
              </p>
            )}
            {/* What the plan needs next: repair after a change of the input, a new run after a change of settings, or its dates marked as given. */}
            {breaks > 0 && (
              <p className="sgs-banner is-bad" role="alert">
                <AlertTriangle size={14} /><span>{breaks === 1 ? t('bannerBrokenOne') : t('bannerBroken', t.n(breaks))}</span>
                {view !== 'rules' && <button type="button" className="sgs-button" onClick={() => setView('rules')}>{t('showRules')}</button>}{again}
              </p>
            )}
            {stale && !breaks && <p className="sgs-banner"><AlertTriangle size={14} /><span>{t('bannerStale')}</span>{again}</p>}
            {planned && checked && !breaks && changedDates + firstDates > 0 && (
              <p className="sgs-banner is-plain">
                <CalendarCheck size={14} />
                <span>
                  {changedDates > 0 && (changedDates === 1 ? t('bannerChangedOne') : t('bannerChanged', t.n(changedDates)))}
                  {changedDates > 0 && firstDates > 0 && ' '}
                  {firstDates > 0 && (firstDates === 1 ? t('bannerFreshOne') : t('bannerFresh', t.n(firstDates)))}
                </span>
                {view !== 'changes' && <button type="button" className="sgs-button" onClick={() => setView('changes')}>{t('showChanges')}</button>}
                <button type="button" className="sgs-button is-primary" disabled={busy || !check?.valid || seen?.key !== key} title={t('publishTitle')} onClick={() => void publish()}><CalendarCheck size={14} />{t('publish')}</button>
              </p>
            )}
            {view === 'schedule' && (
              <ScheduleView scenario={scenario} checked={checked} check={check} breaches={breaches} dark={dark} onCase={setOpenCase} t={t}
                move={moving ? { ...moving, onPlace: placeCase, onCancel: () => setMoving(null) } : null} />
            )}
            {view === 'waiting' && <WaitingView scenario={scenario} checked={checked} planned={planned} check={check} dark={dark} onCase={setOpenCase} t={t} />}
            {view === 'changes' && <ChangesView scenario={scenario} checked={checked} check={check} dark={dark} onCase={setOpenCase} t={t} />}
            {view === 'beds' && <BedsView scenario={scenario} checked={checked} check={check} t={t} />}
            {view === 'surgeons' && <SurgeonsView scenario={scenario} checked={checked} check={check} t={t} />}
            {view === 'rules' && <RulesView scenario={scenario} checked={checked} planned={planned} check={check} t={t} />}
            {planned && checked && view !== 'rules' && checked.verification.valid && (
              <p className="sgs-foot"><CheckCircle2 size={12} />{t('checkValid')}</p>
            )}
          </div>
        )}
      </AppShell>
      {dialog && (
        <InputDialog
          t={t} lang={lang} busy={reading ?? (run ? 'run' : null)} trouble={trouble} library={library}
          onTemplate={(template) => void takeTemplate(template)}
          onDownload={(template) => void downloadTemplate(template, lang).catch((problem) => notify('error', t('downloadTemplate'), explain(problem)))}
          onFile={(file) => void takeFile(file)}
          onClose={() => { setDialog(false); setTrouble(null); }}
        />
      )}
      {openCase && scenario && (
        <CaseDialog
          scenario={scenario} caseId={openCase} placed={checked?.assignments.find((item) => item.case_id === openCase) ?? null} dark={dark} onClose={() => setOpenCase(null)} t={t}
          actions={checked && !busy ? { broken: breaches.has(openCase), onMove: () => startMove(openCase), onTakeOff: () => takeOff(openCase), onLock: (locked) => lock(openCase, locked) } : null}
        />
      )}
      {reporting && scenario && <ChangeDialog scenario={scenario} onChange={setScenario} onClose={() => setReporting(false)} t={t} />}
      {rosterOpen && scenario && (
        <RosterDialog scenario={scenario} list={rosterList} failed={rostersFailed} busy={busy} explain={explain} t={t}
          onUse={(rosterId, wardId, team) => void linkRoster(rosterId, wardId, team)} onRemove={removeRoster} onClose={() => setRosterOpen(false)} />
      )}
      {saveOpen && scenario && (
        <SaveDialog
          t={t} current={saved} changed={changed} defaultName={scenario.name} saving={saving} error={saveError} withPlan={withPlan} planKept={planKept}
          onClose={() => setSaveOpen(false)}
          onSaveVersion={() => saved && void save((snapshot) => saveVersion(saved.id, snapshot))}
          onSaveNew={(name) => void save((snapshot) => saveNew(name, { ...snapshot, name }, sourceFile))}
        />
      )}
      {demandOpen && scenario && work && <DemandDialog scenario={scenario} rows={work.rows} explain={explain} onClose={() => setDemandOpen(false)} t={t} />}
      <Toast toast={toast} onClose={() => setToast(null)} closeLabel={t('close')} />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />
    </>
  );
}
