// What the views work out from a plan and its result.
import type { Container, Item, Load, LoadPlan, Placement, Result } from './types';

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
  return wrong;
}

/** Boxes drawn in a flat view, the ones nearest to the viewer last. */
export const fromAbove = (boxes: Placement[]) => [...boxes].sort((a, b) => a.z + a.h - b.z - b.h);
export const fromSide = (boxes: Placement[]) => [...boxes].sort((a, b) => a.y + a.w - b.y - b.w);
