import { describe, expect, it } from 'vitest';
import { DEFAULT_LEAD_TIME, DEFAULT_PARAMS, fileGivenFields, hasOwnValues, leadTimeMean, leadTimeValuesValid, lockedFields, resolveSkuParams, withFileParams } from './params';
import { batchRequest, exportRequest, simulationRequest } from './requests';
import type { FileSkuParams, OptimizationResult, Params, SimResult, TimelineDay } from './types';

const fromFile: FileSkuParams = { initialStock: 120, leadTime: 21, leadTimeStd: 0, reviewPeriod: 14, moqValue: 25, serviceLevel: 0.9 };
const forecast = [{ date: '2026-01-01', p50: 10, p90: 13 }];
const optimizationRequest = (params: Params) => batchRequest([{ sku: 'A', forecast, params }], null).sku_params[0];

describe('which parameters a product runs with', () => {
  it('lays file values over the settings and keeps the settings where the file is silent', () => {
    expect(withFileParams(DEFAULT_PARAMS, fromFile)).toMatchObject({ initialStock: 120, reviewPeriod: 14, serviceLevel: 0.9, moqValue: 25 });
    expect(withFileParams(DEFAULT_PARAMS, fromFile).leadTimeConfig).toMatchObject({ type: 'deterministic', deterministicValue: 21 });
    const silent: FileSkuParams = { initialStock: null, leadTime: null, leadTimeStd: 0, reviewPeriod: null, moqValue: null, serviceLevel: null };
    expect(withFileParams(DEFAULT_PARAMS, silent)).toEqual(DEFAULT_PARAMS);
    // A minimum order set for all products reaches a product whose file row has none; a zero in the file is a value.
    expect(withFileParams({ ...DEFAULT_PARAMS, moqValue: 50 }, silent).moqValue).toBe(50);
    expect(withFileParams({ ...DEFAULT_PARAMS, moqValue: 50 }, { ...silent, moqValue: 0 }).moqValue).toBe(0);
    expect(fileGivenFields({ A: silent, B: { ...silent, reviewPeriod: 7 } })).toEqual({ initialStock: false, leadTime: false, reviewPeriod: true, moq: false, serviceLevel: false });
  });

  it('prefers what the user set for the product, then the file, then the values for all products', () => {
    const defaults: Params = { ...DEFAULT_PARAMS, initialStock: 999, reviewPeriod: 30 };
    const sources = { defaults, overrides: { A: { initialStock: 42 } }, file: { A: fromFile, B: fromFile } };
    expect(resolveSkuParams('A', sources)).toMatchObject({ initialStock: 42, reviewPeriod: 14 });
    expect(resolveSkuParams('B', sources).initialStock).toBe(120);
    expect(resolveSkuParams('C', sources)).toMatchObject({ initialStock: 999, reviewPeriod: 30 });
    // A change for all products reaches a product in the fields it did not set itself.
    const later = { ...sources, defaults: { ...defaults, reviewPeriod: 1 }, overrides: { C: { initialStock: 5 } } };
    expect(resolveSkuParams('C', later)).toMatchObject({ initialStock: 5, reviewPeriod: 1 });
  });

  it('locks the parameters that come from a loaded file', () => {
    const locks = { initial_stock: true, lead_time_mean: true };
    expect(lockedFields(true, locks)).toEqual({ initialStock: true, leadTime: true, reviewPeriod: false, moq: false, serviceLevel: false });
    expect(lockedFields(false, locks).initialStock).toBe(false);
  });

  it('notices when a product runs with values of its own', () => {
    const sources = { defaults: DEFAULT_PARAMS, overrides: {}, file: { A: fromFile } };
    expect(hasOwnValues('A', sources)).toBe(false);
    expect(hasOwnValues('A', { ...sources, overrides: { A: { initialStock: 121 } } })).toBe(true);
    // Setting a value back to what the file gives is not a change.
    expect(hasOwnValues('A', { ...sources, overrides: { A: { initialStock: 120 } } })).toBe(false);
    expect(hasOwnValues('B', { ...sources, overrides: { B: { reviewPeriod: 1 } } })).toBe(true);
  });

  it('accepts a lead-time value list only when its probabilities add up to 1', () => {
    const list = (probabilities: number[]) => ({ ...DEFAULT_PARAMS.leadTimeConfig, type: 'value' as const, values: probabilities.map((probability, index) => ({ value: 7 + index, probability })) });
    expect(leadTimeValuesValid(list([0.5, 0.5]))).toBe(true);
    expect(leadTimeValuesValid(list([0.5, 0.4]))).toBe(false);
    expect(leadTimeValuesValid({ ...list([0.2]), type: 'poisson' })).toBe(true);
  });
});

