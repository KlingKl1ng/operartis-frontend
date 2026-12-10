import { describe, expect, it } from 'vitest';
import { fromLibraryInput, parametersSignature, storedResults, toLibraryInput, type LibraryInput, type PageInput } from './library';
import { DEFAULT_LEAD_TIME, DEFAULT_PARAMS, resolveSkuParams } from './params';
import type { FileSkuParams } from './types';

const fileRow = (changes: Partial<FileSkuParams> = {}): FileSkuParams => ({
  initialStock: null, leadTime: null, leadTimeStd: 0, reviewPeriod: null, moqValue: null, serviceLevel: null, ...changes,
});

const page = (): PageInput => ({
  source: { kind: 'forecast_run', filename: 'sales.xlsx', forecast_run_id: 'run-1', export_sha256: 'abc', module: 'sales_forecaster', frequency: 'monthly', data_cutoff: '2026-11-30' },
  skus: ['A', 'B'],
  grouped: {
    A: [{ date: '2026-12-01', p50: 100, p90: 112.8, resid_std: 10, horizon_index: 1 }],
    B: [{ date: '2026-12-01', p50: 0.3, p90: 0.3 }],
  },
  bases: { A: 'validation' },
  defaults: { ...DEFAULT_PARAMS, reviewPeriod: 14, errorPersistence: 0.4 },
  own: {
    overrides: { A: { serviceLevel: 0.975, leadTimeConfig: { ...DEFAULT_LEAD_TIME, type: 'poisson', poissonLambda: 9 } } },
    file: { A: fileRow({ initialStock: 120, moqValue: 50 }), B: fileRow() },
  },
});

describe('toLibraryInput', () => {
  it('stores the forecasts with the parameters each product has of its own', () => {
    const input = toLibraryInput(page());
    expect(input.policy).toBe('rsS');
    expect(input.source.forecast_run_id).toBe('run-1');
    expect(input.defaults).toMatchObject({ review_period: 14, target_service_level: 0.95, error_persistence: 0.4 });
    // No stock for all products: a product without its own cannot be optimized.
    expect(input.defaults).not.toHaveProperty('initial_stock');
    expect(input.products[0]).toMatchObject({
      sku_id: 'A', spread_basis: 'validation',
      parameters: { initial_stock: 120, min_order_qty: 50, target_service_level: 0.975, lead_time_config: { type: 'poisson', poisson_lambda: 9 } },
    });
    expect(input.products[0].forecast).toEqual(page().grouped.A);
    expect(input.products[1]).toEqual({ sku_id: 'B', forecast: page().grouped.B, parameters: {} });
  });
});

describe('a product with its own policy', () => {
  it('keeps it, with its order quantity, through a save and an open; the input keeps the policy for all', () => {
    const own = page();
    own.own.overrides.B = { policy: 'rsq', orderQuantity: 80 };
    const input = toLibraryInput(own);
    expect(input.policy).toBe('rsS');
    expect(input.defaults).not.toHaveProperty('policy');
    expect(input.products[1].parameters).toEqual({ policy: 'rsq', order_quantity: 80 });
    const opened = fromLibraryInput(input);
    expect(resolveSkuParams('B', { defaults: opened.defaults, overrides: opened.own.overrides, file: {} })).toMatchObject({ policy: 'rsq', orderQuantity: 80 });
    expect(resolveSkuParams('A', { defaults: opened.defaults, overrides: opened.own.overrides, file: {} }).policy).toBe('rsS');
  });
});

describe('fromLibraryInput', () => {
  it('brings a stored input back so that every product runs with the same values', () => {
    const before = page();
    const after = fromLibraryInput(JSON.parse(JSON.stringify(toLibraryInput(before))) as LibraryInput);
    expect(after.skus).toEqual(['A', 'B']);
    expect(after.grouped).toEqual(before.grouped);
    expect(after.bases).toEqual({ A: 'validation' });
    expect(after.source).toEqual(before.source);
    for (const sku of before.skus) {
      expect(resolveSkuParams(sku, { defaults: after.defaults, ...after.own }))
        .toEqual(resolveSkuParams(sku, { defaults: before.defaults, ...before.own }));
    }
    // What the file gave is now the user's own value; no file stands behind it.
    expect(after.own.file).toEqual({});
    expect(after.own.overrides.A.initialStock).toBe(120);
    expect(after.own.overrides.B).toBeUndefined();
    expect(after.defaults.initialStock).toBeNull();
  });

  it('reads an input made on the server, where most values are left out', () => {
    const made: LibraryInput = {
      policy: 'rsS',
      source: { kind: 'template' },
      defaults: { initial_stock: 200, lead_time_config: { type: 'deterministic', deterministic_value: 10 } },
      products: [{ sku_id: 'T1', forecast: [{ date: '2026-12-07', p50: 5, p90: 8 }], parameters: { lead_time_config: { deterministic_value: 21 } } }],
    };
    const read = fromLibraryInput(made);
    expect(read.defaults.initialStock).toBe(200);
    expect(read.defaults.leadTimeConfig).toMatchObject({ type: 'deterministic', deterministicValue: 10, poissonLambda: DEFAULT_LEAD_TIME.poissonLambda });
    expect(read.defaults.serviceLevel).toBe(DEFAULT_PARAMS.serviceLevel);
    expect(read.own.overrides.T1.leadTimeConfig).toMatchObject({ type: 'deterministic', deterministicValue: 21 });
  });
});

