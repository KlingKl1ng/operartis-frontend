// The list of items: what is shown and in which order.
import type { ClassCode, Item } from './types';

export type SortKey = 'class' | 'sku' | 'totalValue' | 'cumPct' | 'cv' | 'avgDemand' | 'pattern';
export interface Sort { key: SortKey; down: boolean }
export const FIRST_SORT: Sort = { key: 'class', down: false };

/** A column is sorted upwards first, a column of amounts from the largest down; the same column again turns it round. */
export const nextSort = (sort: Sort, key: SortKey): Sort => (sort.key === key ? { key, down: !sort.down } : { key, down: key === 'totalValue' || key === 'cv' || key === 'avgDemand' });

export interface Ranked { item: Item; rank: number }
export interface Filter { query: string; code: ClassCode | null; top: number | null }

const number = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);
// One collator for all comparisons: making one per comparison is what costs time in a long list.
const names = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const byName = (one: Item, two: Item) => names.compare(String(one.sku), String(two.sku));
const byLetters = (one: string, two: string) => (one < two ? -1 : one > two ? 1 : 0);
const orders: Record<SortKey, (one: Item, two: Item) => number> = {
  sku: byName,
  class: (one, two) => byLetters(one.class, two.class),
  // The pattern is how steady the demand is: the class first, then the variation itself.
  pattern: (one, two) => byLetters(one.xyz, two.xyz) || number(one.cv) - number(two.cv),
  totalValue: (one, two) => number(one.totalValue) - number(two.totalValue),
  cumPct: (one, two) => number(one.cumPct) - number(two.cumPct),
  cv: (one, two) => number(one.cv) - number(two.cv),
  avgDemand: (one, two) => number(one.avgDemand) - number(two.avgDemand),
};

/** `items` in the order of their value, as the server gives them: the place is the rank. */
export function listItems(items: readonly Item[], filter: Filter, sort: Sort): Ranked[] {
  const wanted = filter.query.trim().toLowerCase();
  const rows = items.map((item, index) => ({ item, rank: index + 1 })).filter(({ item, rank }) => (
    (!wanted || String(item.sku).toLowerCase().includes(wanted)) && (!filter.code || item.class === filter.code) && (filter.top == null || rank <= filter.top)
  ));
  const order = orders[sort.key];
  const way = sort.down ? -1 : 1;
  return rows.sort((one, two) => (order(one.item, two.item) || byName(one.item, two.item)) * way);
}
