// A small plan and its load, for the tests only.
import type { Drawn, Loading } from '../data/useLoading';
import type { Moving } from '../data/useMoving';
import { palette } from '../domain/colors';
import { emptyItem, sums } from '../domain/goods';
import { bays, millimetres, unitsPerContainer } from '../domain/load';
import { DEFAULT_SETTINGS, type Container, type Item, type Load, type LoadPlan, type Placement, type Result } from '../domain/types';
import { translator } from '../i18n';

export const t = translator('en');
export const own: Container = { id: 'own', name: 'Own', kind: 'container', length_cm: 600, width_cm: 200, height_cm: 200, payload_kg: 1000, axles: null };
export const truck: Container = {
  id: 'truck18', name: 'Box truck 18 t', kind: 'truck', length_cm: 730, width_cm: 248, height_cm: 250, payload_kg: 9500,
  axles: { kind: 'rigid', kingpin_cm: 0, steer_share: 0, groups: [{ key: 'front', position_cm: -110, tare_kg: 4600, limit_kg: 8000 }, { key: 'rear', position_cm: 450, tare_kg: 3900, limit_kg: 11500 }] },
};
export const item = (id: string, part: Partial<Item> = {}): Item => ({ ...emptyItem(1), id, sku: id, length_cm: 100, width_cm: 100, height_cm: 100, weight_kg: 10, quantity: 2, ...part });
export const box = (item_id: string, x: number, stop = 1): Placement => ({ item_id, stop, x, y: 0, z: 0, l: 1000, w: 1000, h: 1000 });

export const items = [
  item('CRATE', { name: 'Pump crate', stop: 2, customer: 'Harbour', order: 'SO-2', quantity: 2, weight_kg: 120 }),
  item('CARTON', { name: 'Cartons', stop: 1, customer: 'Market Hall', order: 'SO-1', quantity: 4, priority: true }),
  item('ICE', { name: 'Ice cream', stop: 1, customer: 'Market Hall', temperature: 'frozen', dg_class: '2.1', un_number: 'UN1950', quantity: 3 }),
  item('SPARE', { name: 'Spare parts', stop: 1, enabled: false }),
];
export const plan: LoadPlan = { name: 'Harbour tour', container: own, items, settings: DEFAULT_SETTINGS };

const load = (number: number, placements: Placement[], part: Partial<Load> = {}): Load => ({
  number, placements, units: placements.length, weight_kg: 280, volume_m3: 6, volume_pct: 25, weight_pct: 28, front_gap_mm: 0, used_length_mm: 6000,
  centre_mm: 3010, centre_across_mm: 1000, centre_range_mm: [2700, 3300], stages: [{ after_stop: 0, weight_kg: 280, centre_mm: 3010, axles: [] }, { after_stop: 1, weight_kg: 240, centre_mm: 2500, axles: [] }], weight_rules_met: true, loading_path_clear: true, ...part,
});
export const first = load(1, [box('CRATE', 0, 2), box('CRATE', 1000, 2), box('CARTON', 2000), box('CARTON', 3000), box('CARTON', 4000)]);
export const second = load(2, [box('CARTON', 0)], { weight_rules_met: false, front_gap_mm: 120, loading_path_clear: false, centre_across_mm: 1070, volume_pct: 4 });
/** Two containers; the ice cream needs a reefer and stays behind. */
export const result: Result = {
  container: { length_mm: 6000, width_mm: 2000, height_mm: 2000 }, containers: [first, second],
  left_over: [{ item_id: 'ICE', quantity: 3, reason: 'needs_reefer' }],
  summary: { containers: 2, fewest_possible: 1, units_loaded: 6, units_total: 9, weight_kg: 280, volume_m3: 6, volume_pct: 12.5, weight_pct: 14 },
  search: { loads_tried: 4100, seconds: 2.4 },
};
/** The truck at departure and after its only stop. */
export const truckLoad = load(1, [box('CRATE', 0)], {
  stages: [{ after_stop: 0, weight_kg: 5000, centre_mm: 3000, axles: [{ key: 'front', position_mm: -1100, limit_kg: 8000, load_kg: 7900 }, { key: 'rear', position_mm: 4500, limit_kg: 11500, load_kg: 9000 }] }, { after_stop: 1, weight_kg: 1000, centre_mm: 1000, axles: [{ key: 'front', position_mm: -1100, limit_kg: 8000, load_kg: 8200 }, { key: 'rear', position_mm: 4500, limit_kg: 11500, load_kg: 5000 }] }],
});

const nothing = () => undefined;
export const moving = (patch: Partial<Moving> = {}): Moving => ({
  on: false, loads: null, changed: false, check: null, checking: false, stepCm: 10, setStepCm: nothing, picked: null, box: null, item: null, canTurn: false, missing: [],
  start: nothing, end: nothing, nudge: nothing, turn: nothing, takeOut: nothing, moveTo: nothing, putIn: nothing, undo: nothing, pick: nothing, letGo: nothing, ...patch,
});

/** The state of the page with this plan, solved or not. */
export function loading(patch: Partial<Loading> = {}, solved = true): Loading {
  const made = solved ? result : null;
  const drawn: Drawn[] = made?.containers.map((one) => ({ number: one.number, boxes: one.placements, load: one })) ?? [];
  const byId = new Map(items.map((one) => [one.id, one]));
  const promise = async () => true;
  return {
    plan, filename: null, shown: 1, ticked: sums(items), solved: made && { jobId: 'job', result: made, plan, signature: '' }, result: made, outdated: false, work: null, busy: false, stopped: false,
    saved: null, dirty: false, saving: false, opening: false, exporting: false, canExport: solved, notice: null, question: null,
    container: own, items: byId, colors: palette(items, 'stop', false), mode: 'stop', setMode: nothing, drawn, here: drawn[0] ?? null, number: 1, inBays: bays(first, millimetres(own), byId), where: unitsPerContainer(made),
    selected: null, bay: null, moving: moving(), keeping: false, setNotice: nothing, explain: String, useFile: promise, useSample: promise, useOwn: promise, openSaved: promise, startOver: nothing, change: promise,
    changeSettings: nothing, tick: nothing, save: promise, renamed: nothing, deleted: nothing, run: async () => undefined, cancelRun: async () => undefined, exportPlan: async () => undefined, keepMoved: async () => undefined,
    show: nothing, select: nothing, setBay: nothing, ...patch,
  };
}
