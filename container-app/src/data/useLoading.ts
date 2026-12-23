// The state behind the page: the plan, the run and its load, the saved plan, and which container and item are shown in
// the picture, in the figures and in the list.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api/loading';
import { firstMode, palette, type ColorMode } from '../domain/colors';
import { signature, sums } from '../domain/goods';
import { bays, millimetres, unitsPerContainer } from '../domain/load';
import { DEFAULT_SETTINGS, type BoxPlace, type Container, type Item, type Load, type LoadPlan, type Placement, type Result, type SaveAnswer, type SavedState, type Settings } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { useMoving } from './useMoving';

/** 'tell' stands on the page until it is closed; 'alert' is a window that has to be answered. */
export interface Notice { kind: 'tell' | 'alert'; title: string; text?: string; wrong?: boolean }
export interface Work { stage: 'waiting' | 'optimizing' | 'stopping'; percent: number }

/** A load on the page, with the plan it was made from. `stored` says where the library keeps it, so it can be exported after its run has expired. */
export interface Solved { jobId: string | null; result: Result; plan: LoadPlan; signature: string; stored?: { planId: string; versionId: string; resultId: string } }

/** What is drawn for one container: its boxes, and its figures once they are known. */
export interface Drawn { number: number; boxes: Placement[]; load: Load | null }

const USUAL = '40hc';
const CONNECTION = /Failed to fetch|NetworkError|Load failed/i;
const NAME_LENGTH = 120;

