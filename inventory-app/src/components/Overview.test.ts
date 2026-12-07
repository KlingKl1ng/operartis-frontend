import { describe, expect, it } from 'vitest';
import type { SummaryRow } from '../domain/summary';
import { shownProducts, type OverviewProduct } from './Overview';

const row = (sku: string, alpha: number, reached: boolean): SummaryRow => ({
  sku, alpha, alphaPeriod: 0.99, beta: 0.99, policy: 'rsS', orderQuantity: null, orderToday: Math.round(alpha * 1000), decision: null, measure: 'cycle', target: 0.95, reached,
});
const products: OverviewProduct[] = [
  { sku: 'B', forecastDays: 30, status: 'optimized', row: row('B', 0.96, true) },
  { sku: 'A', forecastDays: 30, status: 'untuned', row: row('A', 0.88, false) },
  { sku: 'D', forecastDays: 30, status: 'notRun', row: null },
  { sku: 'C', forecastDays: 30, status: 'optimized', row: row('C', 0.951, true) },
  { sku: 'E', forecastDays: 30, status: 'failed', row: null },
];
const skus = (list: OverviewProduct[]) => list.map((product) => product.sku).join('');

describe('the list the overview table shows and the product page steps through', () => {
  it('keeps the order of the input until a column is chosen', () => {
    expect(skus(shownProducts(products, null, false))).toBe('BADCE');
  });

  it('orders by a column, with products without a result at the bottom either way', () => {
    expect(skus(shownProducts(products, { key: 'service', ascending: true }, false))).toBe('ACBDE');
    expect(skus(shownProducts(products, { key: 'service', ascending: false }, false))).toBe('BCADE');
    expect(skus(shownProducts(products, { key: 'sku', ascending: false }, false))).toBe('EDCBA');
  });

  it('orders by what to order today, largest first', () => {
    expect(skus(shownProducts(products, { key: 'orderToday', ascending: false }, false))).toBe('BCADE');
  });

  it('orders by the target from the product furthest below it, with products without a result at the bottom', () => {
    expect(skus(shownProducts(products, { key: 'target', ascending: true }, false))).toBe('ACBDE');
    expect(skus(shownProducts(products, { key: 'target', ascending: false }, false))).toBe('BCADE');
  });

  it('puts the problem products first when ordered by the status', () => {
    // Failed, not tuned, not run, then the optimized ones.
    expect(skus(shownProducts(products, { key: 'status', ascending: true }, false))).toBe('EADBC');
  });

  it('orders by the policy also the products that have no result yet, by the one they are set to', () => {
    const preset = (policy: 'rsS' | 'rsq') => ({ target: 0.95, measure: 'cycle' as const, policy, orderQuantity: null });
    const mixed: OverviewProduct[] = [
      { sku: 'X', forecastDays: 30, status: 'notRun', row: null, preset: preset('rsq') },
      { sku: 'Y', forecastDays: 30, status: 'optimized', row: row('Y', 0.96, true), preset: preset('rsS') },
      { sku: 'Z', forecastDays: 30, status: 'notRun', row: null, preset: preset('rsS') },
    ];
    expect(skus(shownProducts(mixed, { key: 'policy', ascending: false }, false))).toBe('XYZ');
  });

  it('lists only the products below target when that filter is on', () => {
    expect(skus(shownProducts(products, { key: 'sku', ascending: true }, true))).toBe('A');
  });
});
