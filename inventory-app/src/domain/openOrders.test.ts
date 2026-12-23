import { describe, expect, it } from 'vitest';
import { completeOrders, openOrdersTotal, typedNumber } from './openOrders';

describe('open orders while they are typed', () => {
  it('takes only rows with a quantity above zero and a date', () => {
    expect(completeOrders([{ quantity: '120', date: '2026-12-28' }, { quantity: '40', date: '' }, { quantity: '0', date: '2026-12-28' }, { quantity: 'x', date: '2026-12-28' }])).toEqual([{ quantity: 120, arrivalDate: '2026-12-28' }]);
  });
  it('reads a comma as well as a point', () => {
    expect(typedNumber(' 12,5 ')).toBe(12.5);
    expect(typedNumber('12.5')).toBe(12.5);
    expect(typedNumber('')).toBeNull();
    expect(typedNumber('1,2,3')).toBeNull();
  });
  it('adds up what is on its way', () => { expect(openOrdersTotal([{ quantity: 10, arrivalDate: '' }, { quantity: 5.5, arrivalDate: '' }])).toBe(15.5); expect(openOrdersTotal(undefined)).toBe(0); });
});