describe('requests to the engine', () => {
  it('sends the safety factor with a simulation and the minimum order only when set', () => {
    const body = simulationRequest('A', forecast, { ...DEFAULT_PARAMS, initialStock: 500 }, 1.5, 'file.xlsx');
    expect(body).toMatchObject({ sku_id: 'A', input_filename: 'file.xlsx', initial_stock: 500, lead_time_days: 14, lead_time_std: 0, review_period: 7, target_service_level: 0.95, safety_factor: 1.5 });
    expect(body).not.toHaveProperty('min_order_qty');
    expect(body.forecast_data).toEqual([{ date: '2026-01-01', p50: 10, p90: 13, resid_std: null, horizon_index: null }]);
    expect(simulationRequest('A', forecast, { ...DEFAULT_PARAMS, moqValue: 40 }, 1, null).min_order_qty).toBe(40);
  });

  it('names the forecast run when it replays a policy made from the run\'s past paths', () => {
    const source = { forecastRunId: 'run-1', exportSha256: 'abc' };
    for (const demandModel of ['error_paths', 'ratio_paths'] as const) {
      expect(simulationRequest('A', forecast, DEFAULT_PARAMS, 1.2, null, { ...source, demandModel }))
        .toMatchObject({ forecast_run_id: 'run-1', export_sha256: 'abc', expected_demand_model: demandModel });
    }
    // A policy from the gamma draw is rebuilt from the safety factor alone, whatever the forecasts came from.
    const gamma = simulationRequest('A', forecast, DEFAULT_PARAMS, 1.2, null, { ...source, demandModel: 'gamma' });
    for (const field of ['forecast_run_id', 'export_sha256', 'expected_demand_model']) expect(gamma).not.toHaveProperty(field);
    // Made from paths, but the page no longer knows the run: the server is told what to expect and refuses.
    const lost = simulationRequest('A', forecast, DEFAULT_PARAMS, 1.2, null, { demandModel: 'error_paths' });
    expect(lost.expected_demand_model).toBe('error_paths');
    expect(lost).not.toHaveProperty('forecast_run_id');
  });

  it('sends the optimizer settings and no safety factor with an optimization', () => {
    const body = optimizationRequest(DEFAULT_PARAMS);
    expect(body).toMatchObject({ tolerance: 0.01, max_iterations: 15, num_simulation_runs: 500 });
    expect(body).not.toHaveProperty('safety_factor');
  });

  it('sends the order interval as a whole number of reviews, at least one', () => {
    expect(optimizationRequest(DEFAULT_PARAMS).order_interval_reviews).toBe(1);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, orderInterval: 4 }).order_interval_reviews).toBe(4);
    expect(simulationRequest('A', forecast, { ...DEFAULT_PARAMS, orderInterval: 2 }, 1, null).order_interval_reviews).toBe(2);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, orderInterval: 0 }).order_interval_reviews).toBe(1);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, orderInterval: Number.NaN }).order_interval_reviews).toBe(1);
  });

  it('sends the error persistence within the range the engine accepts', () => {
    expect(optimizationRequest(DEFAULT_PARAMS).error_persistence).toBe(0);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, errorPersistence: 0.5 }).error_persistence).toBe(0.5);
    expect(simulationRequest('A', forecast, { ...DEFAULT_PARAMS, errorPersistence: 0.3 }, 1, null).error_persistence).toBe(0.3);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, errorPersistence: 2 }).error_persistence).toBe(0.95);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, errorPersistence: -1 }).error_persistence).toBe(0);
    expect(optimizationRequest({ ...DEFAULT_PARAMS, errorPersistence: Number.NaN }).error_persistence).toBe(0);
  });

  it('sends a value list only for that lead-time type', () => {
    const config = { ...DEFAULT_PARAMS.leadTimeConfig, type: 'value' as const, values: [{ value: 7, probability: 0.4 }, { value: 9, probability: 0.6 }] };
    expect(optimizationRequest({ ...DEFAULT_PARAMS, leadTimeConfig: config }).lead_time_config.values).toEqual(config.values);
    expect(optimizationRequest(DEFAULT_PARAMS).lead_time_config.values).toBeNull();
  });

  it('builds a batch with one entry per product and an explicit empty minimum order', () => {
    const body = batchRequest([{ sku: 'A', forecast, params: DEFAULT_PARAMS }, { sku: 'B', forecast, params: { ...DEFAULT_PARAMS, moqValue: 5 } }], null);
    expect(body.input_filename).toBe('Inventory_Data');
    expect(body.sku_params.map((item) => [item.sku_id, item.min_order_qty])).toEqual([['A', null], ['B', 5]]);
  });

  it('exports only products with results, using the parameters each one ran with', () => {
    const day = { day: 0, date: '2026-01-01', p50: 10, p90: 13, s_t: 30, S_t: 50, actualDemand: 9, invAfterDemand: 41, inTransit: 0, inventoryPosition: 41, orderPlaced: null, arrivedQty: 0, stockoutEvent: false, backlog: 0 } as TimelineDay;
    const sim: SimResult = { timeline: [day, { ...day, day: 1, s_t: 40, S_t: 70 }], metrics: { alpha: 0.9, beta: 0.95, avgInventory: 40, totalStockouts: 1 } };
    const body = exportRequest({
      skus: ['A', 'B'],
      paramsFor: (sku) => (sku === 'A' ? { ...DEFAULT_PARAMS, initialStock: 77 } : DEFAULT_PARAMS),
      forecasts: { A: [{ ...forecast[0], resid_std: 2, horizon_index: 1 }], B: forecast },
      simResults: { A: sim },
      optimizationResults: {},
      sourceJobId: 'job-1',
      filename: null,
      language: 'de',
    });
    expect(body).toMatchObject({ source_job_id: 'job-1', input_filename: 'Inventory_Data', simulation_mode: 'optimize', num_monte_carlo_runs: 500, language: 'de' });
    expect(body.sku_results.map((item) => item.sku_id)).toEqual(['A']);
    expect(body.sku_results[0]).toMatchObject({ initial_stock: 77, achieved_alpha: 0.9, avg_s_t: 35, avg_S_t: 60, total_days: 2 });
    expect(body.sku_results[0].forecast_data).toEqual([{ date: '2026-01-01', p50: 10, resid_std: 2, horizon_index: 1 }]);
    // Without a result that says otherwise, the policy is the one in the parameters.
    expect(body.sku_results[0]).toMatchObject({ policy: 'rsS', order_quantity: null });
  });

  it('exports the policy and order quantity the result was made with', () => {
    const day = { day: 0, date: '2026-01-01', p50: 10, p90: 13, s_t: 30, S_t: 50, actualDemand: 9, invAfterDemand: 41, inTransit: 0, inventoryPosition: 41, orderPlaced: null, arrivedQty: 0, stockoutEvent: false, backlog: 0 } as TimelineDay;
    const body = exportRequest({
      skus: ['A'],
      // The settings have gone back to (r, s, S) since the run.
      paramsFor: () => DEFAULT_PARAMS,
      forecasts: { A: forecast },
      simResults: { A: { timeline: [day], metrics: null, policy: 'rsq' } },
      optimizationResults: { A: { policy: 'rsq', orderQuantity: 20, optimalSafetyFactor: 1.1 } as OptimizationResult },
      sourceJobId: null,
      filename: null,
      language: 'en',
    });
    expect(body.sku_results[0]).toMatchObject({ policy: 'rsq', order_quantity: 20 });
  });
});

describe('lead time in days', () => {
  it('gives the fixed value, or the mean of a lead time that varies', () => {
    expect(leadTimeMean({ ...DEFAULT_LEAD_TIME, type: 'deterministic', deterministicValue: 14 })).toBe(14);
    expect(leadTimeMean({ ...DEFAULT_LEAD_TIME, type: 'poisson', poissonLambda: 9.5 })).toBe(9.5);
    expect(leadTimeMean({ ...DEFAULT_LEAD_TIME, type: 'binomial', binomialN: 20, binomialP: 0.4 })).toBeCloseTo(8);
    expect(leadTimeMean({ ...DEFAULT_LEAD_TIME, type: 'uniform', uniformMin: 7, uniformMax: 21 })).toBe(14);
    expect(leadTimeMean({ ...DEFAULT_LEAD_TIME, type: 'value', values: [{ value: 10, probability: 0.25 }, { value: 20, probability: 0.75 }] })).toBeCloseTo(17.5);
  });
});
