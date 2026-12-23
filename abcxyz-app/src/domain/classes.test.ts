import { describe, expect, test } from 'vitest';
import { AXES, CLASSES, classify, FIRST_LIMITS, matrixOf, moveLimit } from './classes';
import type { Item, Limits, Matrix } from './types';
import server from './server-answers.json';

const items = server.items as unknown as Item[];

describe('the classes', () => {
  // server-answers.json holds real answers of backend/abcxyz.py for the example data, for four settings of the limits.
  test.each(server.answers.map((answer) => [Object.values(answer.limits).join(' / '), answer] as const))('are the ones the server gives at %s', (_, answer) => {
    const sorted = items.map((item) => classify(item, answer.limits as Limits));
    expect(sorted.map((item) => item.class)).toEqual(answer.classes);
    const matrix = matrixOf(sorted);
    for (const code of CLASSES) {
      const want = (answer.matrix as Matrix)[code];
      expect(matrix[code].count).toBe(want.count);
      expect(matrix[code].value).toBeCloseTo(want.value, 4);
      expect(matrix[code].pctCount).toBeCloseTo(want.pctCount, 9);
      expect(matrix[code].pctValue).toBeCloseTo(want.pctValue, 9);
    }
  });
  test('are the ones the server gives for data with returns, zeros and gaps', () => {
    const answer = server.odd as unknown as { analysis_data: Item[]; matrix: Matrix };
    const sorted = answer.analysis_data.map((item) => classify(item, FIRST_LIMITS));
    expect(sorted).toEqual(answer.analysis_data);
    expect(matrixOf(sorted)).toEqual(answer.matrix);
  });
  test('are all empty without items', () => {
    expect(matrixOf([]).AX).toEqual({ count: 0, value: 0, pctCount: 0, pctValue: 0 });
  });
});

describe('moving a limit', () => {
  const at = (a: number, b: number, x = 0.5, y = 1): Limits => ({ a, b, x, y });
  test('keeps to its steps and its range', () => {
    expect(moveLimit(FIRST_LIMITS, AXES.abc, 'low', 72.4)).toEqual(at(72, 95));
    expect(moveLimit(FIRST_LIMITS, AXES.abc, 'low', 3)).toEqual(at(10, 95));
    expect(moveLimit(FIRST_LIMITS, AXES.xyz, 'low', 0.33)).toEqual(at(80, 95, 0.35, 1));
    expect(moveLimit(FIRST_LIMITS, AXES.xyz, 'high', 9)).toEqual(at(80, 95, 0.5, 3));
  });
  test('pushes the other limit along', () => {
    expect(moveLimit(at(80, 82), AXES.abc, 'low', 90)).toEqual(at(90, 91));
    expect(moveLimit(at(80, 95), AXES.abc, 'high', 60)).toEqual(at(59, 60));
    expect(moveLimit(at(80, 95), AXES.xyz, 'low', 1.2)).toEqual(at(80, 95, 1.2, 1.3));
    expect(moveLimit(at(80, 95), AXES.xyz, 'high', 0.2)).toEqual(at(80, 95, 0.1, 0.2));
  });
  test('the usual splits can all be set by hand', () => {
    for (const axis of Object.values(AXES)) for (const [low, high] of axis.presets) {
      const set = moveLimit(moveLimit(FIRST_LIMITS, axis, 'high', high), axis, 'low', low);
      expect([set[axis.low.key], set[axis.high.key]]).toEqual([low, high]);
    }
  });
});
