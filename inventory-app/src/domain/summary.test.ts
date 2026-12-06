import { describe, expect, it } from 'vitest';
import { summaryRow, summaryTotals, targetLevel, targetReached } from './summary';
import type { OptimizationResult } from './types';

const optimum = { achievedAlpha: 0.951, achievedAlphaPeriod: 0.992, achievedBeta: 0.98, optimalSafetyFactor: 2.4, avgSt: 120, avgST: 180, mcAvgInventory: 300, mcAvgStockoutDays: 1.2, targetAlpha: 0.95, serviceMeasure: 'cycle', status: 'tuned' } as OptimizationResult;

describe('overview figures', () => {
  it('shows the optimizer result, and nothing for a product that was not optimized', () => {
    expect(summaryRow('A', optimum)).toEqual({ sku: 'A', alpha: 0.951, alphaPeriod: 0.992, beta: 0.98, policy: 'rsS', orderQuantity: null, orderToday: undefined, decision: null, target: 0.95, measure: 'cycle', reached: true });
    expect(summaryRow('A', undefined)).toBeNull();
  });

  it('leaves the share of days open for a result from before the engine gave it', () => {
    const old = summaryRow('A', { ...optimum, achievedAlphaPeriod: null })!;
    expect(old.alphaPeriod).toBeNull();
    // The average is over the products that have the figure.
    expect(summaryTotals([old, summaryRow('B', optimum)!]).avgAlphaPeriod).toBeCloseTo(0.992);
    expect(summaryTotals([old]).avgAlphaPeriod).toBeNull();
  });

  it('averages over the products that have a result', () => {
    const rows = [summaryRow('A', optimum)!, summaryRow('B', { ...optimum, achievedAlpha: 0.85 })!];
    expect(summaryTotals(rows)).toMatchObject({ count: 2, belowTarget: 1 });
    expect(summaryTotals(rows).avgAlpha).toBeCloseTo(0.9005);
    expect(summaryTotals([])).toEqual({ count: 0, avgAlpha: 0, avgAlphaPeriod: null, avgBeta: 0, belowTarget: 0, worst: 'good', targets: { cycle: null, period: null, fill: null } });
  });

  it('colours a product by its target: reached, below it, or not judged', () => {
    const row = (changes: Partial<OptimizationResult>) => summaryRow('A', { ...optimum, ...changes })!;
    expect(targetLevel(row({}))).toBe('good');
    expect(targetLevel(row({ achievedAlpha: 0.9 }))).toBe('bad');
    expect(targetLevel(row({ status: 'target_not_reachable', achievedAlpha: 0.9 }))).toBe('bad');
    // Untuned because the forecast is too short, but the figure is not below the target: nothing to alarm about.
    expect(targetLevel(row({ status: 'forecast_too_short' }))).toBe('warn');
  });

  it('gives the target the products of a measure share, and the worst standing', () => {
    const cycle = summaryRow('A', optimum)!;
    const fill = summaryRow('B', { ...optimum, serviceMeasure: 'fill', targetAlpha: 0.975 })!;
    expect(summaryTotals([cycle, fill])).toMatchObject({ targets: { cycle: 0.95, period: null, fill: 0.975 }, worst: 'good' });
    const other = summaryRow('C', { ...optimum, targetAlpha: 0.99 })!;
    expect(summaryTotals([cycle, other])).toMatchObject({ targets: { cycle: 'mixed', fill: null }, worst: 'bad', belowTarget: 1 });
    expect(summaryTotals([summaryRow('D', { ...optimum, status: 'forecast_too_short' })!]).worst).toBe('warn');
  });

  it('counts the target as reached only at or above it', () => {
    const reached = (achievedAlpha: number) => targetReached({ achievedAlpha, achievedAlphaPeriod: 0.5, achievedBeta: 0.5, targetAlpha: 0.95, serviceMeasure: 'cycle' });
    expect([reached(0.95), reached(0.953), reached(0.949)]).toEqual([true, true, false]);
  });

  it('judges the figure the target was set for', () => {
    // A fill-rate target of 95%: reached with 95.2% of demand served, although only 59% of cycles had no shortage.
    const fill = { ...optimum, serviceMeasure: 'fill' as const, achievedAlpha: 0.59, achievedBeta: 0.952 };
    expect(targetReached(fill)).toBe(true);
    expect(summaryRow('A', fill)).toMatchObject({ measure: 'fill', reached: true });
    expect(targetReached({ ...fill, achievedBeta: 0.94 })).toBe(false);
    // A target of 95% of days: reached with 95.3% of days without a shortage, although only 73% of cycles had none.
    const period = { ...optimum, serviceMeasure: 'period' as const, achievedAlpha: 0.73, achievedAlphaPeriod: 0.953 };
    expect(targetReached(period)).toBe(true);
    expect(summaryRow('A', period)).toMatchObject({ measure: 'period', reached: true });
    expect(targetLevel(summaryRow('A', { ...period, achievedAlphaPeriod: 0.94 })!)).toBe('bad');
    expect(summaryTotals([summaryRow('A', period)!]).targets).toEqual({ cycle: null, period: 0.95, fill: null });
    // A policy that could not be tuned does not count as reaching its target.
    expect(summaryRow('A', { ...optimum, status: 'forecast_too_short' })).toMatchObject({ reached: false });
  });
});
