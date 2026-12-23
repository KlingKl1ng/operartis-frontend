// The nine classes. The server measures every item (value, cumulative share, variation); where the limits lie only
// decides which class an item falls into. So the page sorts the measured items itself when a limit moves, by the same
// rule as the server (backend/abcxyz.py, _classify), and the picture follows the hand.
import type { Abc, ClassCode, Item, Limits, Matrix, Measured, Xyz } from './types';

export const ABC: Abc[] = ['A', 'B', 'C'];
export const XYZ: Xyz[] = ['X', 'Y', 'Z'];
export const CLASSES = ABC.flatMap((abc) => XYZ.map((xyz) => `${abc}${xyz}` as ClassCode));

export function classify(item: Measured, limits: Limits): Item {
  const abc: Abc = item.cumPct <= limits.a ? 'A' : item.cumPct <= limits.b ? 'B' : 'C';
  const xyz: Xyz = item.cv <= limits.x ? 'X' : item.cv <= limits.y ? 'Y' : 'Z';
  return { ...item, class: `${abc}${xyz}`, abc, xyz };
}

export function matrixOf(items: readonly Item[]): Matrix {
  const all = items.reduce((sum, item) => sum + item.totalValue, 0);
  const matrix = Object.fromEntries(CLASSES.map((code) => [code, { count: 0, value: 0, pctCount: 0, pctValue: 0 }])) as Matrix;
  for (const item of items) { const cell = matrix[item.class]; cell.count += 1; cell.value += item.totalValue; }
  for (const code of CLASSES) {
    const cell = matrix[code];
    cell.pctCount = items.length ? (cell.count / items.length) * 100 : 0;
    cell.pctValue = all ? (cell.value / all) * 100 : 0;
  }
  return matrix;
}

export const FIRST_LIMITS: Limits = { a: 80, b: 95, x: 0.5, y: 1 };

/** One of the two axes: its two limits, how far each may go, and the usual ways to split it. */
export interface Axis {
  max: number;
  step: number;
  /** The least distance between the two limits. */
  gap: number;
  low: { key: 'a' | 'x'; min: number; max: number };
  high: { key: 'b' | 'y'; min: number; max: number };
  presets: Array<[low: number, high: number]>;
}
export const AXES: Record<'abc' | 'xyz', Axis> = {
  abc: { max: 100, step: 1, gap: 1, low: { key: 'a', min: 10, max: 90 }, high: { key: 'b', min: 11, max: 99 }, presets: [[70, 90], [80, 95], [90, 98]] },
  xyz: { max: 3, step: 0.05, gap: 0.1, low: { key: 'x', min: 0.1, max: 1.5 }, high: { key: 'y', min: 0.2, max: 3 }, presets: [[0.25, 0.5], [0.5, 1], [0.75, 1.5]] },
};

const clean = (value: number) => Math.round(value * 100) / 100;
const between = (value: number, { min, max }: { min: number; max: number }) => Math.min(Math.max(value, min), max);

/** Moves one limit. It pushes the other along rather than passing it, so the order of the classes always holds. */
export function moveLimit(limits: Limits, axis: Axis, which: 'low' | 'high', to: number): Limits {
  const wanted = Math.round(to / axis.step) * axis.step;
  const { low, high } = axis;
  if (which === 'low') {
    const value = clean(between(wanted, low));
    return { ...limits, [low.key]: value, [high.key]: clean(Math.min(Math.max(limits[high.key], value + axis.gap), high.max)) };
  }
  const value = clean(between(wanted, high));
  return { ...limits, [high.key]: value, [low.key]: clean(Math.max(Math.min(limits[low.key], value - axis.gap), low.min)) };
}
