import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS } from './params';
import { batchRequest, mapOrderDecision, toApiOpenOrders } from './requests';

const forecast = [{ date: '2026-12-07', p50: 100, p90: 120 }];

describe('the starting state in a request', () => {
  it('sends stock, open orders and backorders of each product', () => {
    const params = { ...DEFAULT_PARAMS, initialStock: 300, backorders: 25, openOrders: [{ quantity: 150, arrivalDate: '2026-12-10' }] };
    const [product] = batchRequest([{ sku: 'A', forecast, params }], 'stock.xlsx').sku_params;
    expect(product.initial_stock).toBe(300);
    expect(product.backorders).toBe(25);
    expect(product.open_orders).toEqual([{ quantity: 150, arrival_date: '2026-12-10' }]);
  });

  it('sends none where a product has none', () => {
    const [product] = batchRequest([{ sku: 'A', forecast, params: { ...DEFAULT_PARAMS, initialStock: 300 } }], null).sku_params;
    expect(product.backorders).toBe(0);
    expect(product.open_orders).toEqual([]);
  });

  it('leaves out an order without a quantity or a date', () => {
    expect(toApiOpenOrders([{ quantity: 0, arrivalDate: '2026-12-10' }, { quantity: 5, arrivalDate: '' }, { quantity: 5, arrivalDate: '2026-12-11' }]))
      .toEqual([{ quantity: 5, arrival_date: '2026-12-11' }]);
    expect(toApiOpenOrders(undefined)).toEqual([]);
  });
});

describe('what the target counts', () => {
  it('is sent as the measure the user chose', () => {
    const measure = (serviceMeasure: 'cycle' | 'period' | 'fill') => batchRequest([{ sku: 'A', forecast, params: { ...DEFAULT_PARAMS, serviceMeasure } }], null).sku_params[0].service_measure;
    expect([measure('cycle'), measure('period'), measure('fill')]).toEqual(['cycle', 'period', 'fill']);
  });
});

describe('the order of the decision day', () => {
  it('is read from the engine\'s answer', () => {
    expect(mapOrderDecision({ date: '2026-12-06', stock: 100, open_orders: 0, backorders: 0, inventory_position: 100, reorder_point: 264, order_up_to: 333, order_qty: 233 }))
      .toEqual({ date: '2026-12-06', stock: 100, openOrders: 0, backorders: 0, inventoryPosition: 100, reorderPoint: 264, orderUpTo: 333, orderQty: 233 });
  });

  it('is missing in an answer that does not carry it', () => {
    expect(mapOrderDecision(null)).toBeNull();
    expect(mapOrderDecision(undefined)).toBeNull();
    expect(mapOrderDecision({})).toBeNull();
  });
});
