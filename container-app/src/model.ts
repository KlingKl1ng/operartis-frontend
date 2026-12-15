// What the views work out from a plan and its result.
import type { BoxPlace, Container, Item, Load, LoadPlan, Placement, Result, Settings } from './types';

/** Eight hues in a fixed order, told apart with colour-blind vision too; anything beyond them is grey. */
export const HUES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#4a3aa7', '#e87ba4', '#008300', '#e34948'];
export const GREY = '#94a3b8';

export type ColourMode = 'stop' | 'item';
export interface Legend { key: string; colour: string; stop?: number; sku?: string }

/** Colours belong to a stop number or to the items with the most volume, so they stay the same from container to container. */
export function colours(items: Item[], mode: ColourMode): { of: (itemId: string) => string; legend: Legend[] } {
  const byItem = new Map<string, string>();
  const legend: Legend[] = [];
  if (mode === 'stop') {
    for (const stop of [...new Set(items.map((item) => item.stop))].sort((a, b) => a - b)) legend.push({ key: String(stop), colour: HUES[stop - 1] || GREY, stop });
    for (const item of items) byItem.set(item.id, HUES[item.stop - 1] || GREY);
  } else {
    const size = (item: Item) => item.length_cm * item.width_cm * item.height_cm * item.quantity;
    [...items].sort((a, b) => size(b) - size(a)).forEach((item, rank) => {
      byItem.set(item.id, HUES[rank] || GREY);
      if (rank < HUES.length) legend.push({ key: item.id, colour: HUES[rank], sku: item.sku });
    });
    if (items.length > HUES.length) legend.push({ key: 'other', colour: GREY });
  }
  return { of: (id) => byItem.get(id) || GREY, legend };
}

/** Boxes of one item that are loaded one after another: one step for the warehouse team. */
export interface Step { item_id: string; from: number; to: number }

export function steps(load: Load | null): Step[] {
  const list: Step[] = [];
  load?.placements.forEach((box, index) => {
    const last = list[list.length - 1];
    if (last && last.item_id === box.item_id) last.to = index + 1;
    else list.push({ item_id: box.item_id, from: index, to: index + 1 });
  });
  return list;
}

export interface Bay { number: number; from: number; to: number; fill: number; weight: number; lines: Array<{ item: Item; weight: number; volume: number }> }

/** The container cut into equal bays along its length; a box that spans two bays counts in both by its share. */
export function bays(load: Load | null, size: { length_mm: number; width_mm: number; height_mm: number }, items: Map<string, Item>): Bay[] {
  const count = size.length_mm < 8000 ? 4 : 6;
  const long = size.length_mm / count;
  return Array.from({ length: count }, (_, k) => {
    const from = k * long;
    const to = from + long;
    const lines = new Map<string, { item: Item; weight: number; volume: number }>();
    let volume = 0;
    let weight = 0;
    for (const box of load?.placements || []) {
      const inside = Math.min(to, box.x + box.l) - Math.max(from, box.x);
      const item = items.get(box.item_id);
      if (inside <= 0 || !item) continue;
      const part = inside * box.w * box.h;
      const mass = item.weight_kg * inside / box.l;
      volume += part;
      weight += mass;
      const line = lines.get(item.id) || { item, weight: 0, volume: 0 };
      line.weight += mass;
      line.volume += part;
      lines.set(item.id, line);
    }
    return { number: k + 1, from, to, fill: 100 * volume / (long * size.width_mm * size.height_mm), weight, lines: [...lines.values()].sort((a, b) => b.volume - a.volume) };
  });
}

/** Units of each item per container number. */
export function unitsPerContainer(result: Result | null): Map<string, Map<number, number>> {
  const table = new Map<string, Map<number, number>>();
  for (const load of result?.containers || []) {
    for (const box of load.placements) {
      const row = table.get(box.item_id) || new Map<number, number>();
      row.set(load.number, (row.get(load.number) || 0) + 1);
      table.set(box.item_id, row);
    }
  }
  return table;
}

export const millimetres = (container: Container) => ({
  length_mm: Math.floor(container.length_cm * 10 + 1e-6), width_mm: Math.floor(container.width_cm * 10 + 1e-6), height_mm: Math.floor(container.height_cm * 10 + 1e-6),
});

/** Two plans with the same text give the same result; the name does not matter. */
export const signature = (plan: LoadPlan) => JSON.stringify({ ...plan, name: '' });

export const emptyItem = (number: number): Item => ({
  id: `L${number}`, sku: '', name: '', length_cm: 0, width_cm: 0, height_cm: 0, weight_kg: 0, quantity: 1, rotation: 'upright', max_top_kg: null, stop: 1, customer: '', order: '', priority: false, enabled: true,
});

