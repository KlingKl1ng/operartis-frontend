import { describe, expect, test } from 'vitest';
import { SERIES } from '../../../app-shared/look/series';
import { box, item, own, plan, result, truck, truckLoad } from '../testing/example';
import { firstMode, palette } from './colors';
import { matches, nextNumber, signature, sums, wrongFields } from './goods';
import { bays, isProven, millimetres, steps, unitsPerContainer } from './load';
import { freeSpot, moved, notLoaded, restingHeight, sameTurn, spotRules, turns } from './moving';
import { DEFAULT_SETTINGS, type Result } from './types';
import { besideMiddle, limitAt, payloadLimit, weightPath, weightState } from './weight';

describe('a load', () => {
  test('neighbouring boxes of one item are one loading step', () => {
    const found = steps({ placements: [box('a', 0), box('a', 1000), box('b', 2000), box('a', 3000)] });
    expect(found.map((step) => [step.item_id, step.from, step.to])).toEqual([['a', 0, 2], ['b', 2, 3], ['a', 3, 4]]);
  });
  test('a box shares its weight between the bays it stands in', () => {
    const found = bays({ placements: [box('a', 500)] }, millimetres(own), new Map([['a', item('a', { weight_kg: 30 })]]));
    expect(found.reduce((sum, bay) => sum + bay.weight, 0)).toBeCloseTo(30);
    expect(found.map((bay) => bay.lines.length)).toEqual([1, 0, 0, 0]);
  });
  test('units are counted for each container', () => {
    expect([...unitsPerContainer(result).get('CARTON')!]).toEqual([[1, 3], [2, 1]]);
  });
  test('the fewest containers are proven only when everything is loaded into them', () => {
    expect(isProven(result)).toBe(false);
    const all: Result = { ...result, left_over: [], summary: { ...result.summary, fewest_possible: 2 } };
    expect(isProven(all)).toBe(true);
    expect(isProven({ ...all, left_over: result.left_over })).toBe(false);
  });
});

describe('the colours', () => {
  test('an item keeps its colour when another one is left out', () => {
    expect(palette([item('a', { enabled: false }), item('b')], 'item', false).of('b')).toBe(palette([item('a'), item('b')], 'item', false).of('b'));
  });
  test('beyond the last colour everything is grey, and the legend says so once', () => {
    const many = Array.from({ length: 10 }, (_, k) => item(`i${k}`, { quantity: 20 - k, stop: k + 1 }));
    const { of, legend } = palette(many, 'item', false);
    expect(legend).toHaveLength(SERIES.light.length + 1);
    expect(of('i8')).toBe(of('i9'));
    expect(SERIES.light).not.toContain(of('i9'));
  });
  test('several stops are shown by stop, a single one by item', () => {
    expect(firstMode(plan.items)).toBe('stop');
    expect(firstMode([item('a'), item('b')])).toBe('item');
  });
});

describe('the goods', () => {
  test('changed goods are noticed, a changed name of the plan is not', () => {
    expect(signature({ ...plan, name: 'B' })).toBe(signature(plan));
    expect(signature({ ...plan, items: [item('a', { quantity: 3 })] })).not.toBe(signature(plan));
  });
  test('fields the server would refuse are marked', () => {
    expect(wrongFields(item('a', { length_cm: 0 }))).toContain('length_cm');
    expect([...wrongFields(item('a', { width_cm: NaN, quantity: 1.5, stop: 21, un_number: 'x', max_top_kg: NaN, sku: ' ' }))].sort()).toEqual(['max_top_kg', 'quantity', 'sku', 'stop', 'un_number', 'width_cm']);
    expect([...wrongFields(item('a', { max_top_kg: 0, un_number: 'UN 1950', weight_kg: 0 }))]).toEqual([]);
  });
  test('only ticked lines count', () => {
    expect(sums(plan.items)).toMatchObject({ lines: 3, units: 9, stops: 2, kg: 310, m3: 9 });
    expect(nextNumber([item('L4'), item('L11')])).toBe(12);
    expect(plan.items.filter((one) => matches(one, 'harbour')).map((one) => one.id)).toEqual(['CRATE']);
  });
});

