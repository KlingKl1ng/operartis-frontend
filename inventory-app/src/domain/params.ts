// Parameter defaults, limits, and which value wins for a product.
import type { FileSkuParams, LeadTimeConfig, LockState, Params, Policy, ServiceMeasure } from './types';

/** The measures a target can be set for, in the order they are offered. */
export const SERVICE_MEASURES: ServiceMeasure[] = ['cycle', 'period', 'fill'];
/** How each is written. The index after the underscore is shown as a subscript (see components/Label). */
export const MEASURE_SYMBOL: Record<ServiceMeasure, string> = { cycle: 'α_c', period: 'α_p', fill: 'β' };
/** The measure a request or a stored result names; anything else is the cycle measure, as before the others existed. */
export const serviceMeasureOf = (value: unknown): ServiceMeasure => (value === 'fill' || value === 'period' ? value : 'cycle');

export const DEFAULT_LEAD_TIME: LeadTimeConfig = {
  type: 'deterministic',
  deterministicValue: 14,
  values: [{ value: 14, probability: 1.0 }],
  poissonLambda: 14,
  binomialN: 20,
  binomialP: 0.7,
  uniformMin: 7,
  uniformMax: 21,
};

/** The policy a request or a stored input names; anything else is (r, s, S), as before the others existed. */
export const policyOf = (value: unknown): Policy => (value === 'rsq' ? 'rsq' : 'rsS');
export const POLICIES: Policy[] = ['rsS', 'rsq'];

export const DEFAULT_PARAMS: Params = {
  policy: 'rsS',
  // No stock for all products until the user gives one: a product without stock cannot be optimized.
  initialStock: null,
  openOrders: [],
  backorders: 0,
  leadTimeConfig: DEFAULT_LEAD_TIME,
  reviewPeriod: 7,
  serviceLevel: 0.95,
  moqValue: 0,
  orderQuantity: 0,
  orderInterval: 1,
  errorPersistence: 0,
  serviceMeasure: 'cycle',
};

export const REVIEW_PERIODS = [1, 7, 14, 30] as const;
/** Choices for the number of reviews between two orders. */
export const ORDER_INTERVALS = [1, 2, 3, 4, 6, 8, 12] as const;
/** Choices for how much of a day's forecast error carries over into the next day. */
export const ERROR_PERSISTENCE = [0, 0.3, 0.5, 0.7] as const;
/** Service-level slider, in percent. */
export const SERVICE_LEVEL = { min: 80, max: 99.5, step: 0.5, presets: [84, 90, 95, 97.5, 99] } as const;
export const MONTE_CARLO_RUNS = 500;
/** A result judged on fewer cycles per run than this is flagged as resting on little. */
export const FEW_CYCLES = 3;
export const OPTIMIZER = { tolerance: 0.01, max_iterations: 15, num_simulation_runs: MONTE_CARLO_RUNS } as const;

/** Sidebar values with a product's file values laid over them. */
export function withFileParams(base: Params, file: FileSkuParams | undefined): Params {
  if (!file) return base;
  return {
    ...base,
    initialStock: file.initialStock ?? base.initialStock,
    leadTimeConfig: file.leadTime != null && file.leadTime !== 0
      ? { ...base.leadTimeConfig, type: 'deterministic', deterministicValue: file.leadTime }
      : base.leadTimeConfig,
    reviewPeriod: file.reviewPeriod ?? base.reviewPeriod,
    serviceLevel: file.serviceLevel ?? base.serviceLevel,
    moqValue: file.moqValue ?? base.moqValue,
  };
}

export interface ParamSources {
  /** The values for all products, as set on the overview. */
  defaults: Params;
  /** What the user changed for single products; only the changed fields. */
  overrides: Record<string, Partial<Params>>;
  file: Record<string, FileSkuParams>;
}

/**
 * The parameters a product runs with. In order of priority:
 * 1. what the user set for that product,
 * 2. the values in the uploaded file,
 * 3. the values for all products.
 */
export function resolveSkuParams(sku: string, sources: ParamSources): Params {
  return { ...withFileParams(sources.defaults, sources.file[sku]), ...sources.overrides[sku] };
}

/** Whether the user's own values for a product change what it runs with. */
export function hasOwnValues(sku: string, sources: ParamSources): boolean {
  const own = sources.overrides[sku];
  if (!own) return false;
  const base = withFileParams(sources.defaults, sources.file[sku]);
  return JSON.stringify({ ...base, ...own }) !== JSON.stringify(base);
}

/** The parameters the uploaded file gives for at least one product. They differ per product. */
export function fileGivenFields(file: Record<string, FileSkuParams>) {
  const rows = Object.values(file);
  return {
    initialStock: rows.some((row) => row.initialStock != null),
    leadTime: rows.some((row) => row.leadTime != null && row.leadTime !== 0),
    reviewPeriod: rows.some((row) => row.reviewPeriod != null),
    moq: rows.some((row) => row.moqValue != null),
    serviceLevel: rows.some((row) => row.serviceLevel != null),
  };
}

/**
 * The file parameters the user chose to lock when mapping the columns. They
 * cannot be edited until the user unlocks them for a product.
 */
export function lockedFields(hasProducts: boolean, locks: LockState) {
  return {
    initialStock: hasProducts && Boolean(locks.initial_stock),
    leadTime: hasProducts && Boolean(locks.lead_time_mean),
    reviewPeriod: hasProducts && Boolean(locks.review_period),
    moq: hasProducts && Boolean(locks.min_order_qty),
    serviceLevel: hasProducts && Boolean(locks.target_service_level),
  };
}

/** Probabilities of a lead-time value list must add up to 1 (within 0.01). */
export function leadTimeProbabilitySum(config: LeadTimeConfig): number {
  return config.values.reduce((sum, item) => sum + (Number(item.probability) || 0), 0);
}

/** The lead time in days a product can expect: the fixed value, or the mean of the distribution. */
export function leadTimeMean(config: LeadTimeConfig): number {
  switch (config.type) {
    case 'poisson': return config.poissonLambda;
    case 'binomial': return config.binomialN * config.binomialP;
    case 'uniform': return (config.uniformMin + config.uniformMax) / 2;
    case 'value': return config.values.reduce((sum, item) => sum + (Number(item.value) || 0) * (Number(item.probability) || 0), 0);
    default: return config.deterministicValue;
  }
}

export function leadTimeValuesValid(config: LeadTimeConfig): boolean {
  return config.type !== 'value' || Math.abs(leadTimeProbabilitySum(config) - 1) < 0.01;
}
