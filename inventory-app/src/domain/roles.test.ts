import { describe, expect, test } from 'vitest';
import { autoMapping } from '../parsing/mapping';
import { columnRoles, withParameter } from './roles';

describe('the role of a column', () => {
  test('a report: only the forecast at the end of its dates is demand', () => {
    const headers = ['SKU', 'Resid_Std', '01.01.2026', '02.01.2026', '03.01.2026', '04.01.2026', 'Initial_Stock'];
    const { mapping } = autoMapping(headers, { isOperartisForecast: true, forecastHorizon: 2 });
    expect(headers.map(columnRoles(mapping))).toEqual(['sku', 'error', 'none', 'none', 'demand', 'demand', 'parameter']);
  });
  test('one row per product and date', () => {
    const headers = ['sku_id', 'date', 'P50', 'P90', 'note'];
    expect(headers.map(columnRoles(autoMapping(headers).mapping))).toEqual(['sku', 'date', 'demand', 'upper', 'none']);
  });
  test('a parameter is locked with its column and unlocked without it', () => {
    const { mapping, locks } = autoMapping(['sku_id', 'date', 'P50', 'P90', 'stock']);
    const chosen = withParameter(mapping, locks, 'initial_stock', 'stock');
    expect([chosen.mapping.initial_stock, chosen.locks.initial_stock]).toEqual(['stock', true]);
    expect(withParameter(chosen.mapping, chosen.locks, 'initial_stock', '').locks.initial_stock).toBe(false);
  });
});