describe('where the weight lies', () => {
  test('the front axle limits the payload near the front wall, the payload itself further back', () => {
    // Front axle: 4600 + W * (4500 - x) / 5600 <= 8000, so W <= 3400 * 5600 / 4500 at the front wall.
    expect(limitAt(truck, DEFAULT_SETTINGS, 0)).toBeCloseTo((3400 * 5600) / 4500, 3);
    // Between about 2.5 and 3.4 m neither axle is the limit; further back the rear axle is: W <= 7600 * 5600 / (1100 + x).
    expect(limitAt(truck, DEFAULT_SETTINGS, 3000)).toBe(9500);
    expect(limitAt(truck, DEFAULT_SETTINGS, 3650)).toBeCloseTo((7600 * 5600) / 4750, 3);
    expect(payloadLimit(truck, DEFAULT_SETTINGS, 5)).toHaveLength(5);
  });
  test('a container may be loaded only in the band around the middle', () => {
    expect(limitAt(own, DEFAULT_SETTINGS, 3000)).toBe(1000);
    expect(limitAt(own, DEFAULT_SETTINGS, 3300)).toBe(1000);
    expect(limitAt(own, DEFAULT_SETTINGS, 3301)).toBe(0);
  });
  test('the state of a load: near the limit counts after every stop, and nothing where the rule is off', () => {
    expect(weightState(truckLoad, DEFAULT_SETTINGS)).toBe('near');
    expect(weightState({ ...truckLoad, weight_rules_met: false }, DEFAULT_SETTINGS)).toBe('over');
    expect(weightState(truckLoad, { ...DEFAULT_SETTINGS, weight_rules: false })).toBeNull();
    expect(weightState(result.containers[0], DEFAULT_SETTINGS)).toBe('within');
  });
  test('the band of a container holds at departure only', () => {
    expect(weightPath(own, DEFAULT_SETTINGS, result.containers[0]).map((point) => [point.after, point.allowed])).toEqual([[0, true], [1, true]]);
    expect(besideMiddle(result.containers[1], own)).toBe(7);
  });
});

describe('moving boxes', () => {
  const size = millimetres(own);
  test('a moved box is set down on what is below it and stays inside the walls', () => {
    const boxes = [{ item_id: 'a', x: 0, y: 0, z: 0, l: 1000, w: 1000, h: 1000 }, { item_id: 'b', x: 2000, y: 0, z: 0, l: 1000, w: 1000, h: 500 }];
    expect(moved(boxes, 0, size, { dx: 2000 })).toMatchObject({ x: 2000, z: 500 });
    expect(moved(boxes, 0, size, { dx: -500, dy: 5000 })).toMatchObject({ x: 0, y: 1000, z: 0 });
    expect(restingHeight(boxes, 2500, 500, 100, 100)).toBe(500);
  });
  test('the lowest free spot nearest the doors is found, fully supported', () => {
    const boxes = [{ item_id: 'a', x: 0, y: 0, z: 0, l: 6000, w: 2000, h: 1000 }];
    expect(freeSpot(boxes, item('c'), size)).toMatchObject({ z: 1000, x: 5000 });
    expect(freeSpot([], item('c'), size)).toMatchObject({ z: 0, x: 5000 });
    expect(freeSpot([{ item_id: 'a', x: 0, y: 0, z: 0, l: 6000, w: 2000, h: 2000 }], item('c'), size)).toBeNull();
  });
  test('a free spot does not lie on goods that take nothing on top', () => {
    const items = new Map([['a', item('a', { max_top_kg: 0 })], ['c', item('c')]]);
    const boxes = [{ item_id: 'a', x: 0, y: 0, z: 0, l: 6000, w: 2000, h: 1000 }];
    expect(freeSpot(boxes, items.get('c')!, size, spotRules(boxes, items, DEFAULT_SETTINGS))).toBeNull();
  });
  test('units that stand in no container are counted, and a box turns only as it may', () => {
    expect(notLoaded([item('a'), item('b', { enabled: false })], [[{ item_id: 'a', x: 0, y: 0, z: 0, l: 1, w: 1, h: 1 }]])).toEqual([{ item: item('a'), quantity: 1 }]);
    const ways = turns(item('a', { length_cm: 120, width_cm: 80, height_cm: 100 }));
    expect(ways).toEqual([[1200, 800, 1000], [800, 1200, 1000]]);
    expect(sameTurn(ways[1], { l: 800, w: 1200, h: 1000 })).toBe(true);
  });
});