describe('parametersSignature', () => {
  it('is the same after saving and opening again, and changes with any parameter', () => {
    const before = page();
    const after = fromLibraryInput(JSON.parse(JSON.stringify(toLibraryInput(before))) as LibraryInput);
    const saved = parametersSignature(before);
    expect(parametersSignature(after)).toBe(saved);
    expect(parametersSignature({ ...after, defaults: { ...after.defaults, reviewPeriod: 7 } })).not.toBe(saved);
    const stocked = { ...after, own: { ...after.own, overrides: { ...after.own.overrides, B: { initialStock: 40 } } } };
    expect(parametersSignature(stocked)).not.toBe(saved);
  });
});

describe('storedResults', () => {
  it('shows a stored result as a policy without a day-by-day run, and names what failed', () => {
    const { results, failures } = storedResults({
      A: { success: true, status: 'tuned', service_measure: 'fill', target_alpha: 0.95, achieved_alpha: 0.93, achieved_alpha_period: 0.985, achieved_beta: 0.96, optimal_safety_factor: 1.2, avg_s_t: 300, avg_S_t: 400, mc_avg_inventory: 250, mc_avg_stockout_days: 1.5, judged_cycles_per_run: 6 },
      B: { success: false, error: 'The forecast is empty.' },
      C: { success: true, status: 'forecast_too_short', achieved_alpha: 0.8 },
    });
    expect(results.A).toMatchObject({ skuId: 'A', status: 'tuned', serviceMeasure: 'fill', achievedAlphaPeriod: 0.985, achievedBeta: 0.96, optimalSafetyFactor: 1.2, avgST: 400, mcAvgInventory: 250, metrics: null });
    expect(results.A.timeline).toBeUndefined();
    expect(results.C.status).toBe('forecast_too_short');
    expect(failures).toEqual({ B: 'The forecast is empty.' });
  });
});

describe('open orders and backorders', () => {
  const withState = (): PageInput => {
    const input = page();
    input.own.overrides.B = { backorders: 30, openOrders: [{ quantity: 200, arrivalDate: '2026-12-09' }, { quantity: 50, arrivalDate: '2026-12-20' }] };
    return input;
  };

  it('are stored with the product they belong to', () => {
    const stored = toLibraryInput(withState());
    expect(stored.products[1].parameters).toMatchObject({
      backorders: 30,
      open_orders: [{ quantity: 200, arrival_date: '2026-12-09' }, { quantity: 50, arrival_date: '2026-12-20' }],
    });
    expect(stored.products[0].parameters).not.toHaveProperty('open_orders');
    expect(stored.products[0].parameters).not.toHaveProperty('backorders');
    expect(stored.defaults).not.toHaveProperty('open_orders');
    expect(stored.defaults).not.toHaveProperty('backorders');
  });

  it('come back as the page holds them', () => {
    const back = fromLibraryInput(toLibraryInput(withState()));
    expect(back.own.overrides.B).toMatchObject({ backorders: 30, openOrders: [{ quantity: 200, arrivalDate: '2026-12-09' }, { quantity: 50, arrivalDate: '2026-12-20' }] });
    const resolved = resolveSkuParams('A', { defaults: back.defaults, overrides: back.own.overrides, file: {} });
    expect(resolved.openOrders).toEqual([]);
    expect(resolved.backorders).toBe(0);
  });

  it('count as a change of the parameters', () => {
    expect(parametersSignature(withState())).not.toBe(parametersSignature(page()));
  });

  it('can be given for all products, and a product without any keeps saying so', () => {
    const input = page();
    input.defaults = { ...input.defaults, backorders: 5, openOrders: [{ quantity: 60, arrivalDate: '2026-12-09' }] };
    input.own.overrides.B = { backorders: 0, openOrders: [] };
    const stored = toLibraryInput(input);
    expect(stored.defaults).toMatchObject({ backorders: 5, open_orders: [{ quantity: 60, arrival_date: '2026-12-09' }] });
    expect(stored.products[1].parameters).toMatchObject({ backorders: 0, open_orders: [] });
    const back = fromLibraryInput(stored);
    const resolved = (sku: string) => resolveSkuParams(sku, { defaults: back.defaults, overrides: back.own.overrides, file: {} });
    expect(resolved('A')).toMatchObject({ backorders: 5, openOrders: [{ quantity: 60, arrivalDate: '2026-12-09' }] });
    expect(resolved('B')).toMatchObject({ backorders: 0, openOrders: [] });
  });

  it('keep what to order now with a stored result', () => {
    const { results } = storedResults({
      A: { success: true, status: 'tuned', achieved_alpha: 0.95, order_today: { date: '2026-11-30', stock: 100, open_orders: 50, backorders: 10, inventory_position: 140, reorder_point: 200, order_up_to: 320, order_qty: 180 } },
      B: { success: true, status: 'tuned', achieved_alpha: 0.95 },
    });
    expect(results.A.orderToday).toEqual({ date: '2026-11-30', stock: 100, openOrders: 50, backorders: 10, inventoryPosition: 140, reorderPoint: 200, orderUpTo: 320, lotSize: null, orderQty: 180 });
    // A result stored before the engine gave it does not say.
    expect(results.B.orderToday).toBeNull();
  });
});
