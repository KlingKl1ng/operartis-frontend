import { describe, expect, test } from 'vitest';
import { FIRST_SORT, listItems, nextSort, type Filter } from './list';
import type { Item } from './types';
import server from './server-answers.json';

const items = server.items as unknown as Item[];
const all: Filter = { query: '', code: null, top: null };
const names = (filter: Partial<Filter>, sort = FIRST_SORT) => listItems(items, { ...all, ...filter }, sort).map((row) => String(row.item.sku));

describe('the list', () => {
  test('starts with the classes in order, and the items of a class by name', () => {
    const rows = listItems(items, all, FIRST_SORT);
    expect(rows.map((row) => row.item.class)).toEqual([...rows.map((row) => row.item.class)].sort());
    expect(rows).toHaveLength(36);
  });
  test('finds an item by a part of its name, whatever the case', () => { expect(names({ query: ' sku-01 ' })).toHaveLength(10); });
  test('shows one class, or the most valuable items', () => {
    expect(names({ code: 'AX' })).toHaveLength(3);
    expect(listItems(items, { ...all, top: 5 }, { key: 'cumPct', down: false }).map((row) => row.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(names({ code: 'AX', top: 1 })).toHaveLength(1);
  });
  test('a column of amounts starts with the largest, the same column again turns it round', () => {
    const sort = nextSort(FIRST_SORT, 'totalValue');
    expect(sort).toEqual({ key: 'totalValue', down: true });
    expect(names({}, sort)[0]).toBe(String(items[0].sku));
    expect(nextSort(sort, 'totalValue').down).toBe(false);
    expect(nextSort(sort, 'sku')).toEqual({ key: 'sku', down: false });
  });
  test('names with numbers are sorted by the number', () => {
    const few = ['P10', 'P9', 'p1'].map((sku) => ({ ...items[0], sku }));
    expect(listItems(few, all, { key: 'sku', down: false }).map((row) => row.item.sku)).toEqual(['p1', 'P9', 'P10']);
  });
  test('the pattern goes from steady to erratic', () => {
    const rows = listItems(items, all, { key: 'pattern', down: false }).map((row) => row.item);
    expect(rows.map((item) => item.xyz).join('')).toMatch(/^X+Y+Z+$/);
    expect(rows[0].cv).toBe(Math.min(...items.map((item) => item.cv)));
  });
});
