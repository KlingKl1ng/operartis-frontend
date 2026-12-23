// The Pareto curve: how much of the value the most valuable items carry together.
import type { Abc, Measured } from './types';

export interface Point { items: number; value: number }
const percent = (value: number) => Math.max(0, Math.min(100, value));
const MOST_POINTS = 300;

/**
 * The curve in three parts, one per class. Two parts share the point where the curve crosses their limit, even when
 * no item sits exactly there, so the colour changes on the line of the limit.
 */
export function curveParts(items: readonly Measured[], a: number, b: number): Record<Abc, Point[]> {
  const parts: Record<Abc, Point[]> = { A: [], B: [], C: [] };
  if (!items.length) return parts;
  const step = Math.max(1, Math.ceil(items.length / MOST_POINTS));
  const kept = new Set([items.length - 1]);
  for (let index = 0; index < items.length; index += step) kept.add(index);
  // The items on either side of a limit always stay, so thinning never moves the crossing.
  for (const limit of [a, b]) {
    const over = items.findIndex((item) => item.cumPct > limit);
    if (over >= 0) { kept.add(over); if (over > 0) kept.add(over - 1); }
  }
  const points: Point[] = [{ items: 0, value: 0 }, ...[...kept].sort((one, two) => one - two).map((index) => ({ items: percent(items[index].itemPct), value: percent(items[index].cumPct) }))];
  const classOf = (value: number): Abc => (value <= a ? 'A' : value <= b ? 'B' : 'C');
  points.forEach((point, index) => {
    const before = points[index - 1];
    let from: Abc = before ? classOf(before.value) : 'A';
    const to = classOf(point.value);
    // One long step can cross both limits.
    for (const [limit, next] of [[a, 'B'], [b, 'C']] as const) {
      if (from === to || next <= from || next > to) continue;
      const share = (limit - before.value) / (point.value - before.value);
      const crossing = { items: before.items + share * (point.items - before.items), value: limit };
      if (parts[from].at(-1)?.value !== limit) parts[from].push(crossing);
      parts[next].push(crossing);
      from = next;
    }
    parts[to].push(point);
  });
  return parts;
}

/** The most valuable items up to one of them. */
export interface Cut { count: number; items: number; value: number; next: { count: number; value: number } | null }

export function cutOf(items: readonly Measured[], count: number): Cut | null {
  if (!items.length) return null;
  const rank = Math.min(items.length, Math.max(1, count));
  const item = items[rank - 1];
  const following = items[rank];
  return { count: rank, items: item.itemPct, value: item.cumPct, next: following ? { count: rank + 1, value: following.cumPct } : null };
}

/** The cut nearest to a place on the axis of items, in percent. */
export const cutAt = (items: readonly Measured[], share: number) => cutOf(items, Math.round((share * items.length) / 100));
