// The columns of the parameter table: what each shows, and which figures it takes.
import type { HelpTopic } from '../i18n/help';
import type { TextKey, Translator } from '../i18n';
import { leadTimeMean } from './params';
import type { LeadTimeConfig, LeadTimeType, Params, Policy, ServiceMeasure } from './types';

/** A change of one cell: the new value, or null to take the product's own value away. */
export type ParameterChange =
  | { key: NumberKey; value: number | null }
  | { key: 'serviceMeasure'; value: ServiceMeasure | null }
  | { key: 'policy'; value: Policy | null };
type NumberKey = 'initialStock' | 'backorders' | 'leadTimeDays' | 'orderQuantity' | 'moqValue' | 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel';

export interface Column {
  /** 'openOrders' is a list: it has a cell of its own, opened in a window. */
  key: NumberKey | 'openOrders';
  label: TextKey;
  /** What the column means, where its name does not say it. */
  hint?: TextKey;
  /** The explanation the "i" in its heading opens. */
  help?: HelpTopic;
  /** Only for products with this policy; shown while any product has it. */
  policy?: Policy;
  /** What an empty cell means where there is no default either. */
  empty?: TextKey;
  /** The value as shown in the cell (the service level in percent). */
  shown: (params: Partial<Params>) => number | undefined;
  /** What the user typed, as the value to keep; null if it is not acceptable. */
  accept: (typed: number) => number | null;
}

const whole = (low: number, high: number) => (typed: number) => (Number.isInteger(typed) && typed >= low && typed <= high ? typed : null);
const notNegative = (typed: number) => (typed >= 0 ? typed : null);

export const COLUMNS: Column[] = [
  { key: 'initialStock', label: 'params.initialStock', hint: 'params.initialStock_hint', shown: (params) => params.initialStock ?? undefined, accept: notNegative },
  { key: 'openOrders', label: 'params.openOrders', hint: 'params.openOrders_hint', shown: () => undefined, accept: () => null },
  { key: 'backorders', label: 'params.backorders', hint: 'params.backorders_hint', shown: (params) => params.backorders, accept: notNegative },
  { key: 'leadTimeDays', label: 'params.leadTimeDays', shown: (params) => (params.leadTimeConfig?.type === 'deterministic' ? params.leadTimeConfig.deterministicValue : undefined), accept: whole(1, 3650) },
  // (r, s, q): the fixed quantity of one order. Empty: the forecast demand of one order interval.
  { key: 'orderQuantity', label: 'params.orderQuantity', hint: 'params.orderQuantity_hint', policy: 'rsq', empty: 'params.auto', shown: (params) => params.orderQuantity || undefined, accept: (typed) => (typed > 0 ? typed : null) },
  { key: 'moqValue', label: 'params.moqValue', shown: (params) => params.moqValue, accept: notNegative },
  { key: 'reviewPeriod', label: 'params.reviewPeriod', help: 'reviewPeriod', shown: (params) => params.reviewPeriod, accept: whole(1, 365) },
  // Chosen from a list, as in the settings: a whole number of reviews, shown in days.
  { key: 'orderInterval', label: 'params.orderInterval', help: 'orderInterval', shown: (params) => params.orderInterval, accept: whole(1, 52) },
  { key: 'errorPersistence', label: 'params.errorPersistence', help: 'errorPersistence', shown: (params) => params.errorPersistence, accept: (typed) => (typed >= 0 && typed < 1 ? typed : null) },
  { key: 'serviceLevel', label: 'params.serviceLevel', help: 'serviceLevel', shown: (params) => (params.serviceLevel == null ? undefined : Math.round(params.serviceLevel * 1000) / 10), accept: (typed) => (typed > 50 && typed < 100 ? typed / 100 : null) },
];

/** The columns of the policies the products run with: the order quantity only while a product has (r, s, q). */
export const columnsFor = (policies: Iterable<Policy>): Column[] => {
  const used = new Set(policies);
  return COLUMNS.filter((column) => !column.policy || used.has(column.policy));
};

export const LEAD_TIME_KIND: Record<LeadTimeType, TextKey> = {
  deterministic: 'leadtime.fixed', value: 'leadtime.list', poisson: 'leadtime.poisson', binomial: 'leadtime.binomial', uniform: 'leadtime.uniform',
};

/** A lead time in days, whatever its kind: the fixed value, the range of a uniform one, otherwise the expected value marked "≈". */
export function leadTimeDays(config: LeadTimeConfig, t: Translator): string {
  if (config.type === 'deterministic') return t.number(config.deterministicValue);
  if (config.type === 'uniform') return `${t.number(config.uniformMin)}–${t.number(config.uniformMax)}`;
  return `≈ ${t.number(leadTimeMean(config), 0, 1)}`;
}
