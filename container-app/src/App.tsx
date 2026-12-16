import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, Boxes, Check, ChevronLeft, ChevronRight, Download, FolderOpen, LoaderCircle, MoreHorizontal, Move, Pause, PencilLine, Play, RotateCcw, Save, Search, Snowflake, Sparkles, Square, TriangleAlert, Upload } from 'lucide-react';
import { SettingsModal } from '../../app-shared/SettingsModal';
import { AppShell, EmptyWatermark } from '../../app-shared/Shell';
import { useLang, useStoredFlag, useTheme } from '../../app-shared/hooks';
import { SectionLabel, Segmented, Toast, type ToastKind, type ToastMessage } from '../../app-shared/ui';
import { attachResult, cancelJob, checkLayout, downloadTemplate, exportResult, exportSaved, importFile, ImportError, keepLayout, listContainers, openTemplate, saveNew, saveVersion, solve } from './api';
import { LoadDiagram } from './Diagram';
import { ContainerDialog, GoodsDialog, InputDialog, type ImportTrouble } from './Dialogs';
import { EditPanel } from './Editor';
import { LibraryPane, SaveDialog, type OpenSaved } from './Library';
import { BaysView, PlanView, VehicleArt } from './FlatViews';
import { useTranslator, vehicleName, type TextKey, type Translator } from './i18n';
import { bays as cutBays, colours, freeSpot, millimetres, moved, notLoaded, signature, spotRules, steps as loadSteps, turns, unitsPerContainer, type ColourMode } from './model';
import type { CameraView } from './Scene3D';
import { DEFAULT_SETTINGS, type BoxPlace, type Container, type Item, type LayoutCheck, type Load, type LoadPlan, type OpenedVersion, type Result, type SaveAnswer, type Settings } from './types';

// Three.js is large; it loads with the first 3D view.
const Scene3D = lazy(() => import('./Scene3D'));

type View = CameraView | 'plan' | 'bays';
const VIEWS: Array<[View, TextKey]> = [['3d', 'view3d'], ['side', 'viewSide'], ['top', 'viewTop'], ['plan', 'viewPlan'], ['bays', 'viewBays']];

/** A result on screen; `stored` says where it is kept in the library, so it can be exported after its job has expired. */
interface Solved { jobId: string | null; result: Result; plan: LoadPlan; signature: string; stored?: { planId: string; versionId: string; resultId: string } }
interface Run { jobId: string | null; progress: number; waiting: boolean }
/** Every container's boxes as moved so far, the earlier states for undo, and the box being moved. */
interface Draft { loads: BoxPlace[][]; history: BoxPlace[][][]; picked: number | null }

function ActionsMenu({ canExport, onExport, onReset, t }: { canExport: boolean; onExport: () => void; onReset: () => void; t: Translator }) {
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
    <div className="cnt-actions" ref={root}>
      <button className="ops-icon-button" type="button" aria-label={t('actions')} title={t('actions')} aria-haspopup="menu" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}><MoreHorizontal size={18} /></button>
      {open && (
        <div className="cnt-actions-panel" role="menu">
          <button type="button" role="menuitem" disabled={!canExport} onClick={() => { close(); onExport(); }}><Download size={15} />{t('export')}</button>
          <hr />
          <button type="button" role="menuitem" className={`is-danger ${confirm ? 'is-confirm' : ''}`} onClick={() => { if (confirm) { close(); onReset(); } else setConfirm(true); }}><RotateCcw size={15} />{t(confirm ? 'confirmReset' : 'reset')}</button>
          {confirm && <p>{t('resetNote')}</p>}
        </div>
      )}
    </div>
  );
}

