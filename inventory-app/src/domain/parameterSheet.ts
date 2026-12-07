// The planning parameters per product: what each product has of its own, how one
// value is changed, and how the Excel parameter sheet goes out and comes back.
// The sheet itself is written and read on the server (backend/inventory_parameter_sheet.py).
import { DEFAULT_LEAD_TIME } from './params';
import { toApiLeadTime, toApiOpenOrders } from './requests';
import type { FileSkuParams, LeadTimeConfig, Params, Policy, ServiceMeasure } from './types';

/** The per-product values the page keeps: what the file gave, and what the user changed. */
export interface OwnState {
  overrides: Record<string, Partial<Params>>;
  file: Record<string, FileSkuParams>;
}

/** The parameters that can be given per product in the table and in the sheet. */
export type OwnKey = 'initialStock' | 'openOrders' | 'backorders' | 'leadTimeConfig' | 'moqValue' | 'orderQuantity' | 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel' | 'serviceMeasure';

const fixedLeadTime = (days: number, base: LeadTimeConfig = DEFAULT_LEAD_TIME): LeadTimeConfig => ({ ...base, type: 'deterministic', deterministicValue: days });

/** What a product has of its own: its file values with the user's changes over them. Nothing for a value it inherits. */
export function ownParams(sku: string, state: OwnState): Partial<Params> {
  const file = state.file[sku];
  const own: Partial<Params> = {};
  if (file) {
    if (file.initialStock != null) own.initialStock = file.initialStock;
    if (file.leadTime != null && file.leadTime !== 0) own.leadTimeConfig = fixedLeadTime(file.leadTime);
    if (file.reviewPeriod != null) own.reviewPeriod = file.reviewPeriod;
    if (file.moqValue != null) own.moqValue = file.moqValue;
    if (file.serviceLevel != null) own.serviceLevel = file.serviceLevel;
  }
  return { ...own, ...state.overrides[sku] };
}

/** The file value that sits under a parameter, if the file can give one. */
const FILE_FIELD: Partial<Record<OwnKey, keyof FileSkuParams>> = {
  initialStock: 'initialStock',
  leadTimeConfig: 'leadTime',
  moqValue: 'moqValue',
  reviewPeriod: 'reviewPeriod',
  serviceLevel: 'serviceLevel',
};

/**
 * Give a product a value of its own, or (with null) take it away so that the
 * value for all products applies again. Taking it away also drops the value
 * the file gave, otherwise that one would come back.
 */
export function setOwn<K extends OwnKey>(state: OwnState, sku: string, key: K, value: Params[K] | null): OwnState {
  if (value !== null) {
    return { ...state, overrides: { ...state.overrides, [sku]: { ...state.overrides[sku], [key]: value } } };
  }
  const { [key]: _removed, ...rest } = state.overrides[sku] || {};
  const overrides = { ...state.overrides, [sku]: rest as Partial<Params> };
  const field = FILE_FIELD[key];
  const row = state.file[sku];
  if (!field || !row || row[field] == null) return { ...state, overrides };
  return { overrides, file: { ...state.file, [sku]: { ...row, [field]: null } } };
}

// ---------- The sheet ----------

interface SheetLeadTime { type?: string; deterministic_value?: number }

/** A product's row as the server read it: only the columns the sheet has; null for an empty cell. */
export interface SheetValues {
  initial_stock?: number | null;
  lead_time_config?: SheetLeadTime | null;
  min_order_qty?: number | null;
  order_quantity?: number | null;
  backorders?: number | null;
  review_period?: number | null;
  order_interval_reviews?: number | null;
  target_service_level?: number | null;
  service_measure?: ServiceMeasure | null;
}

/** POST /inventory/parameter-sheet/read. */
export interface SheetRead {
  ok: boolean;
  rows: number;
  columns: string[];
  products: Record<string, SheetValues>;
  unknown: string[];
  unknown_count: number;
  not_in_sheet: string[];
  not_in_sheet_count: number;
  errors: Array<{ row: number; sku_id: string; column: string; message: string }>;
  error_count: number;
}

