// What the page works out from the load of a container.
import type { Container, Item, Load, Placement, Result } from './types';

export interface Size { length_mm: number; width_mm: number; height_mm: number }

export const millimetres = (container: Container): Size => ({
  length_mm: Math.floor(container.length_cm * 10 + 1e-6), width_mm: Math.floor(container.width_cm * 10 + 1e-6), height_mm: Math.floor(container.height_cm * 10 + 1e-6),
});

/** Boxes of one item that are loaded one after another: one step for the warehouse team. */
export interface Step { item_id: string; from: number; to: number }

export function steps(load: Pick<Load, 'placements'> | null): Step[] {
  const list: Step[] = [];
  load?.placements.forEach((box, index) => {
    const last = list[list.length - 1];
    if (last && last.item_id === box.item_id) last.to = index + 1;
    else list.push({ item_id: box.item_id, from: index, to: index + 1 });
  });
  return list;
}

export interface Bay { number: number; from: number; to: number; fill: number; weight: number; lines: Array<{ item: Item; weight: number; volume: number; fill: number }> }

/** The container cut into equal bays along its length; a box that spans two bays counts in both by its share. */
export function bays(load: Pick<Load, 'placements'> | null, size: Size, items: Map<string, Item>): Bay[] {
  const count = size.length_mm < 8000 ? 4 : 6;
  const long = size.length_mm / count;
  const whole = long * size.width_mm * size.height_mm;
  return Array.from({ length: count }, (_, k) => {
    const from = k * long;
    const to = from + long;
    const lines = new Map<string, Bay['lines'][number]>();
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
      const line = lines.get(item.id) || { item, weight: 0, volume: 0, fill: 0 };
      line.weight += mass;
      line.volume += part;
      line.fill = 100 * line.volume / whole;
      lines.set(item.id, line);
    }
    return { number: k + 1, from, to, fill: 100 * volume / whole, weight, lines: [...lines.values()].sort((a, b) => b.volume - a.volume) };
  });
}

/** Units of each item per container number. */
export function unitsPerContainer(result: Pick<Result, 'containers'> | null): Map<string, Map<number, number>> {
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

/** Nothing better is possible: everything is loaded into the smallest number the volume and the weight allow. */
export const isProven = (result: Result) => result.left_over.length === 0 && result.summary.containers === result.summary.fewest_possible;

/** Boxes drawn in a flat view, the ones nearest to the viewer last. */
export const fromAbove = <Box extends Placement>(boxes: Box[]) => [...boxes].sort((a, b) => a.z + a.h - b.z - b.h);
export const fromSide = <Box extends Placement>(boxes: Box[]) => [...boxes].sort((a, b) => a.y + a.w - b.y - b.w);
