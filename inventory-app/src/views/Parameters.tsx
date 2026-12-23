import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Search, Undo2, Upload, X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import { Info } from '../components/Info';
import { LeadTimeWindow } from '../components/LeadTime';
import { NumberField } from '../components/NumberField';
import { OpenOrdersWindow } from '../components/OpenOrders';
import type { Optimizer } from '../data/useOptimizer';
import { columnsFor, LEAD_TIME_KIND, leadTimeDays, type Column, type ParameterChange } from '../domain/columns';
import { decisionDate } from '../domain/forecastSpan';
import { openOrdersTotal } from '../domain/openOrders';
import { ownParams } from '../domain/parameterSheet';
import { ERROR_PERSISTENCE, MEASURE_SYMBOL, ORDER_INTERVALS, POLICIES, SERVICE_MEASURES } from '../domain/params';
import type { Params, Policy, ServiceMeasure } from '../domain/types';
import type { HelpTopic } from '../i18n/help';
import type { TextKey, Translator } from '../i18n';
import { PERSISTENCE_WORDS } from './Setup';

const DEFAULT = '';
type Change = (sku: string | null, change: ParameterChange) => void;
type OpenCell = { what: 'leadTime' | 'openOrders'; sku: string | null };

/** What the forecast does not know: stock, orders on their way, lead times and the settings of each product. Nothing is kept until it is saved. */
export function Parameters({ t, f, from, onOpenProduct, onHelp, children }: {
  t: Translator; f: Optimizer;
  /** The product the table was opened from: its row is marked and in view. */
  from: string | null;
  onOpenProduct: (sku: string) => void; onHelp: (topic: HelpTopic) => void;
  /** Notices that belong to the table. */
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<OpenCell | null>(null);
  useWindow(ref, () => { void f.leaveParameters(); });
  useEffect(() => { if (from) ref.current?.querySelector(`tr[data-sku="${CSS.escape(from)}"]`)?.scrollIntoView({ block: 'center' }); }, [from]);

  const { skus, defaults, ownState } = f;
  const own = useMemo(() => new Map(skus.map((sku) => [sku, ownParams(sku, ownState)])), [skus, ownState]);
  const columns = useMemo(() => columnsFor([defaults.policy, ...[...own.values()].flatMap((params) => (params.policy ? [params.policy] : []))]), [defaults.policy, own]);
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? skus.filter((sku) => sku.toLowerCase().includes(wanted)) : skus;
  const ownStock = [...own.values()].filter((params) => params.initialStock != null).length;
  const change = useRef<Change>(f.changeParameter);
  change.current = f.changeParameter;
  const discard = useRef(f.discardProductChanges);
  discard.current = f.discardProductChanges;
  const product = useRef(onOpenProduct);
  product.current = onOpenProduct;
  // The rows get the same functions every time, so that a change draws only the rows it touches.
  const acts = useRef({ change: ((sku, next) => change.current(sku, next)) as Change, open: setOpen, discard: (sku: string) => discard.current(sku), product: (sku: string) => product.current(sku) }).current;

  const openConfig = open && (open.sku === null ? defaults : f.paramsFor(open.sku));
  const earliest = useMemo(() => skus.map((sku) => decisionDate(f.forecasts[sku] ?? [])).filter((date): date is string => date !== null).sort()[0] ?? null, [skus, f.forecasts]);
  return createPortal(
    <div className="layer is-full">
      <section ref={ref} className="data is-parameters" role="dialog" aria-modal="true" aria-label={t('params.title')}>
        <header className="data-head">
          <h2 className="big">{t('params.title')}</h2>
          <p className="note">{t('params.own_stock', { count: t.number(ownStock), total: t.number(skus.length) })}{f.missingStock > 0 && <> · <span className="is-wrong">{t('params.without_stock', { count: t.number(f.missingStock) })}</span></>}</p>
          <button type="button" className="square" aria-label={t('page.close')} title={t('page.close')} onClick={() => { void f.leaveParameters(); }}><X size={22} /></button>
        </header>
        <div className="data-body">
          <div className="parameters-bar">
            <p className="note">{t('params.hint')}</p>
            {children}
            <div className="acts">
              {skus.length > 1 && <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('params.find')} aria-label={t('params.find')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('board.clear')}><X size={16} /></button>}</label>}
              <button type="button" className="btn line small" disabled={f.sheetWorking} aria-busy={f.sheetWorking} onClick={() => { void f.downloadSheet(); }}><Download size={17} aria-hidden="true" />{t('params.download')}</button>
              <button type="button" className="btn line small" disabled={f.sheetWorking} onClick={() => field.current?.click()}><Upload size={17} aria-hidden="true" />{t('params.upload')}</button>
              <input ref={field} type="file" accept=".xlsx,.csv" hidden aria-label={t('params.upload')} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void f.uploadSheet(file); }} />
            </div>
          </div>
          <table className="figures parameters">
            <thead>
              <tr>
                <th scope="col">{t('params.product')}</th>
                <th scope="col"><span title={t('params.policy_hint')}>{t('params.policy')}</span><Info t={t} topic="policy" name={t('params.policy')} onHelp={onHelp} /></th>
                {columns.map((column) => <th key={column.key} scope="col" className={`is-${column.key}`}><span title={column.hint && t(column.hint)}>{t(column.label)}</span>{column.help && <Info t={t} topic={column.help} name={t(column.label)} onHelp={onHelp} />}</th>)}
                <td />
              </tr>
            </thead>
            <tbody>
              <Row t={t} sku={null} own={defaults} params={defaults} defaults={defaults} columns={columns} report={f.validation?.persistence ?? null} edited={false} marked={false} acts={acts} />
              {shown.map((sku) => <Row key={sku} t={t} sku={sku} own={own.get(sku)!} params={f.paramsFor(sku)} defaults={defaults} columns={columns} report={f.validation?.persistence ?? null} edited={f.changedSinceLoad(sku)} marked={sku === from} acts={acts} />)}
            </tbody>
          </table>
          {!shown.length && <p className="none parameters-none">{t('board.no_match')}</p>}
        </div>
        <footer className="data-foot">
          <p className={f.parametersChanged ? 'is-goldt' : undefined}>{t(f.parametersChanged ? 'params.changed' : 'params.unchanged')}</p>
          <button type="button" className="btn line" disabled={f.sheetWorking} onClick={f.cancelParameters}>{t('page.cancel')}</button>
          <button type="button" className="btn dark" disabled={f.sheetWorking || !f.parametersChanged} onClick={f.saveParameters}>{t('params.save')}</button>
        </footer>
      </section>
      {open?.what === 'leadTime' && openConfig && (
        <LeadTimeWindow
          t={t}
          product={open.sku}
          config={openConfig.leadTimeConfig}
          own={open.sku !== null && own.get(open.sku)?.leadTimeConfig !== undefined}
          onChange={(config) => f.setParameter(open.sku, 'leadTimeConfig', config)}
          onReset={() => { if (open.sku !== null) f.resetProductValue(open.sku, 'leadTime'); }}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.what === 'openOrders' && openConfig && (
        <OpenOrdersWindow
          t={t}
          product={open.sku}
          orders={openConfig.openOrders}
          own={open.sku !== null && own.get(open.sku)?.openOrders !== undefined}
          hasDefault={defaults.openOrders.length > 0}
          decisionDate={open.sku === null ? earliest : decisionDate(f.forecasts[open.sku] ?? [])}
          onChange={(orders) => f.setOpenOrders(open.sku, orders)}
          onReset={() => { if (open.sku !== null) f.setOpenOrders(open.sku, null); }}
          onClose={() => setOpen(null)}
        />
      )}
    </div>, document.body);
}

