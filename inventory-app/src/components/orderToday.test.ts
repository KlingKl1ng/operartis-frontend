import { describe, expect, it } from 'vitest';
import { translator } from '../i18n';
import type { OrderDecision } from '../domain/types';
import { decisionReason } from './orderToday';

const t = translator('en');
const lots = (changes: Partial<OrderDecision> = {}): OrderDecision => ({
  date: '2026-12-06', stock: 100, openOrders: 0, backorders: 0, inventoryPosition: 100, reorderPoint: 264, orderUpTo: 314, lotSize: 50, orderQty: 200, ...changes,
});
const decision = (changes: Partial<OrderDecision> = {}): OrderDecision => ({
  date: '2026-12-06', stock: 2500, openOrders: 0, backorders: 0, inventoryPosition: 2500, reorderPoint: 2701, orderUpTo: 4124, lotSize: null, orderQty: 1624, ...changes,
});

describe('why the order of the decision day is what it is', () => {
  it('names the position against s and the level ordered up to', () => {
    expect(decisionReason(decision(), t)).toBe('2026-12-06: position 2,500 ≤ s 2,701, order up to S 4,124');
  });

  it('says when no order is due', () => {
    expect(decisionReason(decision({ stock: 3200, inventoryPosition: 3200, orderQty: 0 }), t)).toBe('2026-12-06: position 3,200 > s 2,701, no order is due');
  });

  it('points out an order raised to the minimum order quantity', () => {
    expect(decisionReason(decision({ stock: 2650, inventoryPosition: 2650, orderQty: 2000 }), t)).toContain('raised to the minimum order quantity');
    expect(decisionReason(decision(), t)).not.toContain('raised');
  });

  it('names the lots of a fixed order quantity', () => {
    expect(decisionReason(lots(), t)).toBe('2026-12-06: position 100 ≤ s 264, order 4 × 50');
    expect(decisionReason(lots({ orderQty: 0, inventoryPosition: 300 }), t)).toContain('no order is due');
  });
});
