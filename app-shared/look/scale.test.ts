import { describe, expect, test } from 'vitest';
import { areaBetween, leastRange, linePath, lonePoints, moved, niceTicks, resized, thinOut, valueRange, whole, zoomed } from './scale';

const same = (value: number) => value;

describe('the scale of a chart', () => {
  test('ticks are round and stay inside the range', () => {
    expect(niceTicks(0, 1000)).toEqual([0, 200, 400, 600, 800, 1000]);
    expect(niceTicks(1180, 1490, 4)).toEqual([1200, 1300, 1400]);
    expect(niceTicks(-0.3, 0.3, 3)).toEqual([-0.2, 0, 0.2]);
    expect(niceTicks(5, 5)).toEqual([5]);
    expect(niceTicks(Number.NaN, 4)).toEqual([0]);
  });

  test('the range starts at zero only when the values come near it, and never cuts a negative one off', () => {
    expect(valueRange([[0, 100]])[0]).toBe(0);
    expect(valueRange([[20, 100]])[0]).toBe(0);
    expect(valueRange([[900, 1000]])[0]).toBeGreaterThan(800);
    expect(valueRange([[900, 1000]], true)[0]).toBe(0);
    expect(valueRange([[-5, 10], [null, undefined, Number.NaN]])[0]).toBeLessThan(-5);
    expect(valueRange([[null]])).toEqual([0, 1]);
    expect(valueRange([[0, 0]])).toEqual([0, 1]);
    expect(valueRange([[7, 7]])).toEqual([0, 7]);
  });
});

describe('the lines of a chart', () => {
  test('a gap breaks the line and is never drawn as zero', () => {
    expect(linePath([1, 2, null, 4, 5], same, same)).toBe('M0 1L1 2M3 4L4 5');
    expect(linePath([null, undefined, Number.NaN], same, same)).toBe('');
  });

  test('a value without neighbours is found, so that it can be shown as a dot', () => {
    expect(lonePoints([null, 3, null, 4, 5, null, 6])).toEqual([1, 6]);
    expect(lonePoints([1, 2, 3])).toEqual([]);
  });

  test('the area between two lines covers only periods where both have a value', () => {
    expect(areaBetween([1, 2, null, 4, 5], [0, 0, 0, 0, null], same, same)).toBe('M0 1L1 2L1 0L0 0Z');
    expect(areaBetween([1, null, 3], [1, 2, 3], same, same)).toBe('');
  });

  test('a long history keeps its highest and lowest values when it is drawn small', () => {
    const values = Array.from({ length: 5000 }, (_, index) => (index === 2503 ? 999 : index === 4001 ? -50 : index % 10));
    const kept = thinOut(values, 400);
    expect(kept.length).toBeLessThanOrEqual(402);
    expect(kept.some((point) => point.index === 2503 && point.value === 999)).toBe(true);
    expect(kept.some((point) => point.index === 4001 && point.value === -50)).toBe(true);
    expect(kept.every((point, index) => !index || point.index > kept[index - 1].index)).toBe(true);
    expect(thinOut([1, null, 3], 400)).toEqual([{ index: 0, value: 1 }, { index: 1, value: null }, { index: 2, value: 3 }]);
  });
});

describe('the part of the history shown', () => {
  test('zooming keeps its place and always changes something, within the history', () => {
    const near = zoomed(whole(101), 0.5, 1, 101);
    expect(near).toEqual({ start: 50, end: 100 });
    const back = zoomed(near, 4, 0.5, 101);
    expect(back).toEqual({ start: 0, end: 100 });
    const least = zoomed({ start: 10, end: 10 + leastRange(101) }, 0.5, 0.5, 101);
    expect(least.end - least.start).toBe(leastRange(101));
  });

  test('moving and resizing never leave the history or fold the part over', () => {
    expect(moved({ start: 10, end: 30 }, -50, 101)).toEqual({ start: 0, end: 20 });
    expect(moved({ start: 10, end: 30 }, 500, 101)).toEqual({ start: 80, end: 100 });
    expect(resized({ start: 10, end: 30 }, 'start', 90, 101).start).toBe(30 - leastRange(101));
    expect(resized({ start: 10, end: 30 }, 'end', -5, 101).end).toBe(10 + leastRange(101));
    expect(resized({ start: 10, end: 30 }, 'end', 400, 101).end).toBe(100);
  });
});