interface Acts { change: Change; open: (cell: OpenCell) => void; discard: (sku: string) => void; product: (sku: string) => void }

/** A product, or (sku null) the first row with the values for all products. A value taken over from there stands in grey. */
const Row = memo(function Row({ t, sku, own, params, defaults, columns, report, edited, marked, acts }: {
  t: Translator; sku: string | null; own: Partial<Params>; params: Params; defaults: Params; columns: Column[]; report: number | null; edited: boolean; marked: boolean; acts: Acts;
}) {
  const name = sku ?? t('params.all');
  /** A choice from a list; a product with a value of its own can go back to the default as the last choice. */
  const choice = <V extends string | number>(text: string, value: V, isOwn: boolean, options: Array<{ value: V; text: string }>, onPick: (value: V | null) => void) => (
    <select className={isOwn ? undefined : 'is-default'} aria-label={`${name}: ${text}`} value={String(value)} onChange={(event) => onPick(event.target.value === DEFAULT ? null : options.find((option) => String(option.value) === event.target.value)!.value)}>
      {options.map((option) => <option key={option.value} value={String(option.value)}>{option.text}</option>)}
      {sku !== null && isOwn && <option value={DEFAULT}>{t('params.use_default')}</option>}
    </select>
  );
  const policyOf = (key: keyof Params) => sku === null || own[key] !== undefined;
  const withValue = (values: readonly number[], value: number) => [...new Set([...values, value])].sort((a, b) => a - b);

  const cell = (column: Column) => {
    const text = t(column.label);
    if (column.key === 'leadTimeDays') {
      const isOwn = policyOf('leadTimeConfig');
      const kind = t(LEAD_TIME_KIND[params.leadTimeConfig.type]);
      return <button type="button" className={`cell ${isOwn ? '' : 'is-default'}`} title={t('params.leadTime_edit')} aria-label={`${name}: ${text}, ${leadTimeDays(params.leadTimeConfig, t)}, ${kind}`} onClick={() => acts.open({ what: 'leadTime', sku })}>{leadTimeDays(params.leadTimeConfig, t)}{params.leadTimeConfig.type !== 'deterministic' && <small>{kind}</small>}</button>;
    }
    if (column.key === 'openOrders') {
      const isOwn = policyOf('openOrders');
      const orders = params.openOrders;
      const count = orders.length === 1 ? t('run.orders_one') : t('run.orders_many', { count: t.number(orders.length) });
      // An empty list of its own against a default with orders: none, on purpose.
      return <button type="button" className={`cell ${isOwn ? '' : 'is-default'}`} title={t('params.openOrders_edit')} aria-label={`${name}: ${text}, ${orders.length ? `${t.number(openOrdersTotal(orders), 0, 2)}, ${count}` : t('orders.none')}`} onClick={() => acts.open({ what: 'openOrders', sku })}>{orders.length ? <>{t.number(openOrdersTotal(orders), 0, 2)}<small>{count}</small></> : isOwn && sku !== null ? '0' : '—'}</button>;
    }
    if (column.policy && params.policy !== column.policy) return <span className="cell-none" title={t('params.not_for', { policy: t(`policy.${params.policy}` as TextKey) })}>—</span>;
    if (column.key === 'orderInterval') {
      const R = params.reviewPeriod;
      return choice(text, params.orderInterval, policyOf('orderInterval'), withValue(ORDER_INTERVALS, params.orderInterval).map((count) => ({ value: count, text: t.number(count * R) })), (value) => acts.change(sku, { key: 'orderInterval', value }));
    }
    if (column.key === 'errorPersistence') {
      const values = withValue([...ERROR_PERSISTENCE, ...(report !== null ? [report] : [])], params.errorPersistence);
      const said = (value: number) => `${value === report ? t('setup.from_report') : PERSISTENCE_WORDS[value] ? t(PERSISTENCE_WORDS[value]) : t('setup.own_value')}${value > 0 || value === report ? ` (${t.number(value, 0, 2)})` : ''}`;
      return choice(text, params.errorPersistence, policyOf('errorPersistence'), values.map((value) => ({ value, text: said(value) })), (value) => acts.change(sku, { key: 'errorPersistence', value }));
    }
    const key = column.key;
    const isOwn = sku === null || column.shown(own) !== undefined;
    const fallback = sku === null ? undefined : column.shown(defaults);
    const number = (
      <NumberField
        label={`${name}: ${text}`}
        value={isOwn ? column.shown(sku === null ? defaults : own) ?? null : null}
        placeholder={fallback != null ? t.number(fallback, 0, 2) : column.empty ? t(column.empty) : '—'}
        accept={column.accept}
        // A product can go back to the default by emptying a cell. In the first row only the stock and q may be empty.
        clearable={sku !== null || key === 'initialStock' || key === 'orderQuantity'}
        onCommit={(value) => acts.change(sku, { key, value })}
      />
    );
    if (key !== 'serviceLevel') return number;
    return (
      <span className="level-cell">
        {number}
        {choice<ServiceMeasure>(t('setup.measure'), params.serviceMeasure, policyOf('serviceMeasure'), SERVICE_MEASURES.map((measure) => ({ value: measure, text: MEASURE_SYMBOL[measure].replace('_', ' ') })), (value) => acts.change(sku, { key: 'serviceMeasure', value }))}
      </span>
    );
  };
  return (
    <tr data-sku={sku ?? undefined} className={sku === null ? 'is-defaults' : marked ? 'is-marked' : undefined}>
      <th scope="row">{sku === null ? name : <button type="button" className="plain" title={t('board.open', { product: sku })} onClick={() => acts.product(sku)}>{sku}</button>}</th>
      <td>{choice<Policy>(t('params.policy'), params.policy, policyOf('policy'), POLICIES.map((policy) => ({ value: policy, text: t(`policy.${policy}` as TextKey) })), (value) => acts.change(sku, { key: 'policy', value }))}</td>
      {columns.map((column) => <td key={column.key} className={`is-${column.key}`}>{cell(column)}</td>)}
      <td>{edited && sku !== null && <button type="button" className="square" aria-label={`${name}: ${t('params.discard')}`} title={t('params.discard')} onClick={() => acts.discard(sku)}><Undo2 size={17} /></button>}</td>
    </tr>
  );
}, (before, after) => (Object.keys(after) as Array<keyof typeof after>).every((key) => before[key] === after[key] || ((key === 'own' || key === 'params') && JSON.stringify(before[key]) === JSON.stringify(after[key]))));