const inRange = (value: number, low: number, high: number) => Number.isFinite(value) && value >= low && value <= high;

/** The fields of a line the server would refuse. */
export function wrongFields(item: Item): Set<keyof Item> {
  const wrong = new Set<keyof Item>();
  if (!item.sku.trim()) wrong.add('sku');
  for (const field of ['length_cm', 'width_cm', 'height_cm'] as const) if (!inRange(item[field], 0.01, 2000)) wrong.add(field);
  if (!inRange(item.weight_kg, 0, 200000)) wrong.add('weight_kg');
  if (!inRange(item.quantity, 1, 3000) || !Number.isInteger(item.quantity)) wrong.add('quantity');
  if (!inRange(item.stop, 1, 20) || !Number.isInteger(item.stop)) wrong.add('stop');
  if (item.max_top_kg !== null && !inRange(item.max_top_kg, 0, 200000)) wrong.add('max_top_kg');
  if (item.un_number && !/^\s*(un\s*)?\d{4}\s*$/i.test(item.un_number)) wrong.add('un_number');
  return wrong;
}

// ---- Load distribution diagram ----

/** As engine.axle_terms: load on a group = tare + W * (a + b * centre), centre in millimetres from the front wall. */
export function axleTerms(container: Container) {
  const axles = container.axles;
  if (!axles) return [];
  const groups = axles.groups;
  const front = (axles.kind === 'rigid' ? groups[0].position_cm : axles.kingpin_cm) * 10;
  const rear = groups[groups.length - 1].position_cm * 10;
  const span = rear - front;
  const forward: [number, number] = [rear / span, -1 / span];
  const backward: [number, number] = [-front / span, 1 / span];
  const steer = axles.steer_share;
  const shares = axles.kind === 'rigid' ? [forward, backward]
    : [[forward[0] * steer, forward[1] * steer], [forward[0] * (1 - steer), forward[1] * (1 - steer)], backward];
  return groups.map((group, index) => ({ key: group.key, tare: group.tare_kg, limit: group.limit_kg, a: shares[index][0], b: shares[index][1] }));
}

/**
 * The most payload allowed with its centre of gravity at each point along the length, from 0 to the full length.
 * Vehicles with axles: the payload and every axle limit. Containers: the payload inside the band around the middle.
 */
export function limitAt(container: Container, settings: Settings, x: number): number {
  const length = millimetres(container).length_mm;
  const terms = axleTerms(container);
  let most = container.payload_kg;
  if (terms.length) {
    for (const term of terms) {
      const share = term.a + term.b * x;
      if (share > 1e-9) most = Math.min(most, Math.max(0, (term.limit - term.tare) / share));
    }
  } else if (Math.abs(x - length / 2) > (length * settings.centre_tolerance_pct) / 100 + 1e-6) {
    most = 0;
  }
  return most;
}

export function payloadLimit(container: Container, settings: Settings, points = 241): Array<[number, number]> {
  const length = millimetres(container).length_mm;
  return Array.from({ length: points }, (_, k) => {
    const x = (length * k) / (points - 1);
    return [x, limitAt(container, settings, x)];
  });
}

// ---- Moving boxes by hand ----

/** Sizes a box may take on the floor of the container, as the engine allows them. */
export function turns(item: Item): Array<[number, number, number]> {
  const [l, w, h] = [item.length_cm, item.width_cm, item.height_cm].map((side) => Math.ceil(side * 10 - 1e-6));
  const all: Array<[number, number, number]> = item.rotation === 'none' ? [[l, w, h]] : item.rotation === 'upright' ? [[l, w, h], [w, l, h]]
    : [[l, w, h], [w, l, h], [l, h, w], [h, l, w], [w, h, l], [h, w, l]];
  return all.filter((size, index) => all.findIndex((other) => other.join() === size.join()) === index);
}

const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;

/** Height at which a box with this footprint comes to rest: the top of the highest box below it. */
export function restingHeight(boxes: BoxPlace[], x: number, y: number, l: number, w: number, skip = -1): number {
  let top = 0;
  boxes.forEach((box, index) => {
    if (index !== skip && overlaps(x, x + l, box.x, box.x + box.l) && overlaps(y, y + w, box.y, box.y + box.w)) top = Math.max(top, box.z + box.h);
  });
  return top;
}

