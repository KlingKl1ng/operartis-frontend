// The goods of a plan: what a line needs to be complete, and the sums over the ticked lines.
import type { Item, LoadPlan } from './types';

export const MOST_LINES = 500;
export const MOST_UNITS = 3000;
export const MOST_STOPS = 20;
const LONGEST_CM = 2000;
const HEAVIEST_KG = 200000;

export const emptyItem = (number: number): Item => ({
  id: `L${number}`, sku: '', name: '', length_cm: 0, width_cm: 0, height_cm: 0, weight_kg: 0, quantity: 1, rotation: 'upright', max_top_kg: null, stop: 1, customer: '', order: '', priority: false, enabled: true,
});
/** The number for the next new line, above every number in use. */
export const nextNumber = (items: Item[]) => Math.max(0, ...items.map((item) => Number(item.id.replace(/\D/g, '')) || 0)) + 1;

const inRange = (value: number, low: number, high: number) => Number.isFinite(value) && value >= low && value <= high;

/** The fields of a line the server would refuse. */
export function wrongFields(item: Item): Set<keyof Item> {
  const wrong = new Set<keyof Item>();
  if (!item.sku.trim()) wrong.add('sku');
  for (const field of ['length_cm', 'width_cm', 'height_cm'] as const) if (!inRange(item[field], 0.01, LONGEST_CM)) wrong.add(field);
  if (!inRange(item.weight_kg, 0, HEAVIEST_KG)) wrong.add('weight_kg');
  if (!inRange(item.quantity, 1, MOST_UNITS) || !Number.isInteger(item.quantity)) wrong.add('quantity');
  if (!inRange(item.stop, 1, MOST_STOPS) || !Number.isInteger(item.stop)) wrong.add('stop');
  if (item.max_top_kg !== null && !inRange(item.max_top_kg, 0, HEAVIEST_KG)) wrong.add('max_top_kg');
  if (item.un_number && !/^\s*(un\s*)?\d{4}\s*$/i.test(item.un_number)) wrong.add('un_number');
  return wrong;
}

export interface Sums { lines: number; units: number; stops: number; kg: number; m3: number }
export function sums(items: Item[]): Sums {
  const ticked = items.filter((item) => item.enabled);
  return {
    lines: ticked.length,
    units: ticked.reduce((sum, item) => sum + (item.quantity || 0), 0),
    stops: new Set(ticked.map((item) => item.stop)).size,
    kg: ticked.reduce((sum, item) => sum + item.weight_kg * item.quantity, 0),
    m3: ticked.reduce((sum, item) => sum + (item.length_cm * item.width_cm * item.height_cm * item.quantity) / 1e6, 0),
  };
}

/** Two plans with the same text give the same result; the name does not matter. */
export const signature = (plan: LoadPlan) => JSON.stringify({ ...plan, name: '' });

export const matches = (item: Item, query: string) => {
  const words = query.trim().toLowerCase();
  return !words || `${item.sku} ${item.name} ${item.customer} ${item.order}`.toLowerCase().includes(words);
};
