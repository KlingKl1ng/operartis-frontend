import { describe, expect, test } from 'vitest';
import { curveParts, cutAt, cutOf } from './pareto';
import type { Measured } from './types';
import server from './server-answers.json';

const items = server.items as unknown as Measured[];
const made = (values: number[]): Measured[] => {
  const all = values.reduce((sum, value) => sum + value, 0);
  let running = 0;
  return values.map((value, index) => { running += value; return { sku: `I${index + 1}`, cost: 1, demandHistory: [value], totalQty: value, totalValue: value, avgDemand: value, cv: 0, cumPct: (running / all) * 100, itemPct: ((index + 1) / values.length) * 100 }; });
};

describe('the Pareto curve', () => {
  test('starts at nothing, ends at everything and changes class on the limits', () => {
    const parts = curveParts(items, 80, 95);
    expect(parts.A[0]).toEqual({ items: 0, value: 0 });
    expect(parts.C.at(-1)).toEqual({ items: 100, value: 100 });
    expect(parts.A.at(-1)?.value).toBe(80);
    expect(parts.B[0]).toEqual(parts.A.at(-1));
    expect(parts.B.at(-1)?.value).toBe(95);
    expect(parts.C[0]).toEqual(parts.B.at(-1));
    const all = [...parts.A, ...parts.B, ...parts.C];
    for (let index = 1; index < all.length; index++) { expect(all[index].items).toBeGreaterThanOrEqual(all[index - 1].items); expect(all[index].value).toBeGreaterThanOrEqual(all[index - 1].value); }
  });
  test('an item exactly on a limit still belongs to the class below it', () => {
    const three = made([80, 15, 5]);
    const parts = curveParts(three, 80, 95);
    const [one, two] = three.map((item) => ({ items: item.itemPct, value: item.cumPct }));
    expect(parts.A).toEqual([{ items: 0, value: 0 }, one]);
    expect(parts.B).toEqual([{ items: expect.closeTo(one.items, 9), value: 80 }, two]);
    expect(parts.C[0]).toEqual({ items: expect.closeTo(two.items, 9), value: 95 });
  });
  test('one item can jump over both limits', () => {
    const parts = curveParts(made([100]), 80, 95);
    expect(parts.A.at(-1)).toEqual({ items: 80, value: 80 });
    expect(parts.B).toEqual([{ items: 80, value: 80 }, { items: 95, value: 95 }]);
    expect(parts.C.at(-1)).toEqual({ items: 100, value: 100 });
  });
  test('thinning a long list leaves the crossings where they are', () => {
    const long = made(Array.from({ length: 5000 }, (_, index) => 1000 / (index + 1)));
    const over = long.findIndex((item) => item.cumPct > 80);
    const parts = curveParts(long, 80, 95);
    expect(parts.A.length + parts.B.length + parts.C.length).toBeLessThan(320);
    expect(parts.A.at(-1)!.items).toBeGreaterThan(long[over - 1].itemPct);
    expect(parts.A.at(-1)!.items).toBeLessThan(long[over].itemPct);
  });
  test('without items there is no curve', () => { expect(curveParts([], 80, 95)).toEqual({ A: [], B: [], C: [] }); });
});

describe('the most valuable items up to a place on the curve', () => {
  test('is the nearest real item, never none', () => {
    expect(cutAt(items, 0)?.count).toBe(1);
    expect(cutAt(items, 20)?.count).toBe(7);
    expect(cutAt(items, 100)).toMatchObject({ count: 36, value: 100, next: null });
    expect(cutAt([], 50)).toBeNull();
  });
  test('knows the item after it', () => {
    const cut = cutOf(items, 7)!;
    expect(cut.next).toEqual({ count: 8, value: items[7].cumPct });
  });
});
