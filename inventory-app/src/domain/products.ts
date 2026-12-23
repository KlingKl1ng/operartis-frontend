// The products as the board lists them: where each stands, and in which order they come.
import type { SpreadBasis } from './forecastRun';
import { rowService, type SummaryRow } from './summary';
import type { Policy, ServiceMeasure } from './types';

export type SortKey = 'sku' | 'orderToday' | 'service' | 'target' | 'policy' | 'status';
export const SORT_KEYS: SortKey[] = ['sku', 'orderToday', 'service', 'target', 'policy', 'status'];
export type ProductStatus = 'notRun' | 'running' | 'optimized' | 'untuned' | 'failed' | 'incomplete';

/**
 * The products that need attention first: failed, a result that could not be tuned to its target,
 * no stock given, then not run, running, optimized.
 */
const RANK: Record<ProductStatus, number> = { failed: 0, untuned: 1, incomplete: 1.5, notRun: 2, running: 3, optimized: 4 };

export interface Product {
  sku: string;
  forecastDays: number;
  status: ProductStatus;
  row: SummaryRow | null;
  /** The parameters were changed after this result was made. */
  outdated?: boolean;
  /** Why the engine could not optimize it, if it failed in its last run. */
  failure?: string;
  /** It runs with values other than the ones in the file. */
  edited?: boolean;
  /** For a forecast run: where the product's forecast error spread comes from. */
  spreadBasis?: SpreadBasis;
  /** What the product is set to run with: shown until it has a result. */
  preset?: { target: number; measure: ServiceMeasure; policy: Policy; orderQuantity: number | null };
}

/** The column the board is ordered by; null keeps the order of the input. */
export interface Sort { key: SortKey; ascending: boolean }

/** The same column again turns the order round. */
export const nextSort = (sort: Sort | null, key: SortKey): Sort => (sort?.key === key ? { key, ascending: !sort.ascending } : { key, ascending: true });

/**
 * The products in the chosen order, only those below target when that filter is on and only
 * those whose name holds what is searched for. The product page steps through this list.
 */
export function shownProducts(all: Product[], sort: Sort | null, belowTargetOnly: boolean, query = ''): Product[] {
  const wanted = query.trim().toLowerCase();
  const products = all.filter((product) => (!belowTargetOnly || (product.row && !product.row.reached)) && (!wanted || product.sku.toLowerCase().includes(wanted)));
  if (!sort) return products;
  const value = ({ sku, status, row, preset }: Product): string | number | undefined => {
    if (sort.key === 'sku') return sku.toLowerCase();
    if (sort.key === 'status') return RANK[status];
    // How far the achieved figure lies below (or above) the target.
    if (sort.key === 'target') return row ? rowService(row) - row.target : undefined;
    if (sort.key === 'policy') return row?.policy ?? preset?.policy;
    if (sort.key === 'service') return row ? rowService(row) : undefined;
    return row?.orderToday ?? undefined;
  };
  return [...products].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    // In a result column, products without a result stay at the bottom either way.
    if (left === undefined || right === undefined) return left === right ? 0 : left === undefined ? 1 : -1;
    const order = left > right ? 1 : left < right ? -1 : 0;
    return sort.ascending ? order : -order;
  });
}
