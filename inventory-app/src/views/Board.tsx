import { memo, useMemo } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { Tick } from '../../../app-shared/look/ui';
import { label } from '../components/Label';
import { Strip } from '../components/Strip';
import type { Optimizer } from '../data/useOptimizer';
import { decisionReason } from '../domain/orderToday';
import { MEASURE_SYMBOL, MONTE_CARLO_RUNS, SERVICE_MEASURES } from '../domain/params';
import { nextSort, SORT_KEYS, type Product, type Sort, type SortKey } from '../domain/products';
import { rowService, summaryTotals, targetLevel } from '../domain/summary';
import type { ForecastPoint, ServiceMeasure, TimelineDay } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** The run as a whole, in large figures. The last one narrows the board to the products behind it. */
export function Totals({ t, products, onlyBelow, onOnlyBelow }: { t: Translator; products: Product[]; onlyBelow: boolean; onOnlyBelow: (on: boolean) => void }) {
  const totals = useMemo(() => summaryTotals(products.flatMap((product) => (product.row ? [product.row] : []))), [products]);
  if (!totals.count) return null;
  const reached: Record<ServiceMeasure, number | null> = { cycle: totals.avgAlpha, period: totals.avgAlphaPeriod, fill: totals.avgBeta };
  return (
    <section aria-label={t('total.title')}>
      <dl className="totals">
        {SERVICE_MEASURES.map((measure) => {
          const target = totals.targets[measure];
          // The average is over all products, also over those with another target: then it may lie below this one.
          const users = products.filter((product) => product.row?.measure === measure).length;
          return (
            <div key={measure} className={target === null ? undefined : 'is-target'}>
              <dt title={t(`measure.${measure}_hint` as TextKey).replace('_', '')}>{t(`total.${measure}` as TextKey)}</dt>
              <dd>{t.percent(reached[measure], 1, 1)}{target !== null && <small>{target === 'mixed' ? t('total.differ') : t('total.target', { share: t.percent(target, 0, 1) })}{users < totals.count && ` (${t('total.some', { count: t.number(users), total: t.number(totals.count) })})`}</small>}</dd>
            </div>
          );
        })}
        <div>
          <dt>{t('total.below')}</dt>
          <dd className={totals.belowTarget ? 'is-wrong' : undefined}>
            {t.number(totals.belowTarget)}
            {totals.belowTarget > 0 && <button type="button" className="plain" aria-pressed={onlyBelow} onClick={() => onOnlyBelow(!onlyBelow)}>{t(onlyBelow ? 'total.show_all' : 'total.show_below')}</button>}
          </dd>
        </div>
      </dl>
      <p className="note totals-note">{t('total.average', { products: t.products(totals.count), count: t.number(MONTE_CARLO_RUNS) })}</p>
    </section>
  );
}

/** "β 97.5%": the service reached or aimed for, with what it counts. */
export const serviceText = (t: Translator, measure: ServiceMeasure, share: number, least = 0) => <>{label(MEASURE_SYMBOL[measure])}&nbsp;{t.percent(share, least, 1)}</>;

const Line = memo(function Line({ t, product, timeline, forecast, ticked, disabled, open, compact, onTick, onOpen, onStock }: {
  t: Translator; product: Product; timeline?: TimelineDay[]; forecast: ForecastPoint[]; ticked: boolean; disabled: boolean; open: boolean; compact: boolean;
  onTick: (sku: string) => void; onOpen: (sku: string) => void; onStock: (sku: string) => void;
}) {
  const { sku, row, status, preset } = product;
  const policy = row?.policy ?? preset?.policy;
  const quantity = row ? row.orderQuantity : preset?.orderQuantity;
  const basis = product.spreadBasis === 'group' || product.spreadBasis === 'in_sample' ? product.spreadBasis : null;
  const marks: Array<{ text: string; hint: string; gold?: boolean }> = [
    ...(product.outdated ? [{ text: t('board.outdated'), hint: t('board.outdated_hint'), gold: true }] : []),
    ...(product.edited ? [{ text: t('board.edited'), hint: t('board.edited_hint') }] : []),
    ...(basis ? [{ text: t('board.basis'), hint: t(`board.basis_${basis}` as TextKey) }] : []),
  ];
  const statusText = t(`status.${status}` as TextKey);
  const order = row?.orderToday;
  const service = row && <span className={targetLevel(row) === 'bad' ? 'is-wrong' : undefined}>{serviceText(t, row.measure, rowService(row), 1)}</span>;
  return (
    <tr className={`item is-ready ${open ? 'is-open' : ''}`} data-status={status} data-sku={sku} aria-current={open || undefined}>
      <td className="pick"><Tick on={ticked} disabled={disabled} onChange={() => onTick(sku)} label={t('board.select', { product: sku })} /></td>
      <th scope="row">
        <button type="button" className="open" onClick={() => onOpen(sku)} aria-label={t('board.open', { product: sku })} title={`${sku} · ${t('page.forecast_days', { days: t.days(product.forecastDays) })}`}><b>{sku}</b></button>
        <small>{marks.length ? marks.map((mark, index) => <span key={mark.text} title={mark.hint} className={mark.gold ? 'is-goldt' : undefined}>{index > 0 && ' · '}{mark.text}</span>) : compact && status !== 'optimized' ? statusText : null}</small>
      </th>
      {!compact && <td className="lines"><Strip timeline={timeline} forecast={forecast} working={status === 'running'} /></td>}
      <td className="num is-total" data-label={t('board.orderToday')} title={row?.decision ? decisionReason(row.decision, t) : undefined}>{row ? (order === undefined ? '—' : order > 0 ? <span className="is-goldt">{t.number(order)}</span> : <small>{compact ? <span aria-label={t('order.none')} title={t('order.none')}>{t.number(0)}</span> : t('order.none')}</small>) : ''}</td>
      <td className="num is-service" data-label={t('board.service')}>
        {row ? <><span className="is-figure">{service}</span>{!compact && <small>{t('board.of_target', { target: t.percent(row.target, 0, 1) })}</small>}</>
          : !compact && preset ? <small>{t('board.target')} {serviceText(t, preset.measure, preset.target)}</small> : ''}
      </td>
      {!compact && <td className="is-policy" data-label={t('board.policy')} title={policy ? t(`policy.${policy}_hint` as TextKey) : undefined}>{policy ? t(`policy.${policy}` as TextKey) : ''}{policy === 'rsq' && <small>q = {quantity ? t.number(quantity) : t('params.auto')}</small>}</td>}
      {!compact && (
        <td className="is-status" data-label={t('board.status')}>
          {status === 'incomplete' ? <button type="button" className="plain is-wrong" onClick={() => onStock(sku)}>{statusText}</button>
            : <span className={status === 'failed' ? 'is-wrong' : status === 'untuned' ? 'is-goldt' : undefined}>{statusText}</span>}
          {product.failure && <small className="is-wrong" title={t.message(product.failure)}>{t.message(product.failure)}</small>}
        </td>
      )}
    </tr>
  );
});

