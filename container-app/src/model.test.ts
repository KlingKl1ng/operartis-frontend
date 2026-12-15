import { describe, expect, it } from 'vitest';
import { bays, colours, emptyItem, freeSpot, limitAt, millimetres, moved, notLoaded, payloadLimit, restingHeight, signature, steps, turns, unitsPerContainer, wrongFields } from './model';
import { DEFAULT_SETTINGS, type Container, type Item, type Load, type LoadPlan, type Placement, type Result } from './types';

const container: Container = { id: 'own', name: 'Own', kind: 'container', length_cm: 600, width_cm: 200, height_cm: 200, payload_kg: 1000, axles: null };
const item = (id: string, part: Partial<Item> = {}): Item => ({ ...emptyItem(1), id, sku: id, length_cm: 100, width_cm: 100, height_cm: 100, weight_kg: 10, quantity: 2, ...part });
const box = (item_id: string, x: number, stop = 1): Placement => ({ item_id, stop, x, y: 0, z: 0, l: 1000, w: 1000, h: 1000 } as Placement);
const load = (placements: Placement[]) => ({ placements } as Load);

describe('load plan model', () => {
  it('groups neighbouring boxes of one item into loading steps', () => {
    const found = steps(load([box('a', 0), box('a', 1000), box('b', 2000), box('a', 3000)]));
    expect(found.map((step) => [step.item_id, step.from, step.to])).toEqual([['a', 0, 2], ['b', 2, 3], ['a', 3, 4]]);
  });

  it('shares the weight of a box between the bays it stands in', () => {
    const items = new Map([['a', item('a', { weight_kg: 30 })]]);
    const found = bays(load([box('a', 500)]), millimetres(container), items);
    expect(found.reduce((sum, bay) => sum + bay.weight, 0)).toBeCloseTo(30);
  });

  it('counts the units of each item per container', () => {
    const result = { containers: [{ ...load([box('a', 0), box('a', 1000)]), number: 1 }, { ...load([box('a', 0)]), number: 2 }] } as unknown as Result;
    expect([...unitsPerContainer(result).get('a')!]).toEqual([[1, 2], [2, 1]]);
  });

  it('keeps the colour of an item when another one is selected or hidden', () => {
    const all = colours([item('a'), item('b')], 'item');
    const off = colours([item('a', { enabled: false }), item('b')], 'item');
    expect(off.of('b')).toBe(all.of('b'));
  });

  it('notices changed goods, but not a changed name of the plan', () => {
    const plan: LoadPlan = { name: 'A', container, items: [item('a')], settings: DEFAULT_SETTINGS };
    expect(signature({ ...plan, name: 'B' })).toBe(signature(plan));
    expect(signature({ ...plan, items: [item('a', { quantity: 3 })] })).not.toBe(signature(plan));
  });

  it('marks missing sizes', () => {
    expect(wrongFields(item('a', { length_cm: 0 }))).toContain('length_cm');
    expect([...wrongFields(item('a'))]).toEqual([]);
  });
});

describe('step 6: diagram and moving boxes', () => {
  const truck: Container = {
    id: 'truck18', name: 'Box truck 18 t', kind: 'truck', length_cm: 730, width_cm: 248, height_cm: 250, payload_kg: 9500,
    axles: { kind: 'rigid', kingpin_cm: 0, steer_share: 0, groups: [{ key: 'front', position_cm: -110, tare_kg: 4600, limit_kg: 8000 }, { key: 'rear', position_cm: 450, tare_kg: 3900, limit_kg: 11500 }] },
  };

  it('limits the payload by the front axle near the front wall and by the payload further back', () => {
    // Front axle: 4600 + W * (4500 - x) / 5600 <= 8000, so W <= 3400 * 5600 / 4500 at the front wall.
    expect(limitAt(truck, DEFAULT_SETTINGS, 0)).toBeCloseTo((3400 * 5600) / 4500, 3);
    // Between about 2.5 and 3.4 m neither axle is the limit; further back the rear axle is: W <= 7600 * 5600 / (1100 + x).
    expect(limitAt(truck, DEFAULT_SETTINGS, 3000)).toBe(9500);
    expect(limitAt(truck, DEFAULT_SETTINGS, 3650)).toBeCloseTo((7600 * 5600) / 4750, 3);
    expect(payloadLimit(truck, DEFAULT_SETTINGS, 5)).toHaveLength(5);
  });

  it('allows a container load only in the band around the middle', () => {
    expect(limitAt(container, DEFAULT_SETTINGS, 3000)).toBe(1000);
    expect(limitAt(container, DEFAULT_SETTINGS, 3300)).toBe(1000);
    expect(limitAt(container, DEFAULT_SETTINGS, 3301)).toBe(0);
  });

  it('sets a moved box down on what is below it and keeps it inside the walls', () => {
    const size = millimetres(container);
    const boxes = [{ item_id: 'a', x: 0, y: 0, z: 0, l: 1000, w: 1000, h: 1000 }, { item_id: 'b', x: 2000, y: 0, z: 0, l: 1000, w: 1000, h: 500 }];
    expect(moved(boxes, 0, size, { dx: 2000 })).toMatchObject({ x: 2000, z: 500 });
    expect(moved(boxes, 0, size, { dx: -500, dy: 5000 })).toMatchObject({ x: 0, y: 1000, z: 0 });
    expect(restingHeight(boxes, 2500, 500, 100, 100)).toBe(500);
  });

  it('finds the lowest free spot nearest the doors, fully supported', () => {
    const size = millimetres(container);
    const boxes = [{ item_id: 'a', x: 0, y: 0, z: 0, l: 6000, w: 2000, h: 1000 }];
    expect(freeSpot(boxes, item('c'), size)).toMatchObject({ z: 1000, x: 5000 });
    expect(freeSpot([], item('c'), size)).toMatchObject({ z: 0, x: 5000 });
    const full = [{ item_id: 'a', x: 0, y: 0, z: 0, l: 6000, w: 2000, h: 2000 }];
    expect(freeSpot(full, item('c'), size)).toBeNull();
  });

  it('counts the units no container holds', () => {
    expect(notLoaded([item('a'), item('b', { enabled: false })], [[{ item_id: 'a', x: 0, y: 0, z: 0, l: 1, w: 1, h: 1 }]])).toEqual([{ item: item('a'), quantity: 1 }]);
    expect(turns(item('a', { length_cm: 120, width_cm: 80, height_cm: 100 }))).toEqual([[1200, 800, 1000], [800, 1200, 1000]]);
  });
});
