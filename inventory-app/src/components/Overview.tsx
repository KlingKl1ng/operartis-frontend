import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, CircleAlert, CircleCheck, History, ListFilter, PencilLine, TriangleAlert, X } from 'lucide-react';
import type { SpreadBasis } from '../domain/forecastRun';
import { MONTE_CARLO_RUNS } from '../domain/params';
import { stockoutsAreRare, summaryTotals, targetLevel, type SummaryRow } from '../domain/summary';
import type { TextKey, Translator } from '../i18n';
import { label as upper } from './Label';

export type SortKey = 'sku' | 'target' | 'alpha' | 'beta' | 'reorderPoint' | 'orderUpTo' | 'safetyFactor' | 'avgInventory' | 'stockouts';

export type ProductStatus = 'notRun' | 'running' | 'optimized' | 'untuned' | 'failed' | 'incomplete';

const STATUS: Record<ProductStatus, { label: TextKey; pill: string; rank: number }> = {
  failed: { label: 'statusFailed', pill: 'is-bad', rank: 0 },
  // A result whose safety factor could not be tuned to the target: forecast too short, or target out of reach.
  untuned: { label: 'statusUntuned', pill: 'is-warn', rank: 1 },
  // No stock on hand is given: the product cannot be optimized until it has one.
  incomplete: { label: 'statusNoStock', pill: 'is-bad', rank: 1.5 },
  notRun: { label: 'noResultYet', pill: '', rank: 2 },
  running: { label: 'running', pill: 'is-gold', rank: 3 },
  optimized: { label: 'statusOptimized', pill: 'is-good', rank: 4 },
};

export interface OverviewProduct {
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
}

/**
 * Where a product stands against its target, as one number to sort by: products
 * that could not be optimized first, then the untuned ones, then the others by
 * how far the achieved figure lies below (or above) the target.
 */
function targetRank({ status, row }: OverviewProduct): number {
  if (!row) return STATUS[status].rank - 20;
  const gap = (row.measure === 'fill' ? row.beta : row.alpha) - row.target;
  return status === 'untuned' ? gap - 5 : gap;
}

/** The column the table is ordered by. */
export interface OverviewSort { key: SortKey; ascending: boolean }

/**
 * The products as the table lists them: only the ones below target when that
 * filter is on, in the chosen order. The product page steps through this list.
 */
export function shownProducts(all: OverviewProduct[], sort: OverviewSort | null, belowTargetOnly: boolean): OverviewProduct[] {
  const products = belowTargetOnly ? all.filter((product) => product.row && !product.row.reached) : all;
  if (!sort) return products;
  const value = (product: OverviewProduct): string | number | undefined => {
    if (sort.key === 'sku') return product.sku.toLowerCase();
    if (sort.key === 'target') return targetRank(product);
    return product.row?.[sort.key];
  };
  return [...products].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    // Products without a result stay at the bottom either way.
    if (left === undefined || right === undefined) return left === right ? 0 : left === undefined ? 1 : -1;
    const order = left > right ? 1 : left < right ? -1 : 0;
    return sort.ascending ? order : -order;
  });
}

/** A spread that does not rest on the product's own past forecasts is pointed out. */
const BASIS_NOTE: Partial<Record<SpreadBasis, TextKey>> = { group: 'basisGroup', in_sample: 'basisInSample' };

/**
 * The four figures above the product table. A service figure names the target
 * it is held against; colour is used only for the count of products that do
 * not reach their target, and that tile filters the table to them.
 */
export function KpiBar({ rows, filtered, onFilter, t }: {
  rows: SummaryRow[];
  /** The table shows only the products below target. */
  filtered: boolean;
  onFilter: () => void;
  t: Translator;
}) {
  const totals = summaryTotals(rows);
  if (!totals.count) return null;
  const targetNote = (target: number | 'mixed' | null) => (
    target === null ? undefined : target === 'mixed' ? t('kpiTargetsDiffer') : t('kpiTarget', `${t.format.number(target * 100, 0, 2)}%`)
  );
  const tiles: Array<{ label: TextKey; value: string; note?: string }> = [
    { label: 'avgServiceLevel', value: `${t.format.fixed(totals.avgAlpha * 100, 1)}%`, note: targetNote(totals.targets.cycle) },
    { label: 'avgFillRate', value: `${t.format.fixed(totals.avgBeta * 100, 1)}%`, note: targetNote(totals.targets.fill) },
    { label: 'avgStockoutDays', value: t.format.fixed(totals.avgStockouts, 1) },
  ];
  const below = (
    <>
      <span>{upper(t('skusBelowTarget'))}</span>
      <strong>
        <i className={`inv-dot is-${totals.worst}`} aria-hidden="true" />
        {t.format.number(totals.belowTarget, 0, 0)} / {t.format.number(totals.count, 0, 0)}
        {totals.belowTarget > 0 && <ListFilter className="inv-kpi-filter" size={14} aria-hidden="true" />}
      </strong>
    </>
  );
  return (
    <div className="inv-kpi-bar" title={t('avgOfRuns', t.format.number(MONTE_CARLO_RUNS, 0, 0))}>
      {tiles.map((tile) => (
        <div className="inv-kpi" key={tile.label}>
          <span>{upper(t(tile.label))}</span>
          <strong>
            {tile.value}
            {tile.note && <small>{tile.note}</small>}
          </strong>
        </div>
      ))}
      {totals.belowTarget > 0 ? (
        <button type="button" className="inv-kpi is-filter" aria-pressed={filtered} title={t(filtered ? 'showAllProducts' : 'filterBelowTarget')} onClick={onFilter}>{below}</button>
      ) : (
        <div className="inv-kpi">{below}</div>
      )}
    </div>
  );
}

