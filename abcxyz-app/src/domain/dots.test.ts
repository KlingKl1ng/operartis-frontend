import { describe, expect, test } from 'vitest';
import { placeDots, type Field } from './dots';
import type { ClassCode, Item } from './types';
import server from './server-answers.json';

const field: Field = { width: 240, height: 170, left: 16, right: 16, top: 60, bottom: 40 };
const many = (code: ClassCode, count: number) => Array.from({ length: count }, () => ({ class: code }) as Item);

describe('the dots', () => {
  test('are one per item and stay inside their field', () => {
    const { dots, perDot, pitch } = placeDots(server.items as unknown as Item[], field);
    expect(perDot).toBe(1);
    expect(dots).toHaveLength(36);
    expect(new Set(dots.map((dot) => dot.key)).size).toBe(36);
    for (const dot of dots) {
      const column = 'XYZ'.indexOf(dot.code[1]);
      const row = 'ABC'.indexOf(dot.code[0]);
      expect(dot.x - pitch / 2).toBeGreaterThanOrEqual(column * 240 + 16);
      expect(dot.x + pitch / 2).toBeLessThanOrEqual((column + 1) * 240 - 16);
      expect(dot.y + pitch / 2).toBeLessThanOrEqual((row + 1) * 170 - 40);
    }
    expect(new Set(dots.map((dot) => `${dot.x} ${dot.y}`)).size).toBe(36);
  });
  test('get smaller before one stands for several items', () => {
    const some = placeDots(many('CZ', 200), field);
    expect(some.perDot).toBe(1);
    expect(some.pitch).toBeLessThan(13);
    const lots = placeDots([...many('CZ', 40000), ...many('AX', 3)], field);
    expect(lots.perDot).toBeGreaterThanOrEqual(100);
    expect(lots.dots.length).toBeLessThan(400);
    expect(lots.dots.filter((dot) => dot.code === 'AX')).toHaveLength(1);
  });
  test('without items there are none', () => { expect(placeDots([], field).dots).toEqual([]); });
});
