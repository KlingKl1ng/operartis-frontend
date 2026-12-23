// Moving boxes by hand: a draft of every container, kept here until it is kept as a load plan or given up. The server
// checks the draft after every change.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api/loading';
import { millimetres } from '../domain/load';
import { freeSpot, moved, notLoaded, sameTurn, spotRules, turns } from '../domain/moving';
import type { BoxPlace, Item, LayoutCheck, LoadPlan, Result } from '../domain/types';

/** Every container's boxes as moved so far, the earlier states for undo, and the box being moved. */
interface Draft { loads: BoxPlace[][]; history: BoxPlace[][][]; picked: number | null }

const MOST_STEPS_BACK = 50;
const CHECK_AFTER_MS = 300;
export const STEPS_CM = [1, 5, 10, 50];

export function useMoving({ plan, result, allowed, number, onNumber, onFull, onProblem }: {
  /** The plan the load was made from, and its load. */
  plan: LoadPlan | null;
  result: Result | null;
  /** The load belongs to the data on the page, and no run is at work. */
  allowed: boolean;
  number: number;
  /** Shows another container: the box went there, or its container is gone. */
  onNumber: (number: number) => void;
  /** There is no free spot for an item in a container. */
  onFull: (item: Item, number: number) => void;
  onProblem: (error: unknown) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [check, setCheck] = useState<LayoutCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [stepCm, setStepCm] = useState(10);
  const items = useMemo(() => new Map(plan?.items.map((item) => [item.id, item])), [plan]);
  const size = plan ? millimetres(plan.container) : null;

  const end = useCallback(() => { setDraft(null); setCheck(null); setChecking(false); }, []);
  const start = () => {
    if (!result || !allowed || !result.containers.length) return;
    setDraft({ loads: result.containers.map((load) => load.placements.map(({ item_id, x, y, z, l, w, h }) => ({ item_id, x, y, z, l, w, h }))), history: [], picked: null });
    setCheck(null);
  };
  // Other goods or a new run: the draft belongs to a load that is no longer on the page.
  useEffect(() => { if (!allowed) end(); }, [allowed, end]);

  const boxes = draft?.loads[number - 1] ?? [];
  const picked = draft?.picked ?? null;
  const box = picked === null ? null : boxes[picked] ?? null;
  const item = box ? items.get(box.item_id) ?? null : null;

  /** A new state of the draft. Containers left empty are dropped, so the numbers stay those the check returns. */
  const change = (loads: BoxPlace[][], pick: number | null, at = number) => {
    if (!draft) return;
    const kept = loads.filter((load) => load.length);
    const goneBefore = loads.slice(0, at - 1).filter((load) => !load.length).length;
    const target = Math.min(Math.max(1, at - goneBefore), Math.max(1, kept.length));
    setDraft({ loads: kept, history: [...draft.history.slice(1 - MOST_STEPS_BACK), draft.loads], picked: loads[at - 1]?.length ? pick : null });
    if (target !== number) onNumber(target);
  };
  const withHere = (here: BoxPlace[]) => draft!.loads.map((load, index) => (index === number - 1 ? here : load));
  const replaced = (next: BoxPlace) => withHere(boxes.map((other, index) => (index === picked ? next : other)));
  const without = () => withHere(boxes.filter((_, index) => index !== picked));

  const nudge = (dx: number, dy: number) => {
    if (picked === null || !box || !size) return;
    const next = moved(boxes, picked, size, { dx, dy });
    // Against a wall nothing moves, so there is nothing to undo either.
    if (next.x !== box.x || next.y !== box.y) change(replaced(next), picked);
  };
  const ways = item ? turns(item) : [];
  const canTurn = Boolean(box) && ways.some((way) => !sameTurn(way, box!));
  const turn = () => {
    if (picked === null || !box || !size || !canTurn) return;
    const next = ways[(ways.findIndex((way) => sameTurn(way, box)) + 1) % ways.length];
    change(replaced(moved(boxes, picked, size, { turn: next })), picked);
  };
  const takeOut = () => { if (box) change(without(), null); };
  const spotIn = (load: BoxPlace[], what: Item) => freeSpot(load, what, size!, spotRules(load, items, plan!.settings));
  /** Into another container, or a new one, wherever there is a free spot. */
  const moveTo = (target: number) => {
    if (!draft || !box || !item) return;
    const there = draft.loads[target - 1] ?? [];
    const spot = spotIn(there, item);
    if (!spot) { onFull(item, target); return; }
    const loads = without();
    loads[target - 1] = [...there, spot];
    change(loads, there.length, target);
  };
  const putIn = (itemId: string) => {
    const what = items.get(itemId);
    if (!draft || !what) return;
    const spot = spotIn(boxes, what);
    if (!spot) { onFull(what, number); return; }
    change(draft.loads.length ? withHere([...boxes, spot]) : [[spot]], boxes.length);
  };
  const undo = () => {
    if (!draft?.history.length) return;
    const loads = draft.history[draft.history.length - 1];
    setDraft({ loads, history: draft.history.slice(0, -1), picked: null });
    if (number > loads.length) onNumber(loads.length);
  };
  const pick = useCallback((index: number | null) => setDraft((now) => now && { ...now, picked: index === now.picked ? null : index }), []);
  const letGo = useCallback(() => setDraft((now) => (now && now.picked !== null ? { ...now, picked: null } : now)), []);

  // Every change is checked by the server shortly after the last click; an older answer is thrown away.
  const asked = useRef(0);
  const loads = draft?.loads;
  const back = !draft?.history.length;
  useEffect(() => {
    const ask = ++asked.current;
    // Undone back to the start: the load is the planned one again, so its own check holds.
    if (!loads || !plan || back) { setCheck(null); setChecking(false); return; }
    setChecking(true);
    const timer = window.setTimeout(() => {
      api.checkLayout(plan, loads)
        .then((answer) => { if (ask === asked.current) setCheck(answer); }, (error) => { if (ask === asked.current) { setCheck(null); onProblem(error); } })
        .finally(() => { if (ask === asked.current) setChecking(false); });
    }, CHECK_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [loads]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arrows move the box, R turns it, Delete takes it out, Escape lets go of it, Ctrl+Z undoes.
  useEffect(() => {
    if (!draft) return;
    const press = (event: KeyboardEvent) => {
      const inField = event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable], [role=tab]');
      if (event.defaultPrevented || inField || document.querySelector('[aria-modal=true]')) return;
      const act = (what: () => void) => { event.preventDefault(); what(); };
      if (event.ctrlKey || event.metaKey) { if (event.key.toLowerCase() === 'z' && !event.shiftKey) act(undo); return; }
      if (draft.picked === null) return;
      const step = stepCm * 10;
      if (event.key === 'ArrowLeft') act(() => nudge(-step, 0));
      else if (event.key === 'ArrowRight') act(() => nudge(step, 0));
      else if (event.key === 'ArrowUp') act(() => nudge(0, -step));
      else if (event.key === 'ArrowDown') act(() => nudge(0, step));
      else if (event.key.toLowerCase() === 'r') act(turn);
      else if (event.key === 'Delete' || event.key === 'Backspace') act(takeOut);
      else if (event.key === 'Escape') act(letGo);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });

  return {
    on: draft !== null, loads: loads ?? null, changed: !back, check, checking, stepCm, setStepCm, picked, box, item, canTurn,
    missing: useMemo(() => (loads && plan ? notLoaded(plan.items, loads) : []), [loads, plan]),
    start, end, nudge, turn, takeOut, moveTo, putIn, undo, pick, letGo,
  };
}
export type Moving = ReturnType<typeof useMoving>;
