// What the overview shows per product, and the colour bands used across the module.
import { serviceMeasureOf } from './params';
import type { OptimizationResult, OrderDecision, Policy, ServiceMeasure } from './types';

export type Level = 'good' | 'warn' | 'bad';

type Judged = Pick<OptimizationResult, 'achievedAlpha' | 'achievedAlphaPeriod' | 'achievedBeta' | 'targetAlpha' | 'serviceMeasure'>;
/** The achieved figure of the measure the target was set for. */
export const targetedService = (result: Judged) => (
  result.serviceMeasure === 'fill' ? result.achievedBeta : result.serviceMeasure === 'period' ? result.achievedAlphaPeriod ?? 0 : result.achievedAlpha
);
/** The target is a floor: reached means at or above it. */
export const targetReached = (result: Judged) => targetedService(result) >= result.targetAlpha - 1e-9;

export interface SummaryRow {
  sku: string;
  /** α_c: the share of replenishment cycles without a stockout. */
  alpha: number;
  /** α_p: the share of days without a stockout; null where the result does not give it. */
  alphaPeriod: number | null;
  beta: number;
  /** The policy the result was made with, and its q for (r, s, q). */
  policy: Policy;
  orderQuantity: number | null;
  /** What to order on the decision day (0: nothing); undefined for a result that does not say. */
  orderToday: number | undefined;
  /** The figures behind it. */
  decision: OrderDecision | null;
  /** The measure the target was set for, the target, and whether the tuned policy reaches it. */
  measure: ServiceMeasure;
  target: number;
  reached: boolean;
}

/**
 * How a product stands against its target: reached, below it, or (an untuned
 * policy whose figure is not below the target) not judged.
 */
type Standing = Pick<SummaryRow, 'alpha' | 'alphaPeriod' | 'beta' | 'measure' | 'target' | 'reached'>;
/** The achieved figure of the measure the product's target was set for. */
export const rowService = (row: Pick<Standing, 'alpha' | 'alphaPeriod' | 'beta' | 'measure'>) => (
  row.measure === 'fill' ? row.beta : row.measure === 'period' ? row.alphaPeriod ?? 0 : row.alpha
);

export function targetLevel(row: Standing): Level {
  if (row.reached) return 'good';
  return rowService(row) < row.target - 1e-9 ? 'bad' : 'warn';
}

/** A product's overview figures: the optimizer's averages over its simulation runs. */
export function summaryRow(sku: string, optimum: OptimizationResult | undefined): SummaryRow | null {
  if (!optimum) return null;
  return {
    sku,
    alpha: optimum.achievedAlpha,
    alphaPeriod: optimum.achievedAlphaPeriod ?? null,
    beta: optimum.achievedBeta,
    policy: optimum.policy ?? 'rsS',
    orderQuantity: optimum.orderQuantity ?? null,
    orderToday: optimum.orderToday?.orderQty,
    decision: optimum.orderToday ?? null,
    target: optimum.targetAlpha,
    measure: serviceMeasureOf(optimum.serviceMeasure),
    reached: optimum.status === 'tuned' && targetReached(optimum),
  };
}

export interface SummaryTotals {
  count: number;
  avgAlpha: number;
  /** Over the products whose result gives it; null when none does. */
  avgAlphaPeriod: number | null;
  avgBeta: number;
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
  const periods = rows.flatMap((row) => (row.alphaPeriod == null ? [] : [row.alphaPeriod]));
  const sharedTarget = (measure: ServiceMeasure) => {
    const targets = [...new Set(rows.filter((row) => row.measure === measure).map((row) => row.target))];
    return targets.length === 0 ? null : targets.length === 1 ? targets[0] : 'mixed';
  };
  return {
    count,
    avgAlpha: mean((row) => row.alpha),
    avgAlphaPeriod: periods.length ? periods.reduce((sum, value) => sum + value, 0) / periods.length : null,
    avgBeta: mean((row) => row.beta),
    belowTarget: rows.filter((row) => !row.reached).length,
    worst: levels.includes('bad') ? 'bad' : levels.includes('warn') ? 'warn' : 'good',
    targets: { cycle: sharedTarget('cycle'), period: sharedTarget('period'), fill: sharedTarget('fill') },
  };
}