/** Every product with its stock over the run, what to order today, and whether it keeps its target. */
export function Board({ t, f, shown, openSku, onOpen, sort, setSort, compact, query, setQuery, onlyBelow, onOnlyBelow, onStock }: {
  t: Translator; f: Optimizer; shown: Product[]; openSku: string | null; onOpen: (sku: string) => void; sort: Sort | null; setSort: (sort: Sort | null) => void; compact: boolean;
  query: string; setQuery: (query: string) => void; onlyBelow: boolean; onOnlyBelow: (on: boolean) => void;
  /** Opens the input data at a product that has no stock figure. */
  onStock: (sku: string) => void;
}) {
  const skus = shown.map((product) => product.sku);
  const chosen = useMemo(() => new Set(f.ticked), [f.ticked]);
  const ticked = skus.filter((sku) => chosen.has(sku)).length;
  const hasRuns = f.products.some((product) => product.row);
  const waiting = f.products.some((product) => !product.row);
  const arrow = sort && (sort.ascending ? <ArrowUp size={13} /> : <ArrowDown size={13} />);
  const head = (key: SortKey, className = '', title?: string, name = t(`board.${key}` as TextKey)) => (
    <th scope="col" className={className} title={title} aria-sort={sort?.key === key ? (sort.ascending ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSort(nextSort(sort, key))}>{name}{sort?.key === key && arrow}</button>
    </th>
  );
  return (
    <section className={`board ${compact ? 'is-compact' : ''}`} aria-label={t('board.title')}>
      <div className="board-bar">
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('board.find')} aria-label={t('board.find')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('board.clear')}><X size={16} /></button>}</label>
        <label className="sort">
          <span className="sr">{t('board.sort')}</span>
          <select value={sort?.key ?? 'file'} onChange={(event) => setSort(event.target.value === 'file' ? null : { key: event.target.value as SortKey, ascending: true })}>
            <option value="file">{t('board.file_order')}</option>
            {SORT_KEYS.map((key) => <option key={key} value={key}>{t(`board.${key}` as TextKey)}</option>)}
          </select>
          <button type="button" className="square" disabled={!sort} aria-label={t('board.turn')} title={t('board.turn')} onClick={() => sort && setSort({ ...sort, ascending: !sort.ascending })}>{arrow ?? <ArrowUp size={16} />}</button>
        </label>
        {!compact && <p className="note">{t('board.selected', { count: t.number(f.ticked.length), total: t.number(f.skus.length) })}</p>}
        {!compact && (
          <ul className="keys" aria-hidden="true">
            {hasRuns && <li><i className="key is-stock" />{t('board.legend_stock')}</li>}
            {hasRuns && <li><i className="key is-out" />{t('board.legend_out')}</li>}
            {waiting && <li><i className="key is-demand" />{t(hasRuns ? 'board.legend_demand' : 'board.demand')}</li>}
          </ul>
        )}
      </div>
      {onlyBelow && <p className="board-only"><strong>{t('board.only_below')}</strong> <button type="button" className="plain" onClick={() => onOnlyBelow(false)}>{t('total.show_all')}</button></p>}
      <table>
        <caption className="sr">{t('board.title')}</caption>
        <thead>
          <tr>
            <th className="pick" scope="col"><Tick on={ticked > 0 && ticked === skus.length} some={ticked > 0} disabled={f.busy || !skus.length} onChange={() => f.toggleShown(skus)} label={t('board.select_all')} /></th>
            {head('sku', 'is-sku')}
            {!compact && <th scope="col" className="lines">{t(hasRuns ? 'board.stock' : 'board.demand')}</th>}
            {head('orderToday', 'num is-order', t('board.orderToday_hint'))}
            {head('service', 'num is-service', t('board.service_hint'))}
            {!compact && head('policy', 'is-policy')}
            {!compact && head('status', 'is-status')}
          </tr>
        </thead>
        <tbody>
          {shown.map((product) => (
            <Line
              key={product.sku}
              t={t}
              product={product}
              timeline={f.simResults[product.sku]?.timeline}
              forecast={f.forecasts[product.sku]}
              ticked={chosen.has(product.sku)}
              disabled={f.busy}
              open={openSku === product.sku}
              compact={compact}
              onTick={f.toggle}
              onOpen={onOpen}
              onStock={onStock}
            />
          ))}
        </tbody>
      </table>
      {!shown.length && <p className="none">{t('board.no_match')}</p>}
    </section>
  );
}
