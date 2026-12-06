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

describe('the policy in a request', () => {
  const request = (params: Partial<typeof DEFAULT_PARAMS>) => batchRequest([{ sku: 'A', forecast, params: { ...DEFAULT_PARAMS, ...params } }], null).sku_params[0];

  it('is (r, s, S) without a quantity unless the input says otherwise', () => {
    expect(request({})).toMatchObject({ policy: 'rsS' });
    // A quantity left over from (r, s, q) is not sent with (r, s, S).
    expect(request({ orderQuantity: 500 })).not.toHaveProperty('order_quantity');
  });

  it('sends the fixed quantity of (r, s, q), or none for the engine to take the order interval', () => {
    expect(request({ policy: 'rsq', orderQuantity: 500 })).toMatchObject({ policy: 'rsq', order_quantity: 500 });
    expect(request({ policy: 'rsq' })).not.toHaveProperty('order_quantity');
  });
});

describe('the order of the decision day', () => {
  it('is read from the engine\'s answer', () => {
    expect(mapOrderDecision({ date: '2026-12-06', stock: 100, open_orders: 0, backorders: 0, inventory_position: 100, reorder_point: 264, order_up_to: 333, order_qty: 233 }))
      .toEqual({ date: '2026-12-06', stock: 100, openOrders: 0, backorders: 0, inventoryPosition: 100, reorderPoint: 264, orderUpTo: 333, lotSize: null, orderQty: 233 });
    // (r, s, q): the answer names the fixed quantity.
    expect(mapOrderDecision({ order_qty: 200, lot_size: 50 })?.lotSize).toBe(50);
  });

  it('is missing in an answer that does not carry it', () => {
    expect(mapOrderDecision(null)).toBeNull();
    expect(mapOrderDecision(undefined)).toBeNull();
    expect(mapOrderDecision({})).toBeNull();
  });
});