/** Parameter values in the server's names (the sheet's columns; the library adds the error persistence). */
export function toLibraryParameters(own: Partial<Params>, policy: Policy) {
  const out: Record<string, unknown> = {};
  if (own.initialStock != null) out.initial_stock = own.initialStock;
  if (own.leadTimeConfig) out.lead_time_config = toApiLeadTime(own.leadTimeConfig);
  if (own.moqValue != null) out.min_order_qty = own.moqValue;
  // The fixed order quantity belongs to (r, s, q) only; 0 means none is given.
  if (policy === 'rsq' && own.orderQuantity != null && own.orderQuantity > 0) out.order_quantity = own.orderQuantity;
  // None on its way and nothing owed are not stored: that is what a product has without them.
  const openOrders = toApiOpenOrders(own.openOrders);
  if (openOrders.length) out.open_orders = openOrders;
  if (own.backorders != null && own.backorders > 0) out.backorders = own.backorders;
  if (own.reviewPeriod != null) out.review_period = own.reviewPeriod;
  if (own.orderInterval != null) out.order_interval_reviews = own.orderInterval;
  if (own.serviceLevel != null) out.target_service_level = own.serviceLevel;
  if (own.serviceMeasure) out.service_measure = own.serviceMeasure;
  return out;
}

/** Body for POST /inventory/parameter-sheet: the products with their own values, and the values for all. */
export function sheetRequest(skus: string[], state: OwnState, defaults: Params, name: string | null) {
  return {
    policy: defaults.policy,
    name: name ? name.replace(/\.[A-Za-z0-9]+$/, '').slice(0, 120) : null,
    defaults: { ...toLibraryParameters(defaults, defaults.policy), error_persistence: Math.min(Math.max(defaults.errorPersistence || 0, 0), 0.95) },
    products: skus.map((sku) => ({ sku_id: sku, parameters: toLibraryParameters(ownParams(sku, state), defaults.policy) })),
  };
}

/**
 * Take a read sheet into the page's values: each column the sheet has replaces
 * the product's own value, an empty cell takes it away, and columns the sheet
 * does not have stay. Returns the new state and the products it touched.
 */
export function applySheet(state: OwnState, read: SheetRead, resolvedLeadTime: (sku: string) => LeadTimeConfig): { state: OwnState; changed: string[] } {
  let next = state;
  const changed: string[] = [];
  Object.entries(read.products).forEach(([sku, values]) => {
    if ('initial_stock' in values) next = setOwn(next, sku, 'initialStock', values.initial_stock ?? null);
    if ('lead_time_config' in values) {
      const days = values.lead_time_config?.deterministic_value;
      next = setOwn(next, sku, 'leadTimeConfig', days != null ? fixedLeadTime(days, resolvedLeadTime(sku)) : null);
    }
    if ('min_order_qty' in values) next = setOwn(next, sku, 'moqValue', values.min_order_qty ?? null);
    if ('order_quantity' in values) next = setOwn(next, sku, 'orderQuantity', values.order_quantity ?? null);
    if ('backorders' in values) next = setOwn(next, sku, 'backorders', values.backorders ?? null);
    if ('review_period' in values) next = setOwn(next, sku, 'reviewPeriod', values.review_period ?? null);
    if ('order_interval_reviews' in values) next = setOwn(next, sku, 'orderInterval', values.order_interval_reviews ?? null);
    if ('target_service_level' in values) next = setOwn(next, sku, 'serviceLevel', values.target_service_level ?? null);
    if ('service_measure' in values) next = setOwn(next, sku, 'serviceMeasure', values.service_measure ?? null);
    if (Object.keys(values).length) changed.push(sku);
  });
  return { state: next, changed };
}

export { fixedLeadTime };
