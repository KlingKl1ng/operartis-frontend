import { describe, expect, it } from 'vitest';
import { bays, colours, emptyItem, millimetres, signature, steps, unitsPerContainer, wrongFields } from './model';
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