/** The box moved to (x, y), or turned, and set down on what is below it; it stays inside the walls. */
export function moved(boxes: BoxPlace[], index: number, size: { length_mm: number; width_mm: number; height_mm: number }, change: { dx?: number; dy?: number; turn?: [number, number, number] }): BoxPlace {
  const box = boxes[index];
  const [l, w, h] = change.turn ?? [box.l, box.w, box.h];
  const x = Math.max(0, Math.min(size.length_mm - l, box.x + (change.dx ?? 0)));
  const y = Math.max(0, Math.min(size.width_mm - w, box.y + (change.dy ?? 0)));
  return { ...box, x, y, l, w, h, z: restingHeight(boxes, x, y, l, w, index) };
}

/**
 * A place for one more box: on the floor or fully on boxes of one height, inside the container, touching nothing.
 * The lowest place wins, then the one nearest the doors, where goods for the first stop stand.
 */
export function freeSpot(
  boxes: BoxPlace[], item: Item, size: { length_mm: number; width_mm: number; height_mm: number }, allowed: (spot: BoxPlace) => boolean = () => true,
): BoxPlace | null {
  const xs = [...new Set([0, ...boxes.map((box) => box.x + box.l)])];
  const ys = [...new Set([0, ...boxes.map((box) => box.y + box.w)])];
  let best: BoxPlace | null = null;
  for (const [l, w, h] of turns(item)) {
    const candidatesX = [...xs, size.length_mm - l];
    const candidatesY = [...ys, size.width_mm - w];
    for (const x of candidatesX) {
      if (x < 0 || x + l > size.length_mm) continue;
      for (const y of candidatesY) {
        if (y < 0 || y + w > size.width_mm) continue;
        const z = restingHeight(boxes, x, y, l, w);
        if (z + h > size.height_mm || (best && (z > best.z || (z === best.z && x <= best.x)))) continue;
        let held = z === 0 ? l * w : 0;
        if (z > 0) {
          for (const box of boxes) {
            if (box.z + box.h !== z) continue;
            held += Math.max(0, Math.min(x + l, box.x + box.l) - Math.max(x, box.x)) * Math.max(0, Math.min(y + w, box.y + box.w) - Math.max(y, box.y));
          }
        }
        if (held !== l * w) continue;
        const place: BoxPlace = { item_id: item.id, x, y, z, l, w, h };
        if (allowed(place)) best = place;
      }
    }
  }
  return best;
}

/**
 * Whether a new box may stand at a spot, by the rules the verifier checks between two boxes:
 * no box below it that takes less weight on top, and the order of the stops at the doors.
 * The weight carried through a whole stack is left to the check on the server.
 */
export function spotRules(boxes: BoxPlace[], items: Map<string, Item>, settings: Settings) {
  return (spot: BoxPlace) => {
    const me = items.get(spot.item_id);
    if (!me) return false;
    let later = 0;
    for (const box of boxes) {
      const other = items.get(box.item_id);
      if (!other) continue;
      const alongX = overlaps(spot.x, spot.x + spot.l, box.x, box.x + box.l);
      const alongY = overlaps(spot.y, spot.y + spot.w, box.y, box.y + box.w);
      const alongZ = overlaps(spot.z, spot.z + spot.h, box.z, box.z + box.h);
      if (box.z + box.h === spot.z && alongX && alongY && other.max_top_kg !== null && other.max_top_kg < me.weight_kg) return false;
      if (!settings.unloading_order) continue;
      if (other.stop < me.stop) {
        // Goods of an earlier stop must come out first: nothing of this one between them and the doors, or on top of them.
        if (alongY && ((alongZ && spot.x >= box.x + box.l) || (spot.z >= box.z + box.h && alongX))) return false;
      } else if (other.stop > me.stop) {
        later = Math.max(later, box.x + box.l);
        if (alongY && alongZ && box.x >= spot.x + spot.l) return false;
      }
    }
    return !settings.unloading_order || spot.x + spot.l >= later - settings.reach_cm * 10;
  };
}

/** Units of each enabled item that are on no container of the draft. */
export function notLoaded(items: Item[], loads: BoxPlace[][]): Array<{ item: Item; quantity: number }> {
  const count = new Map<string, number>();
  for (const box of loads.flat()) count.set(box.item_id, (count.get(box.item_id) || 0) + 1);
  return items.filter((item) => item.enabled && item.quantity > (count.get(item.id) || 0)).map((item) => ({ item, quantity: item.quantity - (count.get(item.id) || 0) }));
}

/** Boxes drawn in a flat view, the ones nearest to the viewer last. */
export const fromAbove = (boxes: Placement[]) => [...boxes].sort((a, b) => a.z + a.h - b.z - b.h);
export const fromSide = (boxes: Placement[]) => [...boxes].sort((a, b) => a.y + a.w - b.y - b.w);