export function useLoading(t: Translator, dark: boolean) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const tell = useCallback((title: string, text?: string, wrong?: boolean) => setNotice({ kind: 'tell', title, text, wrong }), []);
  const explain = useCallback((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return CONNECTION.test(message) ? t('notice.connection') : t.message(message);
  }, [t]);
  const failed = useCallback((title: TextKey, error: unknown) => setNotice({ kind: 'alert', title: t(title), text: explain(error) }), [explain, t]);

  /** A question the page asks before it goes on; the answer comes back as a promise. */
  const [question, setQuestion] = useState<{ answer: (yes: boolean) => void } | null>(null);
  const discardChanges = () => new Promise<boolean>((resolve) => setQuestion({ answer: (yes) => { setQuestion(null); resolve(yes); } }));

  const [plan, setPlan] = useState<LoadPlan | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  /** Counts the plans shown. */
  const [shown, setShown] = useState(0);
  /** The plan was changed here since it came in. */
  const [touched, setTouched] = useState(false);

  const [saved, setSaved] = useState<SavedState | null>(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);

  const [solved, setSolved] = useState<Solved | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [stopped, setStopped] = useState(false);
  const [exporting, setExporting] = useState(false);
  const run_ = useRef<{ stop: AbortController; job: string | null } | null>(null);
  const busy = work !== null;

  const [number, setNumber] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [bay, setBay] = useState<number | null>(null);
  const [mode, setMode] = useState<ColorMode>('stop');

  const text = useMemo(() => (plan ? signature(plan) : null), [plan]);
  const dirty = saved !== null && saved.snapshot !== text;
  const outdated = solved !== null && solved.signature !== text;
  const ticked = useMemo(() => sums(plan?.items ?? []), [plan]);

  const moving = useMoving({
    plan: solved?.plan ?? null, result: solved?.result ?? null, allowed: solved !== null && !outdated && !busy, number, onNumber: setNumber,
    onFull: (item, target) => tell(t('notice.no_spot', { name: item.sku }), t.box(solved!.plan.container, target), true),
    onProblem: (error) => failed('notice.check_error', error),
  });

  // A run belongs to the page: when the page goes, nothing asks for it any more.
  useEffect(() => () => run_.current?.stop.abort(), []);

  // ---------- What is drawn ----------

  // While boxes are moved by hand, the figures come from the last check of the draft.
  const result = moving.check?.result ?? solved?.result ?? null;
  // What is drawn belongs to the plan the load was made from, not to changes made since.
  const source = solved && (moving.on || solved.result.containers.length) ? solved.plan : plan;
  const container = source?.container ?? null;
  const items = useMemo(() => new Map(source?.items.map((item) => [item.id, item])), [source]);
  const colors = useMemo(() => palette(source?.items ?? [], mode, dark), [source, mode, dark]);
  const { loads } = moving;
  const drawn = useMemo<Drawn[]>(() => {
    const figures = result?.containers ?? [];
    if (!loads) return figures.map((load) => ({ number: load.number, boxes: load.placements, load }));
    const placed = (box: BoxPlace): Placement => ({ ...box, stop: items.get(box.item_id)?.stop ?? 1 });
    return loads.map((boxes, index) => ({ number: index + 1, boxes: boxes.map(placed), load: figures[index] ?? null }));
  }, [loads, result, items]);
  const here = drawn[number - 1] ?? null;
  const inBays = useMemo(() => (container ? bays(here && { placements: here.boxes }, millimetres(container), items) : []), [here, container, items]);
  const where = useMemo(() => unitsPerContainer(result), [result]);

  const show = (next: number) => { setNumber(next); setBay(null); moving.letGo(); };
  const select = useCallback((item: string | null) => setSelected((now) => (now === item ? null : item)), []);

  // ---------- A new plan on the page ----------

  const begin = (next: LoadPlan, from: string | null) => {
    setNotice(null);
    setPlan(next);
    setFilename(from);
    setSolved(null);
    setStopped(false);
    setSaved(null);
    setTouched(false);
    setNumber(1);
    setSelected(null);
    setBay(null);
    setMode(firstMode(next.items));
    setShown((count) => count + 1);
  };

  /** Boxes moved by hand are lost when the plan changes: ask first. */
  const mayLeaveMoving = async () => !moving.changed || discardChanges();
  /** Something new replaces what is on the page: ask first if that loses changes or a load that are not saved. */
  const mayReplace = async () => {
    const nothingLost = !plan || !(touched || solved) || (saved !== null && !dirty);
    return (nothingLost && !moving.changed) || discardChanges();
  };

  /** The container for goods that come without one: the one on the page, or else the usual one. */
  const usualContainer = async (): Promise<Container> => {
    if (plan) return plan.container;
    const all = await api.listContainers();
    return all.find((one) => one.id === USUAL) ?? all[0];
  };

  /** Takes data from somewhere. Throws when they cannot be read; says whether the page shows them. */
  const take = async (load: () => Promise<[LoadPlan, string | null]>): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try { begin(...await load()); return true; } finally { setOpening(false); }
  };
  const useFile = (file: File) => take(async () => {
    const read = await api.importFile(file);
    const name = file.name.replace(/\.\w+$/, '').slice(0, NAME_LENGTH) || t('page.own_name');
    return [{ name, container: read.container ?? await usualContainer(), items: read.items, settings: plan?.settings ?? DEFAULT_SETTINGS }, file.name.slice(0, 255)];
  });
  const useSample = () => take(async () => [await api.openTemplate(t.lang), null]);
  /** Goods typed in on the page become a plan of their own. */
  const useOwn = (own: Item[]) => take(async () => {
    const next: LoadPlan = { name: t('page.own_name'), container: await usualContainer(), items: own, settings: plan?.settings ?? DEFAULT_SETTINGS };
    return [next, null];
  });

  /** Open a version of a saved plan, with the load kept with it. */
  const openSaved = async (planId: string, versionId: string): Promise<boolean> => {
    if (busy || opening || !(await mayReplace())) return false;
    setOpening(true);
    try {
      const opened = await api.openVersion(planId, versionId);
      begin(opened.input, opened.plan.source_filename);
      const snapshot = signature(opened.input);
      setSaved({ id: opened.plan.id, name: opened.plan.name, versionId: opened.version.id, versionNumber: opened.version.version_number, snapshot });
      const kept = opened.result;
      if (kept?.result) setSolved({ jobId: kept.job_id, result: kept.result, plan: opened.input, signature: snapshot, stored: { planId: opened.plan.id, versionId: opened.version.id, resultId: kept.id } });
      return true;
    } finally { setOpening(false); }
  };

  const endRun = () => {
    const current = run_.current;
    if (current?.job) void api.cancelJob(current.job).catch(() => undefined);
    current?.stop.abort();
    run_.current = null;
    setWork(null);
  };
  const startOver = () => {
    endRun();
    setNotice(null);
    setPlan(null);
    setFilename(null);
    setSolved(null);
    setStopped(false);
    setSaved(null);
    setTouched(false);
    setSelected(null);
    setShown((count) => count + 1);
  };

  // ---------- Changes to the plan ----------

  const change = async (part: Partial<LoadPlan>): Promise<boolean> => {
    if (busy || !plan || !(await mayLeaveMoving())) return false;
    setPlan((now) => now && { ...now, ...part });
    setTouched(true);
    setStopped(false);
    setNotice(null);
    return true;
  };
  const changeSettings = (part: Partial<Settings>) => { if (plan) void change({ settings: { ...plan.settings, ...part } }); };
  const tick = (ids: ReadonlySet<string>, enabled: boolean) => { if (plan) void change({ items: plan.items.map((item) => (ids.has(item.id) ? { ...item, enabled } : item)) }); };

  // ---------- Saving ----------

  /** Keep a load with the version it was made from. Says whether it worked. */
  const attach = async (to: SavedState, jobId: string) => {
    try {
      const answer = await api.attachResult(to.id, to.versionId, jobId);
      setSolved((now) => (now?.jobId === jobId ? { ...now, stored: { planId: to.id, versionId: to.versionId, resultId: answer.result.id } } : now));
      return true;
    } catch (error) {
      tell(t('notice.result_not_kept', { number: t.number(to.versionNumber) }), explain(error), true);
      return false;
    }
  };

  /** Save the plan: under a name as a new one, without a name as the next version. Says whether it worked. */
  const save = async (name: string | null): Promise<boolean> => {
    if (!plan || saving || busy || (name === null && !saved)) return false;
    const data = plan;
    const snapshot = signature(data);
    setSaving(true);
    try {
      const answer: SaveAnswer = name === null ? await api.saveVersion(saved!.id, data) : await api.saveNew(name, { ...data, name }, filename);
      const now: SavedState = { id: answer.plan.id, name: answer.plan.name, versionId: answer.version.id, versionNumber: answer.version.version_number, snapshot };
      setSaved(now);
      setPlan((current) => current && { ...current, name: now.name });
      // A load belongs to a version only if it was made from exactly that version's data.
      const jobId = solved?.signature === snapshot ? solved.jobId : null;
      const kept = !jobId || await attach(now, jobId);
      if (kept) tell(t(answer.created ? 'notice.saved_as' : 'notice.nothing_new', { name: now.name, number: t.number(now.versionNumber) }), jobId ? t('notice.with_result') : undefined);
      return true;
    } catch (error) {
      failed('notice.save_error', error);
      return false;
    } finally { setSaving(false); }
  };

  const renamed = (id: string, name: string) => {
    if (saved?.id !== id) return;
    setSaved({ ...saved, name });
    setPlan((now) => now && { ...now, name });
  };
  /** The data stay on the page, but "saved as version 2" is no longer true. */
  const deleted = (id: string) => {
    if (saved?.id !== id) return;
    setSaved(null);
    setNotice(null);
    setSolved((now) => now && { ...now, stored: undefined });
  };

  // ---------- The run ----------

  const run = async () => {
    if (busy || !plan || !ticked.lines || !(await mayLeaveMoving())) return;
    const mine = { stop: new AbortController(), job: null as string | null };
    run_.current = mine;
    setNotice(null);
    setStopped(false);
    setWork({ stage: 'waiting', percent: 0 });
    const data = plan;
    try {
      const accepted = await api.submitSolve(data);
      if (mine.stop.signal.aborted) { void api.cancelJob(accepted.job_id).catch(() => undefined); return; }
      mine.job = accepted.job_id;
      const found = await api.waitForResult(accepted.job_id, (job) => setWork((now) => (now?.stage === 'stopping' ? now : { stage: job.status === 'queued' ? 'waiting' : 'optimizing', percent: job.progress })), mine.stop.signal);
      const from = signature(data);
      setSolved({ jobId: accepted.job_id, result: found, plan: data, signature: from });
      setNumber(1);
      setSelected(null);
      setBay(null);
      if (saved && saved.snapshot === from) void attach(saved, accepted.job_id);
    } catch (error) {
      if (error instanceof api.Cancelled) { if (run_.current === mine) setStopped(true); }
      else if (!mine.stop.signal.aborted) failed('notice.run_error', error);
    } finally {
      if (run_.current === mine) { run_.current = null; setWork(null); }
    }
  };

  const cancelRun = async () => {
    const current = run_.current;
    if (!current) return;
    setWork((now) => ({ stage: 'stopping', percent: now?.percent ?? 0 }));
    if (current.job) await api.cancelJob(current.job).catch(() => undefined);
    current.stop.abort();
    if (run_.current === current) { run_.current = null; setWork(null); }
    setStopped(true);
  };

  const canExport = solved !== null && Boolean(solved.stored ?? solved.jobId);
  const exportPlan = async () => {
    if (!solved || exporting) return;
    setExporting(true);
    try {
      if (solved.stored) await api.exportSaved(solved.stored.planId, solved.stored.versionId, solved.stored.resultId, t.lang);
      else if (solved.jobId) await api.exportResult(solved.jobId, t.lang);
    } catch (error) { failed('notice.export_error', error); } finally { setExporting(false); }
  };

  // ---------- Keeping what was moved by hand ----------

  const [keeping, setKeeping] = useState(false);
  const keepMoved = async () => {
    if (!solved || !loads || keeping) return;
    setKeeping(true);
    try {
      const answer = await api.keepLayout(solved.plan, loads);
      setSolved({ jobId: answer.job_id, result: answer.result, plan: solved.plan, signature: solved.signature });
      moving.end();
      const filed = saved?.snapshot === solved.signature;
      if (!filed || await attach(saved, answer.job_id)) tell(t('notice.kept'), filed ? t('notice.with_result') : undefined);
    } catch (error) { failed('notice.keep_error', error); } finally { setKeeping(false); }
  };

  return {
    plan, filename, shown, ticked, solved, result, outdated, work, busy, stopped, saved, dirty, saving, opening, exporting, canExport, notice, question,
    container, items, colors, mode, setMode, drawn, here, number, inBays, where, selected, bay, moving, keeping,
    setNotice, explain, useFile, useSample, useOwn, openSaved, startOver, change, changeSettings, tick, save, renamed, deleted, run, cancelRun, exportPlan, keepMoved,
    show, select, setBay,
  };
}
export type Loading = ReturnType<typeof useLoading>;
