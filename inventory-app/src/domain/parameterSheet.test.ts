import { describe, expect, it } from 'vitest';
import { applySheet, applyToTicked, ownParams, setOwn, sheetRequest, sidebarValues, type OwnState, type SheetRead } from './parameterSheet';
import { DEFAULT_LEAD_TIME, DEFAULT_PARAMS, resolveSkuParams } from './params';
import type { FileSkuParams } from './types';

const fileRow = (changes: Partial<FileSkuParams> = {}): FileSkuParams => ({
  initialStock: null, leadTime: null, leadTimeStd: 0, reviewPeriod: null, moqValue: null, serviceLevel: null, ...changes,
});

const state = (): OwnState => ({
  overrides: { A: { reviewPeriod: 14 } },
  file: { A: fileRow({ initialStock: 120, leadTime: 21 }), B: fileRow() },
});

const read = (products: SheetRead['products'], changes: Partial<SheetRead> = {}): SheetRead => ({
  ok: true, rows: Object.keys(products).length, columns: [], products, unknown: [], unknown_count: 0,
  not_in_sheet: [], not_in_sheet_count: 0, errors: [], error_count: 0, ...changes,
});

describe('ownParams', () => {
  it('gives what a product has of its own: file values with the changes over them', () => {
    const own = ownParams('A', state());
    expect(own.initialStock).toBe(120);
    expect(own.leadTimeConfig).toMatchObject({ type: 'deterministic', deterministicValue: 21 });
    expect(own.reviewPeriod).toBe(14);
    expect(own.serviceLevel).toBeUndefined();
    expect(ownParams('B', state())).toEqual({});
    expect(ownParams('NOPE', state())).toEqual({});
  });
});

describe('setOwn', () => {
  it('gives a product a value of its own without touching the others', () => {
    const next = setOwn(state(), 'B', 'initialStock', 40);
    expect(ownParams('B', next)).toEqual({ initialStock: 40 });
    expect(ownParams('A', next)).toEqual(ownParams('A', state()));
  });

  it('takes a value away for good: the file value under it does not come back', () => {
    const next = setOwn(setOwn(state(), 'A', 'initialStock', 300), 'A', 'initialStock', null);
    expect(ownParams('A', next).initialStock).toBeUndefined();
    // The product now runs with the value for all products.
    expect(resolveSkuParams('A', { defaults: DEFAULT_PARAMS, ...next }).initialStock).toBe(DEFAULT_PARAMS.initialStock);
    // Its other values stay.
    expect(ownParams('A', next).reviewPeriod).toBe(14);
    expect(ownParams('A', next).leadTimeConfig?.deterministicValue).toBe(21);
  });

  it('does not change the state it was given', () => {
    const before = state();
    setOwn(before, 'A', 'initialStock', null);
    expect(before).toEqual(state());
  });
});

describe('sheetRequest', () => {
  it('lists every product with its own values in the names of the server', () => {
    const body = sheetRequest(['A', 'B'], state(), DEFAULT_PARAMS, 'sales_2026.xlsx');
    expect(body.name).toBe('sales_2026');
    expect(body.products[0]).toEqual({
      sku_id: 'A',
      parameters: {
        initial_stock: 120,
        review_period: 14,
        lead_time_config: expect.objectContaining({ type: 'deterministic', deterministic_value: 21 }),
      },
    });
    expect(body.products[1]).toEqual({ sku_id: 'B', parameters: {} });
    expect(body.defaults).toMatchObject({ review_period: 7, target_service_level: 0.95, service_measure: 'cycle', error_persistence: 0 });
    // No stock for all products unless the user gives one.
    expect(body.defaults).not.toHaveProperty('initial_stock');
    expect(sheetRequest(['A'], state(), { ...DEFAULT_PARAMS, initialStock: 500 }, null).defaults).toMatchObject({ initial_stock: 500 });
  });
});

