import { describe, expect, test } from 'vitest';
import { scenario } from '../testing/example';
import { nextSort, shownRows } from './columns';
import { addRow, allowDepots, draftChanged, finishDraft, listOf, nextId, patchRow, problems, rowChanged, startDraft, tick, undoRow } from './tables';

const first = startDraft(scenario, { open: null, allowed: null });

describe('changing a table', () => {
  test('nothing changed gives the same scenario', () => {
    expect(finishDraft(first)).toEqual(scenario);
    expect(draftChanged(first, first)).toBe(false);
  });
  test('a changed row changes only that row, and can be brought back', () => {
    const draft = patchRow(first, 'customers', 'C-001', { demand: 12 });
    expect(finishDraft(draft).customers.map((customer) => customer.demand)).toEqual([12, 10, 10, 10]);
    expect([rowChanged(draft, first, 'customers', 'C-001'), rowChanged(draft, first, 'customers', 'C-002')]).toEqual([true, false]);
    expect(finishDraft(undoRow(draft, first, 'customers', 'C-001'))).toEqual(scenario);
  });
  test('customers and vehicles without a tick stay in the scenario, marked as left out', () => {
    const draft = tick(tick(first, 'customers', ['C-001'], false)!, 'vehicles', ['VAN-02'], false)!;
    const done = finishDraft(draft);
    expect(done.customers.map((customer) => customer.enabled)).toEqual([false, undefined, undefined, false]);
    expect(done.vehicles.map((vehicle) => vehicle.enabled)).toEqual([true, false]);
    // Back in: the mark goes, as the server writes it.
    expect('enabled' in finishDraft(tick(draft, 'customers', ['C-001', 'C-004'], true)!).customers[3]).toBe(false);
  });
  test('the last row cannot leave the plan', () => {
    expect(tick(first, 'vehicles', ['VAN-01', 'VAN-02'], false)).toBeNull();
    expect(tick(first, 'depots', ['NORTH', 'SOUTH'], false)).toBeNull();
  });
});

describe('the depots of a customer', () => {
  test('a closed depot: customers tied to it may be served by any open one', () => {
    const done = finishDraft(tick(first, 'depots', ['NORTH'], false)!);
    expect(done.depots).toEqual(scenario.depots);
    expect(done.customers.map((customer) => customer.compatible_depot_ids)).toEqual([['SOUTH'], ['SOUTH'], ['SOUTH'], ['SOUTH']]);
  });
  test('the page remembers which depots were chosen, so an opened table is not changed by itself', () => {
    const draft = tick(first, 'depots', ['NORTH'], false)!;
    const again = startDraft(finishDraft(draft), { open: draft.open, allowed: draft.allowed });
    expect(again.open).toEqual(['SOUTH']);
    expect(again.allowed['C-001']).toBeNull();
    expect(finishDraft(tick(again, 'depots', ['NORTH'], true)!).customers[0].compatible_depot_ids).toBeNull();
  });
  test('one depot can be chosen for a customer', () => { expect(finishDraft(allowDepots(first, 'C-001', ['SOUTH'])).customers[0].compatible_depot_ids).toEqual(['SOUTH']); });
});

describe('new rows', () => {
  test('go on with the numbers of the table', () => {
    expect(nextId(['HCM-C-029', 'HCM-C-030'], 'C')).toBe('HCM-C-031');
    expect(nextId(['Alpha', 'Beta'], 'DEPOT')).toBe('DEPOT-03');
    expect(nextId(['V-9', 'V-10', 'V-9'], 'V')).toBe('V-11');
  });
  test('a new depot takes every vehicle type, a new type goes where the type it is like goes', () => {
    let draft = addRow(first, { kind: 'depots', id: 'WEST', name: 'West', coordinates: [13.1, 52.5], operating_window: { start: 0, end: 3600 }, reload_duration_seconds: 60 });
    draft = addRow(draft, { kind: 'vehicleTypes', id: 'TRUCK', name: 'Truck', capacity: 90, fixed_activation_cost: 90, distance_cost_per_km: 1, working_time_cost_per_hour: 30, like: 'VAN' });
    const done = finishDraft(draft);
    expect(done.depots[2]).toMatchObject({ id: 'WEST', supported_vehicle_type_ids: null });
    expect(done.vehicle_types.map((type) => type.compatible_depot_ids)).toEqual([['NORTH', 'SOUTH', 'WEST'], ['NORTH', 'SOUTH', 'WEST']]);
    expect(done.depots[0].supported_vehicle_type_ids).toEqual(['VAN', 'TRUCK']);
    expect(done.customers[1].compatible_vehicle_type_ids).toEqual(['VAN', 'TRUCK']);
    // Taken out again, nothing of them is left.
    expect(finishDraft(undoRow(undoRow(draft, first, 'depots', 'WEST'), first, 'vehicleTypes', 'TRUCK'))).toEqual(scenario);
  });
  test('a new customer and a new vehicle can be planned at once', () => {
    let draft = addRow(first, { kind: 'customers', id: 'C-005', name: 'New', coordinates: [13, 52], demand: 3, time_window: { start: 0, end: 60 }, service_duration_seconds: 600, depots: ['SOUTH'] });
    draft = addRow(draft, { kind: 'vehicles', id: 'VAN-03', name: 'B-OP 3', vehicle_type_id: 'VAN', home_depot_id: 'SOUTH', shift_window: { start: 0, end: 60 } });
    expect(finishDraft(draft).customers[4]).toEqual({ id: 'C-005', name: 'New', coordinates: [13, 52], demand: 3, time_window: { start: 0, end: 60 }, service_duration_seconds: 600, required: true, compatible_depot_ids: ['SOUTH'], compatible_vehicle_type_ids: null, address_label: null });
    expect(finishDraft(draft).vehicles[2]).toMatchObject({ id: 'VAN-03', enabled: true });
  });
});

describe('what the page sees itself', () => {
  test('a window that ends before it begins, and a type or depot that is not there', () => {
    const wrong = patchRow(patchRow(first, 'customers', 'C-001', { time_window: { start: 10, end: 5 } }), 'vehicles', 'VAN-01', { vehicle_type_id: 'GONE', home_depot_id: 'GONE' });
    expect(problems(wrong)).toEqual([{ kind: 'customers', id: 'C-001', what: 'window' }, { kind: 'vehicles', id: 'VAN-01', what: 'type' }, { kind: 'vehicles', id: 'VAN-01', what: 'depot' }]);
    // One exact time is a window too, and the server takes it.
    expect(problems(patchRow(first, 'customers', 'C-001', { time_window: { start: 5, end: 5 } }))).toEqual([]);
  });
});

describe('searching and sorting', () => {
  const customers = listOf(scenario, 'customers');
  test('a search looks at every column', () => {
    expect(shownRows(first, 'customers', customers, 'corner', null)).toEqual(['C-002']);
    expect(shownRows(first, 'customers', customers, 'north', null)).toEqual(['C-002', 'C-003']);
    expect(shownRows(first, 'vehicles', listOf(scenario, 'vehicles'), 'south depot', null)).toEqual(['VAN-02']);
  });
  test('a heading sorts up, down and then not at all', () => {
    const up = nextSort(null, 'name');
    expect(shownRows(first, 'customers', customers, '', up)).toEqual(['C-004', 'C-002', 'C-003', 'C-001']);
    expect(shownRows(first, 'customers', customers, '', nextSort(up, 'name'))).toEqual(['C-001', 'C-003', 'C-002', 'C-004']);
    expect(nextSort(nextSort(up, 'name'), 'name')).toBeNull();
  });
});
