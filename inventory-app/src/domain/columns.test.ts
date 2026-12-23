import { describe, expect, it } from 'vitest';
import { translator } from '../i18n';
import { COLUMNS, columnsFor, leadTimeDays } from './columns';
import { DEFAULT_LEAD_TIME, DEFAULT_PARAMS } from './params';

const column = (key: string) => COLUMNS.find((entry) => entry.key === key)!;

describe('the columns of the parameter table', () => {
  it('show the order quantity only while a product has a fixed lot', () => {
    expect(columnsFor(['rsS', 'rsS']).some((entry) => entry.key === 'orderQuantity')).toBe(false);
    expect(columnsFor(['rsS', 'rsq'])).toHaveLength(COLUMNS.length);
  });
  it('take only figures the engine can work with', () => {
    expect(column('reviewPeriod').accept(7.5)).toBeNull();
    expect(column('reviewPeriod').accept(0)).toBeNull();
    expect(column('initialStock').accept(0)).toBe(0);
    expect(column('initialStock').accept(-1)).toBeNull();
    expect(column('orderQuantity').accept(0)).toBeNull();
    expect(column('errorPersistence').accept(1)).toBeNull();
  });
  it('take and show the service level in percent', () => {
    expect(column('serviceLevel').accept(97.5)).toBe(0.975);
    expect(column('serviceLevel').accept(50)).toBeNull();
    expect(column('serviceLevel').accept(100)).toBeNull();
    expect(column('serviceLevel').shown({ ...DEFAULT_PARAMS, serviceLevel: 0.975 })).toBe(97.5);
  });
  it('write a lead time in days whatever its kind', () => {
    const t = translator('en');
    expect(leadTimeDays({ ...DEFAULT_LEAD_TIME, type: 'deterministic', deterministicValue: 14 }, t)).toBe('14');
    expect(leadTimeDays({ ...DEFAULT_LEAD_TIME, type: 'uniform', uniformMin: 7, uniformMax: 21 }, t)).toBe('7–21');
    expect(leadTimeDays({ ...DEFAULT_LEAD_TIME, type: 'poisson', poissonLambda: 6.5 }, t)).toBe('≈ 6.5');
  });
});