describe('applySheet', () => {
  it('replaces the columns the sheet has, removes on an empty cell and leaves the rest', () => {
    const sheet = read({
      A: { initial_stock: null, min_order_qty: 50 },
      B: { initial_stock: 40, lead_time_config: { type: 'deterministic', deterministic_value: 7 }, target_service_level: 0.975, service_measure: 'fill' },
    });
    const { state: next, changed } = applySheet(state(), sheet, () => DEFAULT_LEAD_TIME);
    expect(changed).toEqual(['A', 'B']);
    const a = ownParams('A', next);
    expect(a.initialStock).toBeUndefined();
    expect(a.moqValue).toBe(50);
    expect(a.reviewPeriod).toBe(14);
    expect(a.leadTimeConfig?.deterministicValue).toBe(21);
    const b = ownParams('B', next);
    expect(b).toMatchObject({ initialStock: 40, serviceLevel: 0.975, serviceMeasure: 'fill' });
    expect(b.leadTimeConfig).toMatchObject({ type: 'deterministic', deterministicValue: 7 });
  });

  it('keeps a lead time that varies when the sheet leaves its cell alone, and its shape when a number is typed', () => {
    const poisson = { ...DEFAULT_LEAD_TIME, type: 'poisson' as const, poissonLambda: 9 };
    const start: OwnState = { overrides: { A: { leadTimeConfig: poisson } }, file: {} };
    // The server leaves a cell that still shows the distribution mark out of the row.
    const untouched = applySheet(start, read({ A: { initial_stock: 5 } }), () => poisson).state;
    expect(ownParams('A', untouched).leadTimeConfig?.type).toBe('poisson');
    const typed = applySheet(start, read({ A: { lead_time_config: { deterministic_value: 12 } } }), () => poisson).state;
    expect(ownParams('A', typed).leadTimeConfig).toMatchObject({ type: 'deterministic', deterministicValue: 12, poissonLambda: 9 });
  });

  it('reports nothing changed for a sheet without rows of these products', () => {
    const { state: next, changed } = applySheet(state(), read({}), () => DEFAULT_LEAD_TIME);
    expect(changed).toEqual([]);
    expect(next).toEqual(state());
  });
});

describe('backorders in the sheet', () => {
  it('are taken from their column, and an empty cell takes them away', () => {
    const start = setOwn(state(), 'B', 'backorders', 12);
    const { state: next, changed } = applySheet(start, read({ A: { backorders: 40 }, B: { backorders: null } }), () => DEFAULT_LEAD_TIME);
    expect(ownParams('A', next).backorders).toBe(40);
    expect(ownParams('B', next).backorders).toBeUndefined();
    expect(changed).toEqual(['A', 'B']);
  });

  it('go out with the sheet request; open orders stay on the page', () => {
    const start = setOwn(setOwn(state(), 'B', 'backorders', 12), 'B', 'openOrders', [{ quantity: 5, arrivalDate: '2026-12-09' }]);
    const request = sheetRequest(['A', 'B'], start, DEFAULT_PARAMS, 'stock.xlsx');
    expect(request.products[1].parameters).toMatchObject({ backorders: 12, open_orders: [{ quantity: 5, arrival_date: '2026-12-09' }] });
    expect(request.defaults).not.toHaveProperty('backorders');
    // A sheet has no column for open orders, so reading one back leaves them alone.
    const { state: next } = applySheet(start, read({ B: { backorders: 3 } }), () => DEFAULT_LEAD_TIME);
    expect(ownParams('B', next).openOrders).toEqual([{ quantity: 5, arrivalDate: '2026-12-09' }]);
  });
});

describe('applyToTicked', () => {
  const skus = ['A', 'B', 'C'];
  const own = (): OwnState => ({ overrides: { A: { serviceLevel: 0.9 }, C: { serviceLevel: 0.97, orderInterval: 3 } }, file: {} });

  it('gives each ticked product the value as its own and leaves the others alone', () => {
    const { state: next, defaults } = applyToTicked(own(), DEFAULT_PARAMS, skus, ['A', 'B'], { serviceLevel: 0.99 });
    expect(defaults).toBe(DEFAULT_PARAMS);
    expect(next.overrides.A.serviceLevel).toBe(0.99);
    expect(next.overrides.B.serviceLevel).toBe(0.99);
    expect(next.overrides.C).toEqual({ serviceLevel: 0.97, orderInterval: 3 });
  });

  it('with every product ticked sets the value for all and drops their own values of it', () => {
    const { state: next, defaults } = applyToTicked(own(), DEFAULT_PARAMS, skus, ['C', 'B', 'A'], { serviceLevel: 0.99 });
    expect(defaults.serviceLevel).toBe(0.99);
    expect(next.overrides.A.serviceLevel).toBeUndefined();
    expect(next.overrides.C).toEqual({ orderInterval: 3 });
    const sources = { defaults, overrides: next.overrides, file: next.file };
    expect(skus.map((sku) => resolveSkuParams(sku, sources).serviceLevel)).toEqual([0.99, 0.99, 0.99]);
  });

  it('changes nothing with no product ticked', () => {
    const { state: next, defaults } = applyToTicked(own(), DEFAULT_PARAMS, skus, [], { serviceLevel: 0.99 });
    expect(next).toEqual(own());
    expect(defaults).toBe(DEFAULT_PARAMS);
  });
});

describe('sidebarValues', () => {
  it('shows the first ticked product and says which settings differ', () => {
    const a = { ...DEFAULT_PARAMS, serviceLevel: 0.9 };
    const b = { ...DEFAULT_PARAMS, serviceLevel: 0.95 };
    const { params, mixed } = sidebarValues([a, b], DEFAULT_PARAMS);
    expect(params).toBe(a);
    expect(mixed.serviceLevel).toBe(true);
    expect(mixed.reviewPeriod).toBe(false);
    expect(sidebarValues([], DEFAULT_PARAMS).params).toBe(DEFAULT_PARAMS);
  });
});
