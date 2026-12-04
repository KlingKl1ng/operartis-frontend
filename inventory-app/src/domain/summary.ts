// What the overview shows per product, and the colour bands used across the module.
import type { OptimizationResult, ServiceMeasure, SimResult } from './types';

export type Level = 'good' | 'warn' | 'bad';

/** Fewer than half a stockout day on average counts as rare. */
export const stockoutsAreRare = (days: number) => days < 0.5;
type Judged = Pick<OptimizationResult, 'achievedAlpha' | 'achievedBeta' | 'targetAlpha' | 'serviceMeasure'>;
/** The achieved figure of the measure the target was set for. */
export const targetedService = (result: Judged) => (result.serviceMeasure === 'fill' ? result.achievedBeta : result.achievedAlpha);
/** The target is a floor: reached means at or above it. */
export const targetReached = (result: Judged) => targetedService(result) >= result.targetAlpha - 1e-9;

export interface SummaryRow {
  sku: string;
  alpha: number;
  beta: number;
  avgInventory: number;
  stockouts: number;
  safetyFactor: number;
  /** The policy itself: the reorder point s and the order-up-to level S, averaged over the forecast period. */
  reorderPoint: number;
  orderUpTo: number;
  /** The measure the target was set for, the target, and whether the tuned policy reaches it. */
  measure: ServiceMeasure;
  target: number;
  reached: boolean;
}

/**
 * How a product stands against its target: reached, below it, or (an untuned
 * policy whose figure is not below the target) not judged.
 */
export function targetLevel(row: Pick<SummaryRow, 'alpha' | 'beta' | 'measure' | 'target' | 'reached'>): Level {
  if (row.reached) return 'good';
  return (row.measure === 'fill' ? row.beta : row.alpha) < row.target - 1e-9 ? 'bad' : 'warn';
}

/** A product's overview figures: the optimizer's averages over its simulation runs. */
export function summaryRow(sku: string, sim: SimResult | undefined, optimum: OptimizationResult | undefined): SummaryRow | null {
  if (!optimum) return null;
  return {
    sku,
    alpha: optimum.achievedAlpha,
    beta: optimum.achievedBeta,
    avgInventory: optimum.mcAvgInventory || sim?.metrics?.avgInventory || 0,
    stockouts: optimum.mcAvgStockoutDays || sim?.metrics?.totalStockouts || 0,
    safetyFactor: optimum.optimalSafetyFactor,
    reorderPoint: optimum.avgSt,
    orderUpTo: optimum.avgST,
    target: optimum.targetAlpha,
    measure: optimum.serviceMeasure === 'fill' ? 'fill' : 'cycle',
    reached: optimum.status === 'tuned' && targetReached(optimum),
  };
}

export interface SummaryTotals {
  count: number;
  avgAlpha: number;
  avgBeta: number;
  avgStockouts: number;
  /** Products whose policy does not reach its target. */
  belowTarget: number;
  /** The worst standing among the products. */
  worst: Level;
  /** Per measure, the target its products share: 'mixed' when they differ, null when no product uses the measure. */
  targets: Record<ServiceMeasure, number | 'mixed' | null>;
}

export function summaryTotals(rows: SummaryRow[]): SummaryTotals {
  const count = rows.length;
  const mean = (pick: (row: SummaryRow) => number) => (count ? rows.reduce((sum, row) => sum + pick(row), 0) / count : 0);
  const levels = rows.map(targetLevel);
  const sharedTarget = (measure: ServiceMeasure) => {
    const targets = [...new Set(rows.filter((row) => row.measure === measure).map((row) => row.target))];
    return targets.length === 0 ? null : targets.length === 1 ? targets[0] : 'mixed';
  };
  return {
    count,
    avgAlpha: mean((row) => row.alpha),
    avgBeta: mean((row) => row.beta),
    avgStockouts: mean((row) => row.stockouts),
    belowTarget: rows.filter((row) => !row.reached).length,
    worst: levels.includes('bad') ? 'bad' : levels.includes('warn') ? 'warn' : 'good',
    targets: { cycle: sharedTarget('cycle'), fill: sharedTarget('fill') },
  };
}
