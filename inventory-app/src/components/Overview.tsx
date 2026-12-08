import { useEffect, useMemo, useRef } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, CircleAlert, CircleCheck, CircleDashed, CircleX, History, ListFilter, LoaderCircle, PackageX, PencilLine, X, type LucideIcon } from 'lucide-react';
import type { SpreadBasis } from '../domain/forecastRun';
import { MEASURE_SYMBOL, MONTE_CARLO_RUNS } from '../domain/params';
import { rowService, summaryTotals, targetLevel, type SummaryRow } from '../domain/summary';
import type { Policy, ServiceMeasure } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { label as upper } from './Label';
import { decisionReason } from './orderToday';

export type SortKey = 'sku' | 'status' | 'target' | 'policy' | 'orderToday' | 'service';

export type ProductStatus = 'notRun' | 'running' | 'optimized' | 'untuned' | 'failed' | 'incomplete';

/** Each status as a symbol, with its name in the tooltip. */
const STATUS: Record<ProductStatus, { label: TextKey; icon: LucideIcon; tone: string; rank: number }> = {
  failed: { label: 'statusFailed', icon: CircleX, tone: 'is-bad', rank: 0 },
  // A result whose safety factor could not be tuned to the target: forecast too short, or target out of reach.
  untuned: { label: 'statusUntuned', icon: CircleAlert, tone: 'is-warn', rank: 1 },
  // No stock on hand is given: the product cannot be optimized until it has one.
  incomplete: { label: 'statusNoStock', icon: PackageX, tone: 'is-bad', rank: 1.5 },
  notRun: { label: 'noResultYet', icon: CircleDashed, tone: '', rank: 2 },
  running: { label: 'running', icon: LoaderCircle, tone: 'is-gold', rank: 3 },
  optimized: { label: 'statusOptimized', icon: CircleCheck, tone: 'is-good', rank: 4 },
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
  /** What the product is set to run with: shown until it has a result. */
  preset?: { target: number; measure: ServiceMeasure; policy: Policy; orderQuantity: number | null };
}

/**
 * Where a product stands against its target, as one number to sort by: how far
 * the achieved figure lies below (or above) the target. Without a result there
 * is nothing to compare.
 */