interface OverviewProps {
  /** Every product of the input. */
  all: OverviewProduct[];
  /** The ones the table lists, in its order (see shownProducts). */
  products: OverviewProduct[];
  sort: OverviewSort | null;
  onSort: (key: SortKey) => void;
  /** The ticked products: the ones the next run optimizes. */
  selected: string[];
  onToggle: (sku: string) => void;
  /** Tick or untick the products the table shows. */
  onToggleAll: (shown: string[]) => void;
  /** Only the products that do not reach their target are shown. */
  filtered: boolean;
  onClearFilter: () => void;
  onOpen: (sku: string) => void;
  /** Open the parameter table, where a missing stock figure is entered. */
  onFixStock: () => void;
  t: Translator;
}

/** Every product of the file with its latest result. A tick includes it in the next run; a row opens the product. */
export function Overview({ all: allProducts, products, sort, onSort, selected, onToggle, onToggleAll, filtered, onClearFilter, onOpen, onFixStock, t }: OverviewProps) {
  const selectAll = useRef<HTMLInputElement>(null);
  const ticked = useMemo(() => new Set(selected), [selected]);
  const tickedShown = products.filter((product) => ticked.has(product.sku)).length;
  const allTicked = products.length > 0 && tickedShown === products.length;
  const someTicked = tickedShown > 0 && !allTicked;
  const resultCount = allProducts.filter((product) => product.row).length;

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = someTicked;
  }, [someTicked]);

  /** The target as the table states it: "β ≥ 97.5%". */
  const targetText = (row: SummaryRow) => `${row.measure === 'fill' ? 'β' : 'α'} ≥ ${t.format.number(row.target * 100, 0, 2)}%`;

  /** In words, for the tooltip and for screen readers. */
  const standing = (row: SummaryRow, status: ProductStatus) => `${t(row.reached ? 'targetReached' : 'targetMissed')}${status === 'untuned' ? ` · ${t('statusUntuned')}` : ''}`;

  const header = (key: SortKey, label: ReactNode, numeric = true, hint?: string, wrap = false) => (
    <th className={`${numeric ? 'is-number' : ''} ${wrap ? 'is-wrap' : ''}`} aria-sort={sort?.key === key ? (sort.ascending ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        title={hint}
        onClick={() => onSort(key)}
      >
        <span>{typeof label === 'string' ? upper(label) : label}</span>
        {sort?.key === key ? (sort.ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="inv-sort-idle" />}
      </button>
    </th>
  );

  return (
    <div className="inv-overview ops-card">
      <div className="inv-overview-head">
        <h2>{t('skuPerformanceSummary')}</h2>
        {resultCount > 0 && <span className="ops-pill is-good">{t('optimizedSteadyState')}</span>}
        {filtered && (
          <button type="button" className="ops-pill inv-pill-button inv-filter-chip" title={t('showAllProducts')} onClick={onClearFilter}>
            <ListFilter size={11} aria-hidden="true" /> {t('targetMissed')}: {t.format.number(products.length, 0, 0)} <X size={11} aria-hidden="true" />
          </button>
        )}
        <span className="inv-overview-count">
          {t('selectedCount', t.format.number(selected.length, 0, 0), t.format.number(allProducts.length, 0, 0))}
          {resultCount > 0 && ` · ${t.format.number(resultCount, 0, 0)} ${t('skusOptimized')}`}
        </span>
      </div>
      <div className="inv-table-scroll ops-scroller">
        <table className="inv-table">
          <thead>
            <tr>
              <th className="inv-cell-check">
                <input ref={selectAll} className="inv-check" type="checkbox" checked={allTicked} onChange={() => onToggleAll(products.map((product) => product.sku))} aria-label={t('selectAll')} title={t('selectAll')} />
              </th>
              {header('sku', t('skuId'), false)}
              {header('target', t('targetCol'), false, t('targetColHint'))}
              {header('alpha', t('alphaCol'))}
              {header('beta', t('betaCol'))}
              {/* The symbols keep their case: upper-cased, s and S would read the same. */}
              {header('reorderPoint', <>{t('reorderPointCol')} <span className="inv-greek">(s)</span></>, true, t('policyAverageHint'), true)}
              {header('orderUpTo', <>{t('orderUpToCol')} <span className="inv-greek">(S)</span></>, true, t('policyAverageHint'), true)}
              {header('safetyFactor', t('safetyFactorCol'), true, undefined, true)}
              {header('avgInventory', t('avgInvCol'))}
              {header('stockouts', t('stockoutsCol'))}
              <th aria-label={t('actionCol')} />
            </tr>
          </thead>
          <tbody>
            {products.map(({ sku, forecastDays, status, row, outdated, failure, edited, spreadBasis }) => (
              <tr key={sku} onClick={() => onOpen(sku)} className={`${ticked.has(sku) ? '' : 'is-unticked'} ${outdated ? 'is-outdated' : ''}`}>
                {/* The whole cell toggles the tick, so a near miss does not open the product. */}
                <td className="inv-cell-check" onClick={(event) => { event.stopPropagation(); onToggle(sku); }}>
                  <input className="inv-check" type="checkbox" checked={ticked.has(sku)} onChange={() => undefined} aria-label={t('selectProduct', sku)} />
                </td>
                <td>
                  <div className="inv-cell-sku">
                    <button type="button" title={`${sku} · ${t.format.number(forecastDays, 0, 0)} ${t('days')}`} onClick={(event) => { event.stopPropagation(); onOpen(sku); }}>{sku}</button>
                    {outdated && <span className="inv-outdated" title={t('outdatedRow')} aria-label={t('outdatedRow')}><History size={12} /></span>}
                    {edited && <span className="inv-edited" title={t('valuesEdited')} aria-label={t('valuesEdited')}><PencilLine size={12} /></span>}
                    {spreadBasis && BASIS_NOTE[spreadBasis] && (
                      <span className={`inv-basis is-${spreadBasis}`} title={t(BASIS_NOTE[spreadBasis]!)} aria-label={t(BASIS_NOTE[spreadBasis]!)}><CircleAlert size={12} /></span>
                    )}
                  </div>
                </td>
                <td>
                  {status === 'incomplete' ? (
                    <button type="button" className={`ops-pill inv-pill-button ${STATUS[status].pill}`} title={t('enterStock')} onClick={(event) => { event.stopPropagation(); onFixStock(); }}>{t(STATUS[status].label)}</button>
                  ) : !row || (status === 'untuned' && targetLevel(row) === 'warn') ? (
                    // Only a product that stands apart says so: not run, running, failed, or untuned without being below its target.
                    <span className={`ops-pill ${STATUS[status].pill}`} title={row ? targetText(row) : failure}>{t(STATUS[status].label)}</span>
                  ) : (
                    <span className={`inv-target is-${targetLevel(row)}`} title={standing(row, status)}>
                      {row.reached ? <CircleCheck size={14} aria-hidden="true" /> : <TriangleAlert size={14} aria-hidden="true" />}
                      <span className="inv-greek">{targetText(row)}</span>
                      <span className="inv-sr-only">{standing(row, status)}</span>
                    </span>
                  )}
                </td>
                {row ? (
                  <>
                    {/* The figure the target was set for is marked: green when the policy reaches it, red when it stays below. */}
                    {(['cycle', 'fill'] as const).map((measure) => {
                      const value = `${t.format.fixed((measure === 'cycle' ? row.alpha : row.beta) * 100, 1)}%`;
                      return (
                        <td className="is-number" key={measure}>
                          {row.measure === measure ? <span className={`ops-pill is-${targetLevel(row)}`}>{value}</span> : value}
                        </td>
                      );
                    })}
                    <td className="is-number">{row.orderUpTo ? t.format.number(row.reorderPoint, 0, 0) : '—'}</td>
                    <td className="is-number">{row.orderUpTo ? t.format.number(row.orderUpTo, 0, 0) : '—'}</td>
                    <td className="is-number">{row.safetyFactor ? `${t.format.fixed(row.safetyFactor, 2)}×` : '—'}</td>
                    <td className="is-number">{t.format.number(row.avgInventory, 0, 0)}</td>
                    <td className="is-number">
                      {/* No colour: stock-out days have no target of their own; the target column says whether the product is in order. */}
                      <span className="inv-status">{stockoutsAreRare(row.stockouts) ? t('rare') : `${t.format.fixed(row.stockouts, 1)} ${t('days')}`}</span>
                    </td>
                  </>
                ) : (
                  <td className="inv-cell-empty" colSpan={7}>{failure ?? '—'}</td>
                )}
                <td className="inv-cell-open"><ChevronRight size={15} aria-hidden="true" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