function Switch({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="cnt-switch">
      <span><strong>{label}</strong><small>{hint}</small></span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

/** Axle loads at departure and after each stop, or the centre of gravity of a container. */
function WeightCard({ load, container, settings, t }: { load: Load; container: Container; settings: Settings; t: Translator }) {
  const checked = settings.weight_rules;
  const metres = (value: number) => t.n(value / 1000, 2);
  const highest = Math.max(0, ...load.stages.flatMap((stage) => stage.axles.map((axle) => axle.load_kg / axle.limit_kg)));
  const state = !checked ? null : !load.weight_rules_met ? 'bad' : highest > 0.95 ? 'warn' : 'good';
  const hasAxles = load.stages[0]?.axles.length > 0;
  const length = container.length_cm * 10;
  const offset = load.centre_across_mm === null ? 0 : (load.centre_across_mm - container.width_cm * 5) / 10;
  return (
    <section className="ops-card cnt-weight">
      <header>
        <h2>{t(hasAxles ? 'axleLoads' : 'centreOfGravity')}</h2>
        {state && <span className={`ops-pill is-${state}`}>{state === 'good' ? <Check size={11} /> : <TriangleAlert size={11} />}{t(state === 'bad' ? 'overLimit' : state === 'warn' ? 'nearLimit' : 'withinLimits')}</span>}
        <small>{t('atDeparture')}</small>
      </header>
      {hasAxles ? (
        <>
          {load.stages[0].axles.map((axle) => {
            const share = axle.load_kg / axle.limit_kg;
            return (
              <div key={axle.key} className={`cnt-axle ${share > 1.0001 ? 'is-bad' : ''}`}>
                <span>{t(`axle_${axle.key}`)}</span><b>{t.n(axle.load_kg)} <em>/ {t.n(axle.limit_kg)} kg</em></b>
                <i><u style={{ width: `${Math.min(100, share * 100)}%` }} /></i>
              </div>
            );
          })}
          {load.stages.length > 1 && (
            <table className="cnt-stages">
              <thead><tr><th />{load.stages.map((stage) => <th key={stage.after_stop}>{stage.after_stop ? t('afterStop', stage.after_stop) : t('depart')}</th>)}</tr></thead>
              <tbody>
                {load.stages[0].axles.map((axle, row) => (
                  <tr key={axle.key}><th>{t(`axle_${axle.key}`)}</th>{load.stages.map((stage) => {
                    const share = stage.axles[row].load_kg / stage.axles[row].limit_kg;
                    return <td key={stage.after_stop}><span className={share > 1.0001 ? 'is-bad' : share > 0.95 ? 'is-warn' : 'is-good'}>{t.n(share * 100)} %</span></td>;
                  })}</tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      ) : (
        <div className="cnt-centre" aria-hidden="true">
          {load.centre_range_mm && <i style={{ left: `${(100 * load.centre_range_mm[0]) / length}%`, width: `${(100 * (load.centre_range_mm[1] - load.centre_range_mm[0])) / length}%` }} />}
          {load.centre_mm !== null && <b className={load.weight_rules_met ? '' : 'is-bad'} style={{ left: `${(100 * load.centre_mm) / length}%` }} />}
          <span>{t('frontWall')}</span><span>{t('doors')}</span>
        </div>
      )}
      <ul>
        {load.centre_mm !== null && <li>{hasAxles ? `${t('centreOfGravity')}: ` : ''}{t('centreText', metres(load.centre_mm))}</li>}
        {load.centre_range_mm && !hasAxles && <li>{t('centreAllowed', metres(load.centre_range_mm[0]), metres(load.centre_range_mm[1]))}</li>}
        {load.centre_across_mm !== null && <li>{Math.abs(offset) < 1 ? t('acrossMiddle') : t(offset > 0 ? 'acrossLeft' : 'acrossRight', t.n(Math.abs(offset)))}</li>}
        {!checked && <li>{t('notChecked')}</li>}
        {load.front_gap_mm > 0 && <li className="is-note">{t('frontGap', metres(load.front_gap_mm))}</li>}
        {!load.loading_path_clear && <li className="is-note">{t('pathBlocked')}</li>}
        {load.temperature && load.temperature !== 'ambient' && <li><Snowflake size={12} />{t('loadTemperature', t(`temp_${load.temperature}`))}</li>}
        {load.dangerous_goods && load.dangerous_goods.length > 0 && <li className="is-note">{t('loadHazards', load.dangerous_goods.join(', '))}</li>}
      </ul>
      {checked && <LoadDiagram container={container} settings={settings} load={load} t={t} />}
    </section>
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
  const t = useTranslator(lang);
  const [collapsed, setCollapsed] = useStoredFlag('cnt-sidebar-collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // "Setting" in the account menu (operartis-auth-ui.js) asks the page to open its settings popup
  useEffect(() => {
    const open = () => setSettingsOpen(true);
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const notify = useCallback((kind: ToastKind, title: string, detail?: string) => setToast({ id: Date.now() + Math.random(), kind, title, detail }), []);

  const [standards, setStandards] = useState<Container[]>([]);
  const [plan, setPlan] = useState<LoadPlan | null>(null);
  const [solved, setSolved] = useState<Solved | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  // Boxes moved by hand: a draft of every container, checked by the server after each change.
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftCheck, setDraftCheck] = useState<LayoutCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const [stepCm, setStepCm] = useState(10);
  const [dialog, setDialog] = useState<'input' | 'goods' | 'container' | 'save' | null>(null);
  const [reading, setReading] = useState(false);
  const [trouble, setTrouble] = useState<ImportTrouble | null>(null);
  // The saved version on screen, and its goods as saved, to tell unsaved changes.
  const [saved, setSaved] = useState<OpenSaved | null>(null);
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [sourceFile, setSourceFile] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [view, setView] = useState<View>('3d');
  const [number, setNumber] = useState(1);
  const [colourMode, setColourMode] = useState<ColourMode>('stop');
  const [selected, setSelected] = useState<string | null>(null);
  const [bay, setBay] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [tab, setTab] = useState<'all' | 'here' | 'left'>('all');
  const [query, setQuery] = useState('');

  const explain = useCallback((problem: unknown) => {
    const text = problem instanceof Error ? problem.message : String(problem);
    return /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('connectionFailed') : text;
  }, [t]);

  // The popups need the standard containers; they are asked for when first needed, after sign-in.
  useEffect(() => {
    if (!dialog || standards.length) return;
    listContainers().then(setStandards).catch((problem) => notify('error', t('connectionFailed'), explain(problem)));
  }, [dialog, standards.length, notify, explain, t]);

  // While boxes are moved by hand, the figures come from the last check of the draft.
  const result = (draft && draftCheck?.result) || (solved?.result ?? null);
  const load = result?.containers[number - 1] ?? null;
  const outdated = Boolean(solved && plan && solved.signature !== signature(plan));
  // What is drawn belongs to the plan that was solved, not to changes made since.
  const container = (load || draft ? solved?.plan.container : plan?.container) ?? null;
  const drawnItems = useMemo(() => ((load || draft) && solved ? solved.plan.items : plan?.items ?? []), [load, draft, solved, plan]);
  const itemMap = useMemo(() => new Map(drawnItems.map((item) => [item.id, item])), [drawnItems]);
  const palette = useMemo(() => colours(drawnItems, colourMode), [drawnItems, colourMode]);
  const steps = useMemo(() => loadSteps(load), [load]);
  const bayList = useMemo(() => (container ? cutBays(load, millimetres(container), itemMap) : []), [load, container, itemMap]);
  const perContainer = useMemo(() => unitsPerContainer(result), [result]);
  const placements = useMemo(
    () => (draft ? (draft.loads[number - 1] ?? []).map((box) => ({ ...box, stop: itemMap.get(box.item_id)?.stop ?? 1 })) : load?.placements ?? []),
    [draft, number, itemMap, load],
  );
  const stepNow = steps.findIndex((step) => step.to >= shown) + 1;

  useEffect(() => { setShown(placements.length); setPlaying(false); setBay(null); }, [placements]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setShown((now) => {
        const next = steps.find((step) => step.to > now)?.to ?? placements.length;
        if (next >= placements.length) setPlaying(false);
        return next;
      });
    }, Math.max(160, Math.min(600, 14000 / Math.max(1, steps.length))));
    return () => window.clearInterval(timer);
  }, [playing, steps, placements.length]);

  const start = (next: LoadPlan) => {
    setPlan(next);
    setSolved(null);
    setNumber(1);
    setSelected(null);
    setTab('all');
    setColourMode(new Set(next.items.map((item) => item.stop)).size > 1 ? 'stop' : 'item');
    setDialog(null);
    setTrouble(null);
    setSaved(null);
    setSavedSignature(null);
    setSourceFile(null);
  };
  const fallback =async () => plan?.container ?? (standards.length ? standards : await listContainers()).find((one) => one.id === '40hc')!;

  const takeTemplate = async () => {
    setReading(true);
    try { start(await openTemplate(lang)); } catch (problem) { notify('error', t('importFailed'), explain(problem)); } finally { setReading(false); }
  };
  const takeFile = async (file: File) => {
    setReading(true);
    setTrouble(null);
    try {
      const read = await importFile(file);
      start({ name: file.name.replace(/\.\w+$/, '').slice(0, 120) || t('goods'), container: read.container ?? await fallback(), items: read.items, settings: plan?.settings ?? DEFAULT_SETTINGS });
      setSourceFile(file.name.slice(0, 255));
    } catch (problem) {
      setTrouble(problem instanceof ImportError ? { code: problem.code, message: problem.message, rows: problem.rows } : { code: '', message: explain(problem), rows: [] });
    } finally {
      setReading(false);
    }
  };
  const takeEmpty = async () => {
    try {
      const next = await fallback();
      start({ name: t('tabManual'), container: next, items: [], settings: plan?.settings ?? DEFAULT_SETTINGS });
      setDialog('goods');
    } catch (problem) { notify('error', t('connectionFailed'), explain(problem)); }
  };

  // ---- Library ----
  const changed = Boolean(plan && saved && savedSignature !== signature(plan));

  /** Keep a verified result with the version it was computed from; returns where it is stored. */
  const attach = async (to: OpenSaved, jobId: string) => {
    try {
      const answer = await attachResult(to.id, to.versionId, jobId);
      setSolved((now) => (now && now.jobId === jobId ? { ...now, stored: { planId: to.id, versionId: to.versionId, resultId: answer.result.id } } : now));
      return true;
    } catch (problem) {
      notify('error', t('resultNotSaved', to.versionNumber), explain(problem));
      return false;
    }
  };
  const afterSave = async (answer: SaveAnswer, snapshot: LoadPlan) => {
    const next = { id: answer.plan.id, name: answer.plan.name, versionId: answer.version.id, versionNumber: answer.version.version_number };
    setSaved(next);
    setSavedSignature(signature(snapshot));
    setPlan((now) => now && { ...now, name: answer.plan.name });
    // A result belongs to a version only if it was computed from exactly these goods.
    const withResult = Boolean(solved?.jobId && solved.signature === signature(snapshot) && await attach(next, solved.jobId));
    setDialog(null);
    notify('success', answer.created ? t('savedToast', answer.plan.name, answer.version.version_number) : t('noChanges', answer.version.version_number), withResult ? t('withResult') : undefined);
  };
  const save = async (action: (snapshot: LoadPlan) => Promise<SaveAnswer>) => {
    if (!plan || saving || run) return;
    const snapshot = plan;
    setSaving(true);
    setSaveError(null);
    try { await afterSave(await action(snapshot), snapshot); } catch (problem) { setSaveError(explain(problem)); } finally { setSaving(false); }
  };
  const opened = (version: OpenedVersion) => {
    const input = version.input;
    start(input);
    const now = { id: version.plan.id, name: version.plan.name, versionId: version.version.id, versionNumber: version.version.version_number };
    setSaved(now);
    setSavedSignature(signature(input));
    setSourceFile(version.plan.source_filename);
    const stored = version.result;
    if (stored?.result) setSolved({ jobId: stored.job_id, result: stored.result, plan: input, signature: signature(input), stored: { planId: now.id, versionId: now.versionId, resultId: stored.id } });
    notify('success', t('openedToast', now.name, now.versionNumber), stored ? t('openedWithResult') : undefined);
  };
  const library = (showTemplates: () => void) => (
    <LibraryPane
      t={t} current={saved} onOpened={opened} onTemplates={showTemplates}
      onRenamed={(id, name) => { if (saved?.id === id) { setSaved({ ...saved, name }); setPlan((now) => now && { ...now, name }); } }}
      // Deleting the open plan keeps its goods on screen, but they are no longer saved.
      onDeleted={(id) => { if (saved?.id === id) { setSaved(null); setSavedSignature(null); setSolved((now) => now && { ...now, stored: undefined }); } }}
    />
  );
  const exportNow = () => {
    if (!solved) return;
    const done = solved.stored ? exportSaved(solved.stored.planId, solved.stored.versionId, solved.stored.resultId, lang) : solved.jobId ? exportResult(solved.jobId, lang) : null;
    void done?.catch((problem) => notify('error', t('export'), explain(problem)));
  };

  // ---- Moving boxes by hand ----
  const size = container ? millimetres(container) : null;
  const startEdit = () => {
    if (!solved || outdated || run) return;
    setDraft({ loads: solved.result.containers.map((one) => one.placements.map(({ item_id, x, y, z, l, w, h }) => ({ item_id, x, y, z, l, w, h }))), history: [], picked: null });
    setDraftCheck(null);
    setPlaying(false);
    setSelected(null);
    if (view === 'plan' || view === 'bays') setView('3d');
  };
  const endEdit = () => { setDraft(null); setDraftCheck(null); setChecking(false); };
  /**
   * A new state of the draft, showing container ``at`` with box ``picked`` afterwards.
   * Containers left empty are dropped, so the numbers stay those the check returns.
   */
  const change = (loads: BoxPlace[][], picked: number | null, at = number) => {
    if (!draft) return;
    const kept = loads.filter((boxes) => boxes.length);
    const before = loads.slice(0, at - 1).filter((boxes) => !boxes.length).length;
    const target = Math.min(Math.max(1, at - before), Math.max(1, kept.length));
    setDraft({ loads: kept, history: [...draft.history.slice(-49), draft.loads], picked: loads[at - 1]?.length ? picked : null });
    if (target !== number) { skipUnpick.current = true; setNumber(target); }
  };
  const skipUnpick = useRef(false);
  const current = draft?.loads[number - 1] ?? [];
  const pickedBox = draft && draft.picked !== null ? current[draft.picked] ?? null : null;
  const pickedItem = pickedBox ? itemMap.get(pickedBox.item_id) ?? null : null;
  const withBox = (boxes: BoxPlace[], index: number, box: BoxPlace | null) => (box ? boxes.map((one, k) => (k === index ? box : one)) : boxes.filter((_, k) => k !== index));
  const nudge = (dx: number, dy: number) => {
    if (!draft || draft.picked === null || !size) return;
    const loads = draft.loads.map((boxes, k) => (k === number - 1 ? withBox(boxes, draft.picked as number, moved(boxes, draft.picked as number, size, { dx, dy })) : boxes));
    change(loads, draft.picked);
  };
  const otherTurn = pickedItem && pickedBox ? turns(pickedItem).find((side) => side.join() !== [pickedBox.l, pickedBox.w, pickedBox.h].join()) : undefined;
  const turnBox = () => {
    if (!draft || draft.picked === null || !size || !pickedItem || !pickedBox) return;
    const all = turns(pickedItem);
    const now = all.findIndex((side) => side.join() === [pickedBox.l, pickedBox.w, pickedBox.h].join());
    const next = all[(now + 1) % all.length];
    const loads = draft.loads.map((boxes, k) => (k === number - 1 ? withBox(boxes, draft.picked as number, moved(boxes, draft.picked as number, size, { turn: next })) : boxes));
    change(loads, draft.picked);
  };
  const takeOut = () => {
    if (!draft || draft.picked === null) return;
    change(draft.loads.map((boxes, k) => (k === number - 1 ? withBox(boxes, draft.picked as number, null) : boxes)), null);
  };
  /** Into another container, or a new one, wherever there is a free spot. */
  const moveTo = (target: number) => {
    if (!draft || draft.picked === null || !size || !pickedItem) return;
    const loads = draft.loads.map((boxes) => [...boxes]);
    if (target > loads.length) loads.push([]);
    const spot = freeSpot(loads[target - 1], pickedItem, size, spotRules(loads[target - 1], itemMap, solved!.plan.settings));
    if (!spot) { notify('warning', t('editNoSpot', pickedItem.sku), t('containerN', target)); return; }
    loads[number - 1] = withBox(loads[number - 1], draft.picked, null);
    loads[target - 1] = [...loads[target - 1], spot];
    change(loads, loads[target - 1].length - 1, target);
  };
  const putIn = (itemId: string) => {
    const item = itemMap.get(itemId);
    if (!draft || !size || !item || !solved) return;
    const spot = freeSpot(current, item, size, spotRules(current, itemMap, solved.plan.settings));
    if (!spot) { notify('warning', t('editNoSpot', item.sku), t('containerN', number)); return; }
    change(draft.loads.map((boxes, k) => (k === number - 1 ? [...boxes, spot] : boxes)), current.length);
  };
  const undo = () => {
    if (!draft?.history.length) return;
    const loads = draft.history[draft.history.length - 1];
    setDraft({ loads, history: draft.history.slice(0, -1), picked: null });
    if (number > loads.length) setNumber(loads.length);
  };
  const keepEdit = async () => {
    if (!draft || !solved || keeping) return;
    setKeeping(true);
    try {
      const answer = await keepLayout(solved.plan, draft.loads);
      setSolved({ jobId: answer.job_id, result: answer.result, plan: solved.plan, signature: solved.signature });
      endEdit();
      const filed = saved && savedSignature === solved.signature ? await attach(saved, answer.job_id) : false;
      notify('success', t('editKept'), filed ? t('withResult') : undefined);
    } catch (problem) {
      notify('error', t('editKeepFailed'), explain(problem));
    } finally {
      setKeeping(false);
    }
  };
  // Every change is checked by the server shortly after the last click; an older answer is thrown away.
  const asked = useRef(0);
  useEffect(() => {
    if (!draft || !solved) return;
    // Undone back to the start: the plan is the solved one again, so its own check holds; drop any answer on its way.
    if (!draft.history.length) { asked.current++; setDraftCheck(null); setChecking(false); return; }
    const ask = ++asked.current;
    setChecking(true);
    const timer = window.setTimeout(() => {
      checkLayout(solved.plan, draft.loads)
        .then((answer) => { if (ask === asked.current) setDraftCheck(answer); })
        .catch((problem) => { if (ask === asked.current) notify('error', t('editCheckFailed'), explain(problem)); })
        .finally(() => { if (ask === asked.current) setChecking(false); });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft?.loads]); // eslint-disable-line react-hooks/exhaustive-deps
  // A change of the goods, or a new run, ends the editing.
  useEffect(() => { if (draft && (outdated || run)) endEdit(); }, [outdated, run]); // eslint-disable-line react-hooks/exhaustive-deps
  // Walking to another container lets go of the box, unless the box itself was moved there.
  useEffect(() => {
    if (skipUnpick.current) { skipUnpick.current = false; return; }
    setDraft((now) => (now && now.picked !== null ? { ...now, picked: null } : now));
  }, [number]);
  // Keys: arrows move, R turns, Delete takes out, Escape lets go, Ctrl+Z undoes.
  useEffect(() => {
    if (!draft) return;
    const press = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable) || dialog) return;
      const step = stepCm * 10;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); return; }
      if (draft.picked === null) return;
      if (moves[event.key]) { event.preventDefault(); nudge(...moves[event.key]); }
      else if (event.key.toLowerCase() === 'r') { event.preventDefault(); turnBox(); }
      else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); takeOut(); }
      else if (event.key === 'Escape') setDraft({ ...draft, picked: null });
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });
  const editState = { checking, passed: draftCheck ? draftCheck.check.passed : null, errors: draftCheck?.check.errors ?? [] };

  const enabled = plan?.items.filter((item) => item.enabled) ?? [];
  const units = enabled.reduce((sum, item) => sum + item.quantity, 0);
  const setSettings = (part: Partial<Settings>) => setPlan((now) => now && { ...now, settings: { ...now.settings, ...part } });

  const optimize = async () => {
    if (!plan || run || !enabled.length) return;
    setRun({ jobId: null, progress: 0, waiting: true });
    setMobileOpen(false);
    try {
      const answer = await solve(plan, (job) => setRun({ jobId: job.job_id, progress: job.progress, waiting: job.status === 'queued' }));
      if (!answer.result) { notify('warning', t('cancelled')); return; }
      const { summary, search, left_over } = answer.result;
      setSolved({ jobId: answer.jobId, result: answer.result, plan, signature: signature(plan) });
      setNumber(1);
      setSelected(null);
      if (saved && savedSignature === signature(plan)) void attach(saved, answer.jobId);
      notify(left_over.length ? 'warning' : 'success', t('doneTitle', t.n(summary.containers), t.n(summary.units_loaded), t.n(summary.units_total)), t('doneDetail', t.n(search.loads_tried), t.n(search.seconds, 1)));
    } catch (problem) {
      notify('error', t('failedTitle'), explain(problem));
    } finally {
      setRun(null);
    }
  };

  const status = run ? (run.waiting ? t('waiting') : t('optimizing', run.progress)) : !enabled.length ? t('statusNoGoods') : !solved ? t('statusReady') : outdated ? t('statusOutdated') : t('statusDone');
  const runButton = run
    ? <button type="button" className="cnt-run is-stop" disabled={!run.jobId} onClick={() => run.jobId && void cancelJob(run.jobId)}><Square size={14} />{t('stop')}</button>
    : <button type="button" className={`cnt-run ${outdated ? 'is-attention' : ''}`} disabled={!enabled.length} onClick={() => void optimize()}><Sparkles size={16} />{t('optimize')}</button>;

  const sidebar = (
    <>
      <section>
        <SectionLabel>{t('inputData')}</SectionLabel>
        {!plan ? (
          <button type="button" className="cnt-source is-empty" onClick={() => setDialog('input')}><Upload size={20} /><strong>{t('chooseData')}</strong><small>{t('chooseDataHint')}</small></button>
        ) : (
          // Same card as the Inventory and Workforce sidebars: the name opens the data popup, one status line, the meta and save state, then equal buttons below.
          <div className="cnt-source">
            <button type="button" className="cnt-source-name" disabled={Boolean(run)} onClick={() => setDialog('input')} title={`${plan.name} · ${t('replaceData')}`}>{plan.name}</button>
            <span className="cnt-source-status"><Check size={11} />{t('loaded')}</span>
            <small>{t('linesAndUnits', t.n(enabled.length), t.n(units))}</small>
            <small className={`cnt-save-state ${changed ? 'is-changed' : saved ? 'is-saved' : 'is-new'}`}>
              {!saved ? t('notSaved') : t(changed ? 'unsavedVersion' : 'savedVersion', saved.versionNumber)}
            </small>
            <div className="cnt-source-actions">
              <button type="button" className="cnt-source-action" disabled={Boolean(run)} onClick={() => setDialog('input')} title={t('replaceData')} aria-label={t('replaceData')}><FolderOpen size={15} /></button>
              <button type="button" className="cnt-source-action" disabled={Boolean(run)} onClick={() => setDialog('goods')} title={t('editGoods')} aria-label={t('editGoods')}><PencilLine size={15} /></button>
              <button type="button" className={`cnt-source-action ${!saved || changed ? 'is-attention' : ''}`} disabled={Boolean(run)} onClick={() => { setSaveError(null); setDialog('save'); }} title={t('save')} aria-label={t('save')}><Save size={15} /></button>
            </div>
          </div>
        )}
      </section>
      {plan && (
        <>
          <section>
            <SectionLabel>{t('container')}</SectionLabel>
            <button type="button" className="cnt-vehicle" disabled={Boolean(run)} onClick={() => setDialog('container')} title={t('changeContainer')}>
              <VehicleArt container={plan.container} />
              <strong>{vehicleName(plan.container, t)}<ChevronRight size={14} /></strong>
              <small>{[plan.container.length_cm, plan.container.width_cm, plan.container.height_cm].map((side) => t.n(side / 100, 2)).join(' × ')} m · {t.n(plan.container.payload_kg / 1000, 1)} t</small>
            </button>
          </section>
          <section>
            <SectionLabel>{t('goal')}</SectionLabel>
            <div className="cnt-box">
              <Segmented value={plan.settings.goal} disabled={Boolean(run)} ariaLabel={t('goal')} onChange={(goal) => setSettings({ goal })} options={[{ value: 'fewest', label: t('goalFewest') }, { value: 'single', label: t('goalSingle') }]} />
              <p>{t(plan.settings.goal === 'fewest' ? 'goalFewestHint' : 'goalSingleHint')}</p>
            </div>
          </section>
          <section>
            <SectionLabel>{t('rules')}</SectionLabel>
            <div className="cnt-box">
              <Switch label={t('unloadingOrder')} hint={t('unloadingOrderHint')} checked={plan.settings.unloading_order} disabled={Boolean(run)} onChange={(unloading_order) => setSettings({ unloading_order })} />
              <Switch label={t('weightRules')} hint={t(plan.container.axles ? 'weightRulesHintAxles' : 'weightRulesHintContainer')} checked={plan.settings.weight_rules} disabled={Boolean(run)} onChange={(weight_rules) => setSettings({ weight_rules })} />
              {plan.settings.weight_rules && !plan.container.axles && (
                <label className="ops-field"><span>{t('tolerance')}</span>
                  <select className="ops-select" value={plan.settings.centre_tolerance_pct} disabled={Boolean(run)} onChange={(event) => setSettings({ centre_tolerance_pct: Number(event.target.value) })}>{[2, 5, 10, 15].map((value) => <option key={value} value={value}>± {value} %</option>)}</select>
                </label>
              )}
              <label className="ops-field"><span>{t('searchTime')}</span>
                <select className="ops-select" value={plan.settings.time_limit_seconds} disabled={Boolean(run)} onChange={(event) => setSettings({ time_limit_seconds: Number(event.target.value) })}>{[5, 10, 20, 60].map((value) => <option key={value} value={value}>{t('seconds', value)}</option>)}</select>
              </label>
            </div>
          </section>
        </>
      )}
    </>
  );

  const kpi = (icon: ReactNode, key: TextKey, value: string, note: string, good = false) => (
    <div className="cnt-kpi"><span>{icon}{t(key)}</span><strong>{value}</strong><small className={good ? 'is-good' : ''}>{good && <Check size={11} />}{note}</small></div>
  );
  const summary = result?.summary;
  const proven = summary && result.left_over.length === 0 && summary.containers === summary.fewest_possible;

  // The table shows the goods as they are now; what was loaded comes from the plan on screen.
  const leftOver = new Map(result?.left_over.map((row) => [row.item_id, row]));
  const inBay = bay && view === 'bays' ? new Set(bayList[bay - 1]?.lines.map((line) => line.item.id)) : null;
  const words = query.trim().toLowerCase();
  const matches = (item: Item) => (!words || `${item.sku} ${item.name} ${item.customer} ${item.order}`.toLowerCase().includes(words)) && (!inBay || inBay.has(item.id));
  const inTab = (item: Item, which: typeof tab) => which === 'all' || (which === 'here' ? Boolean(perContainer.get(item.id)?.get(number)) : leftOver.has(item.id));
  const rows = (plan?.items ?? []).filter((item) => matches(item) && inTab(item, tab));
  const groups = [...new Set(rows.map((item) => item.stop))].sort((a, b) => a - b);
  const totals = enabled.reduce((sum, item) => ({ kg: sum.kg + item.weight_kg * item.quantity, m3: sum.m3 + (item.length_cm * item.width_cm * item.height_cm * item.quantity) / 1e6 }), { kg: 0, m3: 0 });
  const describe = (id: string) => {
    const item = itemMap.get(id);
    return item ? { title: `${item.sku} · ${item.name}`, detail: `${t.n(item.length_cm)} × ${t.n(item.width_cm)} × ${t.n(item.height_cm)} cm · ${t.n(item.weight_kg, item.weight_kg % 1 ? 1 : 0)} kg · ${t('stopNumber', item.stop)}${item.customer ? ` · ${item.customer}` : ''}` } : { title: id, detail: '' };
  };
  const statusOf = (item: Item): { text: string; tone: string; hint?: string } => {
    if (!item.enabled) return { text: t('stOff'), tone: '' };
    if (!result || outdated) return { text: t('stPlanned'), tone: 'is-gold' };
    const left = leftOver.get(item.id);
    if (!left) return { text: t('stLoaded'), tone: 'is-good' };
    return { text: left.quantity === item.quantity ? t('stLeft') : t('stPartly', t.n(left.quantity)), tone: 'is-bad', hint: t(left.reason) };
  };

  return (
    <>
      <AppShell
        title={t('title')}
        headerActions={environment && <span className="ops-pill is-good">{t(environment)}</span>}
        labels={{ expandSidebar: t('expandSidebar'), collapseSidebar: t('collapseSidebar'), openMenu: t('openMenu'), closeMenu: t('closeMenu'), footerTitle: t('footerTitle'), footerTagline: t('footerTagline') }}
        collapsed={collapsed} onCollapsedChange={setCollapsed} mobileOpen={mobileOpen} onMobileOpenChange={setMobileOpen}
        sidebar={sidebar}
        sidebarFooter={plan ? (
          <>
            <p className={`cnt-status ${outdated && !run ? 'is-warn' : ''}`} role="status">{run && <LoaderCircle size={13} className="cnt-spin" />}{status}</p>
            {run && !run.waiting && <div className="cnt-progress"><i style={{ width: `${run.progress}%` }} /></div>}
            {runButton}
          </>
        ) : undefined}
        rail={(
          <>
            <button type="button" className="ops-rail-button" onClick={() => setDialog('input')} title={t('chooseData')} aria-label={t('chooseData')}><Boxes size={18} /></button>
            {run ? (
              // While optimizing, the collapsed sidebar shows what the full one does: progress as a ring with the percentage, and Stop.
              <div className="cnt-rail-progress" role="status" title={status}>
                <button type="button" className="ops-rail-button cnt-rail-stop" disabled={!run.jobId} onClick={() => run.jobId && void cancelJob(run.jobId)} title={`${t('stop')} · ${status}`} aria-label={`${t('stop')} · ${status}`}>
                  {!run.waiting && (
                    <svg className="cnt-rail-ring" viewBox="0 0 44 44" aria-hidden="true"><rect x="1.5" y="1.5" width="41" height="41" rx="11" pathLength={100} strokeDasharray={`${run.progress} 100`} /></svg>
                  )}
                  <Square size={14} />
                </button>
                <small>{run.waiting ? <LoaderCircle size={12} className="cnt-spin" /> : `${Math.round(run.progress)} %`}</small>
              </div>
            ) : (
              <button type="button" className="ops-rail-button is-primary" disabled={!enabled.length} onClick={() => void optimize()} title={t('optimize')} aria-label={t('optimize')}><Sparkles size={18} /></button>
            )}
          </>
        )}
        belowHeader={plan && (
          <div className="cnt-tab-row">
            <div className="cnt-views" role="tablist">{VIEWS.map(([id, text]) => <button key={id} type="button" role="tab" aria-selected={view === id} disabled={Boolean(draft) && (id === 'plan' || id === 'bays')} className={view === id ? 'is-active' : ''} onClick={() => setView(id)}>{t(text)}</button>)}</div>
            {solved && !outdated && !draft && solved.result.containers.length > 0 && (
              <button type="button" className="cnt-button cnt-edit-start" disabled={Boolean(run)} onClick={startEdit} title={t('editStartHint')}><Move size={14} />{t('editStart')}</button>
            )}
            {result && result.containers.length > 0 && (
              <div className="cnt-walk">
                <button type="button" disabled={number <= 1} onClick={() => setNumber(number - 1)} aria-label={t('previousContainer')}><ChevronLeft size={15} /></button>
                <span>{t('containerOf', number, result.containers.length)}</span>
                <button type="button" disabled={number >= result.containers.length} onClick={() => setNumber(number + 1)} aria-label={t('nextContainer')}><ChevronRight size={15} /></button>
              </div>
            )}
            <ActionsMenu t={t} canExport={Boolean(solved)} onExport={exportNow} onReset={() => { setPlan(null); setSolved(null); setSelected(null); setSaved(null); setSavedSignature(null); }} />
          </div>
        )}
      >
        {!plan || !container ? <EmptyWatermark /> : (
          <div className="cnt-page">
            {summary && (
              <div className="cnt-kpis">
                {kpi(<Box size={13} />, 'kpiContainers', t.n(summary.containers), proven ? t('kpiFewest') : t('kpiAtLeast', t.n(summary.fewest_possible)), Boolean(proven))}
                {kpi(null, 'kpiUnits', t.n(summary.units_loaded), t('ofTotal', t.n(summary.units_total)))}
                {load && kpi(null, 'kpiVolume', `${t.n(load.volume_pct, 1)} %`, `${t.n(load.volume_m3, 1)} m³`)}
                {load && kpi(null, 'kpiPayload', `${t.n(load.weight_pct, 1)} %`, `${t.n(load.weight_kg)} kg`)}
                {load && kpi(null, 'kpiLength', `${t.n(load.used_length_mm / 1000, 2)} m`, t('ofLength', t.n(container.length_cm / 100, 2)))}
              </div>
            )}
            <div className={`cnt-work ${load ? '' : 'is-single'}`}>
              <section className="ops-card cnt-canvas">
                <div className="cnt-canvas-body">
                  {view === 'plan' ? <PlanView container={container} load={load} shown={shown} steps={steps} items={itemMap} colourOf={palette.of} selected={selected} onSelect={setSelected} t={t} />
                    : view === 'bays' ? <BaysView container={container} load={load} bays={bayList} selectedBay={bay} onBay={setBay} colourOf={palette.of} t={t} />
                      : (
                        <Suspense fallback={<div className="cnt-scene is-message"><LoaderCircle size={22} className="cnt-spin" /></div>}>
                          <Scene3D container={container} boxes={placements} shown={draft ? placements.length : shown} colourOf={palette.of} selected={selected} onSelect={(id) => setSelected((now) => (now === id ? null : id))}
                            onPick={draft ? (index) => setDraft((now) => now && { ...now, picked: index === now.picked ? null : index }) : undefined} picked={draft?.picked ?? null}
                            describe={describe} view={view} dark={dark} unavailable={t('no3d')} />
                        </Suspense>
                      )}
                  {!load && !draft && view !== 'plan' && <p className="cnt-canvas-hint">{t('emptyContainer')}</p>}
                </div>
                {/* Floats over the view on wide screens, stands below it on a phone. */}
                {draft && (
                  <EditPanel
                    t={t} items={itemMap} box={pickedBox} item={pickedItem} number={number} containers={draft.loads.length}
                    stepCm={stepCm} onStep={setStepCm} onMove={nudge} canTurn={Boolean(otherTurn)} onTurn={turnBox} onTakeOut={takeOut} onMoveTo={moveTo}
                    missing={solved ? notLoaded(solved.plan.items, draft.loads) : []} onPutIn={putIn}
                    state={editState} canUndo={draft.history.length > 0} onUndo={undo} onDiscard={endEdit} onKeep={() => void keepEdit()} keeping={keeping} changed={draft.history.length > 0}
                  />
                )}
                {(load || draft) && (
                  <footer className="cnt-canvas-foot">
                    {view !== 'bays' && !draft && (
                      <div className="cnt-playback">
                        <button type="button" onClick={() => { if (!playing && shown >= placements.length) setShown(0); setPlaying(!playing); }} aria-label={t(playing ? 'pause' : 'play')} title={t(playing ? 'pause' : 'play')}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
                        <input type="range" min={0} max={steps.length} value={shown ? stepNow : 0} aria-label={t('loadingStep')} onChange={(event) => { setPlaying(false); setShown(steps[Number(event.target.value) - 1]?.to ?? 0); }} />
                        <span>{t('loadingStep')} {shown ? stepNow : 0} / {steps.length}</span>
                      </div>
                    )}
                    <div className="cnt-legend">
                      <label>{t('colourBy')}<select className="ops-select" value={colourMode} onChange={(event) => setColourMode(event.target.value as ColourMode)}><option value="stop">{t('byStop')}</option><option value="item">{t('byItem')}</option></select></label>
                      {palette.legend.map((entry) => <span key={entry.key}><i style={{ background: entry.colour }} />{entry.stop ? t('stopNumber', entry.stop) : entry.sku ?? t('otherItems')}</span>)}
                    </div>
                  </footer>
                )}
              </section>
              {load && solved && <WeightCard load={load} container={container} settings={solved.plan.settings} t={t} />}
            </div>

            <section className="ops-card cnt-list">
              <header>
                <div className="cnt-views">
                  {(['all', 'here', 'left'] as const).map((id) => (id === 'all' || result) && (
                    <button key={id} type="button" aria-pressed={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{t(id === 'all' ? 'tabAll' : id === 'here' ? 'tabHere' : 'tabLeft')}<em>{plan.items.filter((item) => inTab(item, id)).length}</em></button>
                  ))}
                </div>
                {(selected || inBay) && <button type="button" className="cnt-link" onClick={() => { setSelected(null); setBay(null); }}>{t('clearSelection')}</button>}
                <label className="cnt-search"><Search size={14} /><input value={query} placeholder={t('search')} aria-label={t('search')} onChange={(event) => setQuery(event.target.value)} /></label>
              </header>
              <div className="cnt-table-scroll ops-scroller">
                <table className="cnt-table">
                  <thead><tr><th /><th>{t('sku')}</th><th>{t('name')}</th><th className="is-number">{t('size')}</th><th className="is-number">{t('weightKg')}</th><th className="is-number">{t('quantity')}</th><th>{t('order')}</th>{result && <th>{t('loadedIn')}</th>}<th>{t('status')}</th></tr></thead>
                  {groups.map((stop) => (
                    <tbody key={stop}>
                      <tr className="cnt-group"><th colSpan={result ? 9 : 8}><i style={{ background: colours(plan.items, 'stop').legend.find((entry) => entry.stop === stop)?.colour }} />{t('stopNumber', stop)}{[...new Set(rows.filter((item) => item.stop === stop && item.customer).map((item) => item.customer))].slice(0, 3).map((name) => <span key={name}>{name}</span>)}</th></tr>
                      {rows.filter((item) => item.stop === stop).map((item) => {
                        const state = statusOf(item);
                        const where = perContainer.get(item.id);
                        return (
                          <tr key={item.id} className={`${selected === item.id ? 'is-selected' : ''} ${item.enabled ? '' : 'is-off'}`} onClick={() => setSelected(selected === item.id ? null : item.id)}>
                            <td onClick={(event) => event.stopPropagation()}><input type="checkbox" checked={item.enabled} disabled={Boolean(run)} aria-label={`${t('include')}: ${item.sku}`} title={t('include')} onChange={(event) => setPlan((now) => now && { ...now, items: now.items.map((other) => (other.id === item.id ? { ...other, enabled: event.target.checked } : other)) })} /></td>
                            <td className="is-code">{item.sku}</td>
                            <td>
                              {item.name}{item.priority && <span className="ops-pill is-gold">{t('priority')}</span>}
                              {item.temperature && item.temperature !== 'ambient' && <span className="cnt-tag is-cold" title={t(`temp_${item.temperature}`)}><Snowflake size={10} />{t(`temp_${item.temperature}`)}</span>}
                              {item.dg_class && <span className="cnt-tag is-hazard" title={`${t('hazardClass')} ${item.dg_class}${item.un_number ? ` · ${item.un_number}` : ''}`}><i aria-hidden="true" />{item.dg_class}{item.un_number ? ` · ${item.un_number}` : ''}</span>}
                            </td>
                            <td className="is-number">{[item.length_cm, item.width_cm, item.height_cm].map((side) => t.n(side, side % 1 ? 1 : 0)).join(' × ')}</td>
                            <td className="is-number">{t.n(item.weight_kg, item.weight_kg % 1 ? 1 : 0)}</td>
                            <td className="is-number">{t.n(item.quantity)}</td>
                            <td className="is-code">{item.order}</td>
                            {result && <td>{where && [...where].map(([index, count]) => <button key={index} type="button" className={`cnt-where ${index === number ? 'is-active' : ''}`} onClick={(event) => { event.stopPropagation(); setNumber(index); setSelected(item.id); }}>#{index}<em>{t.n(count)}</em></button>)}</td>}
                            <td><span className={`ops-pill ${state.tone}`} title={state.hint}>{state.text}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  ))}
                </table>
                {!rows.length && <p className="cnt-none">{t('noRows')}</p>}
              </div>
              <footer>{t('selection', t.n(units), t.n(totals.kg), t.n(totals.m3, 1))}</footer>
            </section>
          </div>
        )}
      </AppShell>

      {dialog === 'save' && plan && (
        <SaveDialog
          t={t} current={saved} changed={changed} defaultName={plan.name} saving={saving} error={saveError} onClose={() => setDialog(null)}
          onSaveVersion={() => saved && void save((snapshot) => saveVersion(saved.id, snapshot))}
          onSaveNew={(name) => void save((snapshot) => saveNew(name, { ...snapshot, name }, sourceFile))}
        />
      )}
      {dialog === 'input' && <InputDialog t={t} library={library} busy={reading || Boolean(run)} trouble={trouble} templateContainer={standards.find((one) => one.id === '40hc') ?? null} onTemplate={() => void takeTemplate()} onDownload={() => void downloadTemplate(lang).catch((problem) => notify('error', t('downloadTemplate'), explain(problem)))} onFile={(file) => void takeFile(file)} onEmpty={() => void takeEmpty()} onClose={() => { setDialog(null); setTrouble(null); }} />}
      {dialog === 'goods' && plan && <GoodsDialog t={t} items={plan.items} onClose={() => { setDialog(null); if (!plan.items.length) setPlan(null); }} onApply={(items) => { setPlan({ ...plan, items }); setDialog(null); }} />}
      {dialog === 'container' && plan && <ContainerDialog t={t} standards={standards} value={plan.container} onClose={() => setDialog(null)} onApply={(next) => { setPlan({ ...plan, container: next }); setDialog(null); }} />}
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />
      <Toast toast={toast} onClose={() => setToast(null)} closeLabel={t('close')} />
    </>
  );
}