function targetGap({ row }: OverviewProduct): number | undefined {
  return row ? rowService(row) - row.target : undefined;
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
    // The problem products first: failed, not tuned, without stock, then not run, running, optimized.
    if (sort.key === 'status') return STATUS[product.status].rank;
    if (sort.key === 'target') return targetGap(product);
    if (sort.key === 'policy') return product.row?.policy ?? product.preset?.policy;
    if (sort.key === 'service') return product.row ? rowService(product.row) : undefined;
    return product.row?.[sort.key] ?? undefined;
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

/** A spread that does not rest on the product's own past forecasts is pointed out. */
const BASIS_NOTE: Partial<Record<SpreadBasis, TextKey>> = { group: 'basisGroup', in_sample: 'basisInSample' };

/**
 * The four figures above the product table: the three service figures, each
 * naming the target it is held against, and the products below target; colour is used only for the count of products that do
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
    { label: 'avgPeriodService', value: totals.avgAlphaPeriod == null ? '—' : `${t.format.fixed(totals.avgAlphaPeriod * 100, 1)}%`, note: targetNote(totals.targets.period) },
    { label: 'avgFillRate', value: `${t.format.fixed(totals.avgBeta * 100, 1)}%`, note: targetNote(totals.targets.fill) },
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

/**
 * Every product of the file with its latest result: what to order today, and whether the policy reaches the
 * target. The policy itself (s, S, safety factor, stock held) is on the product's page. A tick includes a
 * product in the next run; a row opens it.
 */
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
  const targetText = (row: { measure: ServiceMeasure; target: number }) => `${MEASURE_SYMBOL[row.measure]} ≥ ${t.format.number(row.target * 100, 0, 2)}%`;

  /** The policy's name with what it does in the tooltip; for (r, s, q) also its q, or that the order interval sets it. */
  const policyCell = (policy: Policy, quantity: number | null, auto: string) => (
    <td className="inv-cell-policy" title={policy === 'rsq' ? `${t('policyRsqHint')}. q = ${quantity == null ? auto : t.format.number(quantity, 0, 0)}` : t('policyRsSHint')}>
      <span className="inv-policy-cell">{t(policy === 'rsq' ? 'policyRsq' : 'policyRsS')}</span>
    </td>
  );

  /** In words, for the tooltip and for screen readers. */
  const standing = (row: SummaryRow, status: ProductStatus) => `${t(row.reached ? 'targetReached' : 'targetMissed')}${status === 'untuned' ? ` · ${t('statusUntuned')}` : ''}`;

  /** A sortable column title; `align` true puts it right (numbers), 'center' in the middle (symbols). */
  const header = (key: SortKey, label: string, align: boolean | 'center' = true, hint?: string, wrap = false) => (
    <th className={`${align === 'center' ? 'is-center' : align ? 'is-number' : ''} ${wrap ? 'is-wrap' : ''}`} aria-sort={sort?.key === key ? (sort.ascending ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        title={hint}
        onClick={() => onSort(key)}
      >
        <span>{upper(label)}</span>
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
        {/* On a phone the rows of this table are laid out as a list (inv-summary in styles.css): the cells carry classes for that. */}
        <table className="inv-table inv-summary">
          <thead>
            <tr>
              <th className="inv-cell-check">
                <input ref={selectAll} className="inv-check" type="checkbox" checked={allTicked} onChange={() => onToggleAll(products.map((product) => product.sku))} aria-label={t('selectAll')} title={t('selectAll')} />
              </th>
              {header('sku', t('skuId'), false)}
              {header('status', t('status'), 'center')}
              {header('target', t('targetCol'), false, t('targetColHint'))}
              {header('policy', t('policy'), false)}
              {header('orderToday', t('orderTodayCol'), true, t('orderTodayHint'), true)}
              {header('service', t('serviceCol'), true, t('serviceColHint'))}
            </tr>
          </thead>
          <tbody>
            {products.map(({ sku, forecastDays, status, row, outdated, failure, edited, spreadBasis, preset }) => (
              <tr key={sku} onClick={() => onOpen(sku)} className={`${ticked.has(sku) ? '' : 'is-unticked'} ${outdated ? 'is-outdated' : ''}`}>
                {/* The whole cell toggles the tick, so a near miss does not open the product. */}
                <td className="inv-cell-check" onClick={(event) => { event.stopPropagation(); onToggle(sku); }}>
                  <input className="inv-check" type="checkbox" checked={ticked.has(sku)} onChange={() => undefined} aria-label={t('selectProduct', sku)} />
                </td>
                <td className="inv-cell-name">
                  <div className="inv-cell-sku">
                    <button type="button" title={`${sku} · ${t.format.number(forecastDays, 0, 0)} ${t('days')}`} onClick={(event) => { event.stopPropagation(); onOpen(sku); }}>{sku}</button>
                    {outdated && <span className="inv-outdated" title={t('outdatedRow')} aria-label={t('outdatedRow')}><History size={12} /></span>}
                    {edited && <span className="inv-edited" title={t('valuesEdited')} aria-label={t('valuesEdited')}><PencilLine size={12} /></span>}
                    {spreadBasis && BASIS_NOTE[spreadBasis] && (
                      <span className={`inv-basis is-${spreadBasis}`} title={t(BASIS_NOTE[spreadBasis]!)} aria-label={t(BASIS_NOTE[spreadBasis]!)}><CircleAlert size={12} /></span>
                    )}
                  </div>
                </td>
                {/* Where the product stands in its run, as a symbol; a product without stock opens the place to enter it. */}
                <td className="is-center inv-cell-status">
                  {(() => {
                    const { label, icon: Icon, tone } = STATUS[status];
                    const name = t(label);
                    const icon = <Icon size={16} className={status === 'running' ? 'inv-spin' : undefined} aria-hidden="true" />;
                    return status === 'incomplete' ? (
                      <button type="button" className={`inv-status-icon is-button ${tone}`} title={`${name} · ${t('enterStock')}`} aria-label={`${name} · ${t('enterStock')}`} onClick={(event) => { event.stopPropagation(); onFixStock(); }}>{icon}</button>
                    ) : (
                      <span className={`inv-status-icon ${tone}`} role="img" title={failure ? `${name} · ${failure}` : name} aria-label={name}>{icon}</span>
                    );
                  })()}
                </td>
                {row ? (
                  <>
                    {/* The target the result was tuned for; whether it is reached is in the service level column. */}
                    <td className="inv-cell-target"><span className="inv-target">{upper(targetText(row))}</span></td>
                    {/* The policy the result was made with. */}
                    {policyCell(row.policy, row.orderQuantity, '—')}
                    {/* What to do now: exact, unlike the simulated figures after it. */}
                    <td className="is-number inv-cell-order" title={row.decision ? decisionReason(row.decision, t) : undefined}>
                      {row.orderToday === undefined ? '—' : row.orderToday > 0
                        // The label is shown in front of the number where there is no column heading above it (phones).
                        ? <strong className="inv-order-today" data-label={t('orderTodayCol')}>{t.format.number(row.orderToday, 0, 0)}</strong>
                        : <span className="inv-status inv-no-order">{t('noOrder')}</span>}
                    </td>
                    {/*
                      The service reached, in the measure the target counts: green when it reaches the target, red when
                      it stays below. The other measures are on the product's page.
                    */}
                    <td className="is-number inv-cell-service">
                      <span className={`inv-service is-${targetLevel(row)}`} title={standing(row, status)}>
                        <span>{upper(`${MEASURE_SYMBOL[row.measure]} = ${t.format.fixed(rowService(row) * 100, 1)}%`)}</span>
                        <span className="inv-sr-only">{standing(row, status)}</span>
                      </span>
                    </td>
                  </>
                ) : (
                  <>
                    {/* Before a result: the target and policy the product is set to run with. */}
                    <td className="inv-cell-target">{preset && <span className="inv-target">{upper(targetText(preset))}</span>}</td>
                    {preset ? policyCell(preset.policy, preset.orderQuantity, t('orderQuantityAuto')) : <td className="inv-cell-policy" />}
                    {/* No result yet: a dash under each figure, or why the run failed across both. */}
                    {failure ? (
                      <td className="inv-cell-empty" colSpan={2}>{failure}</td>
                    ) : (
                      <>
                        <td className="is-number inv-cell-none">—</td>
                        <td className="is-number inv-cell-none">—</td>
                      </>
                    )}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
