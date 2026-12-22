import { describe, expect, it } from 'vitest';
import { ITEMS, createAbcxyz, mostValuable, shareOf } from './abcxyz';
import { BOXES, HEIGHT, createContainer, load, shortest as shortestLoad } from './container';
import { SOLD, createForecasting, errorOf, formula } from './forecasting';
import { createInventory, leanest, levels } from './inventory';
import type { Puzzle } from './puzzle';
import { CUSTOMERS, ORDERS, createRouting, lengthOf, shortest } from './routing';
import { allGood, check as checkTheatres, createSurgery } from './surgery';
import { ROSTER, check as checkRoster, createWorkforce, repair } from './workforce';

const all: Record<string, () => Puzzle> = { forecasting: createForecasting, inventory: createInventory, abcxyz: createAbcxyz, routing: createRouting, container: createContainer, workforce: createWorkforce, surgery: createSurgery };

describe.each(Object.entries(all))('%s', (_name, create) => {
  const pressable = (puzzle: Puzzle) => puzzle.view('en').pieces.filter(({ label }) => label);

  it('keeps every piece on the field, before, during and after', () => {
    const puzzle = create();
    const inside = () => puzzle.view('de').pieces.forEach(({ id, x, y, w = 0, h = 0 }) => {
      for (const value of [x, y]) expect(value, id).toBeGreaterThanOrEqual(-0.01);
      for (const value of [x + w, y + h]) expect(value, id).toBeLessThanOrEqual(100.01);
    });
    inside();
    for (const { id } of pressable(puzzle)) { puzzle.press(id, { up: 0.6 }); inside(); }
    puzzle.solve();
    inside();
  });

  it('keeps the same pieces to press, says something in every language, and can start again', () => {
    const puzzle = create();
    const first = puzzle.view('en');
    const ids = pressable(puzzle).map(({ id }) => id);
    puzzle.press(ids[0], { up: 0.4 });
    expect(puzzle.view('en')).not.toEqual(first);
    puzzle.solve();
    expect(pressable(puzzle).map(({ id }) => id).sort()).toEqual([...ids].sort());
    const results = (['en', 'vi', 'de'] as const).map((lang) => puzzle.view(lang).result);
    expect(new Set(results).size).toBe(3);
    expect(results.join()).not.toMatch(/undefined|NaN|ràng buộc/);
    puzzle.start();
    expect(puzzle.view('en')).toEqual(first);
  });
});

describe('the best plans are the best ones', () => {
  it('routing: no change of two customers makes the route shorter, and the usual way is longer', () => {
    const best = shortest();
    expect([...best].sort((a, b) => a - b)).toEqual([...CUSTOMERS.keys()]);
    expect(ORDERS).toBe(3628800);
    for (let i = 0; i < best.length; i++) for (let j = 0; j < i; j++) {
      const other = best.slice();
      [other[i], other[j]] = [other[j], other[i]];
      expect(lengthOf(other)).toBeGreaterThanOrEqual(lengthOf(best) - 1e-9);
    }
    const nearest: number[] = [];
    while (nearest.length < CUSTOMERS.length) {
      const next = [...CUSTOMERS.keys()].filter((stop) => !nearest.includes(stop)).sort((a, b) => step(nearest, a) - step(nearest, b))[0];
      nearest.push(next);
    }
    expect(lengthOf(nearest)).toBeGreaterThan(lengthOf(best) * 1.05);
  });
  const step = (route: number[], stop: number) => {
    const from = CUSTOMERS[route[route.length - 1]] ?? { x: 50, y: 50 };
    return Math.hypot((from.x - CUSTOMERS[stop].x) * (4 / 3), from.y - CUSTOMERS[stop].y);
  };

  it('container: boxes neither overlap nor stick out, and few orders are as short', () => {
    const { order, length, orders, asGood } = shortestLoad();
    expect([orders, asGood, length]).toEqual([40320, 24, 14]);
    const { places } = load(order);
    const cells = [...places].flatMap(([box, { x, y }]) => Array.from({ length: BOXES[box][0] * BOXES[box][1] }, (_, i) => `${x + (i % BOXES[box][0])}/${y + Math.floor(i / BOXES[box][0])}`));
    expect(new Set(cells).size).toBe(cells.length);
    expect(Math.max(...cells.map((cell) => Number(cell.split('/')[1])))).toBeLessThan(HEIGHT);
  });

  it('surgery: exactly two plans fit', () => {
    expect(allGood()).toHaveLength(2);
    expect(checkTheatres(allGood()[0])).toEqual({ waiting: 0, overtime: 0, wrong: 0 });
  });

  it('workforce: the week was fine before, and is again after four changes', () => {
    expect(checkRoster(ROSTER)).toMatchObject({ good: true, changes: 0 });
    expect(checkRoster(repair())).toMatchObject({ good: true, changes: 4 });
  });

  it('inventory: the leanest plan never runs out, and leaving out or delaying an order would', () => {
    const best = leanest();
    expect(Math.min(...levels(best))).toBeGreaterThanOrEqual(0);
    for (const week of best) {
      const later = new Set(best);
      later.delete(week);
      expect(Math.min(...levels(later))).toBeLessThan(0);
    }
  });

  it('forecasting: the formula beats a guess that forgets the season', () => {
    expect(errorOf(SOLD)).toBe(0);
    expect(errorOf(formula())).toBeLessThan(0.08);
    expect(errorOf(Array(6).fill(304))).toBeGreaterThan(errorOf(formula()));
  });

  it('abcxyz: neither the dearest nor the most sold items are the most valuable ones', () => {
    const by = (value: 0 | 1) => [...ITEMS.keys()].sort((a, b) => ITEMS[b][value] - ITEMS[a][value]).slice(0, 3);
    expect(shareOf(mostValuable())).toBeGreaterThan(0.55);
    for (const picks of [by(0), by(1)]) expect(shareOf(picks)).toBeLessThan(shareOf(mostValuable()) - 0.1);
  });
});
