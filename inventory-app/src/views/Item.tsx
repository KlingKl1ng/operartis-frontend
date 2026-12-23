import type { ReactNode } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { label } from '../components/Label';
import type { Optimizer } from '../data/useOptimizer';
import { LEAD_TIME_KIND, leadTimeDays } from '../domain/columns';
import { openOrdersTotal } from '../domain/openOrders';
import { decisionReason } from '../domain/orderToday';
import { FEW_CYCLES, MONTE_CARLO_RUNS } from '../domain/params';
import { targetReached } from '../domain/summary';
import type { OptimizationResult, ServiceMeasure } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { ItemRun, type RunView } from './ItemRun';

export interface Neighbours { previous: string | null; next: string | null; place: string }

/** One product in full: what to order, how its policy does, and one run of it day by day. */
export function Item({ t, f, sku, neighbours, onOpen, onBack, onParameters, settings, view, onView, speed, onSpeed }: {
  t: Translator; f: Optimizer; sku: string;
  /** Null for the only product of an input: there is no board to go back to. */
  neighbours: Neighbours | null;
  onOpen: (sku: string) => void; onBack: () => void; onParameters: () => void;
  /** The sentence, its settings and the run button, which here speak of this product. */
  settings: ReactNode;
  view: RunView; onView: (view: RunView) => void; speed: number; onSpeed: (times: number) => void;
}) {
  const running = f.runningSkus.includes(sku);
  const policy = running ? null : f.optimizationResults[sku] ?? null;
  const run = running ? null : f.simResults[sku] ?? null;
  const failure = running ? undefined : f.failures[sku];
  const has = Boolean(run?.timeline.length);
  return (
    <article className="sheet" aria-label={sku}>
      <header className="sheet-head">
        {neighbours && (
          <nav aria-label={t('board.title')}>
            <button type="button" className="back" onClick={onBack}><ArrowLeft size={18} />{t('item.all')}</button>
            <span>{neighbours.place}</span>
            <button type="button" className="square" disabled={!neighbours.previous} aria-label={t('item.previous')} title={t('item.previous')} onClick={() => neighbours.previous && onOpen(neighbours.previous)}><ChevronLeft size={20} /></button>
            <button type="button" className="square" disabled={!neighbours.next} aria-label={t('item.next')} title={t('item.next')} onClick={() => neighbours.next && onOpen(neighbours.next)}><ChevronRight size={20} /></button>
          </nav>
        )}
        <h2 className="big" id="item-title" tabIndex={-1}>{sku}</h2>
        {policy && <Headline t={t} policy={policy} />}
        {policy && <Reached t={t} policy={policy} />}
      </header>
      {settings}
      {failure && <div className="callout is-wrong" role="alert"><p><strong>{t('item.failed')}</strong></p><p>{t.message(failure)}</p></div>}
      {!policy && !failure && !running && <div className="callout"><p><strong>{t('item.not_run')}</strong></p><p>{t('item.not_run_text')}</p></div>}
      {policy && !has && (
        <div className="callout">
          <p><strong>{t('item.stored')}</strong></p>
          <p>{t('item.stored_text')}</p>
          <div className="acts"><button type="button" className="btn line small" disabled={f.reloading || f.busy} aria-busy={f.reloading} onClick={f.simulate}>{t('item.simulate')}</button></div>
        </div>
      )}
      {has && <ItemRun t={t} result={run!} fixedLot={(run!.policy ?? policy?.policy) === 'rsq'} view={view} onView={onView} speed={speed} onSpeed={onSpeed} reloading={f.reloading} busy={f.busy} onReload={f.simulate} />}
      {policy && <PolicyFacts t={t} policy={policy} />}
      <Given t={t} f={f} sku={sku} onParameters={onParameters} />
    </article>
  );
}

/** Whether the policy was tuned to its target, and what the figures rest on. */
function Headline({ t, policy }: { t: Translator; policy: OptimizationResult }) {
  const stands = policy.status === 'tuned' ? { text: t('item.tuned'), hint: null } : policy.status === 'target_not_reachable' ? { text: t('item.unreachable'), hint: t('item.unreachable_hint') } : { text: t('item.short'), hint: t('item.short_hint') };
  const few = policy.status === 'tuned' && policy.judgedCyclesPerRun != null && policy.judgedCyclesPerRun < FEW_CYCLES;
  // Said only where the demand came from the past of a forecast run.
  const drawn = policy.demandModel === 'error_paths' ? 'paths' : policy.demandModel === 'ratio_paths' ? 'ratios' : null;
  const group = policy.pathGroup ?? null;
  return (
    <>
      <p>
        <strong className={stands.hint ? 'is-goldt' : undefined}>{stands.text}</strong> · {t('item.average', { count: t.number(MONTE_CARLO_RUNS) })}
        {drawn && <>, {t(`item.demand_${drawn}` as TextKey)}{group && group !== 'all' && ` (${t(`item.class_${group}` as TextKey)})`}</>}
      </p>
      {stands.hint && <p>{stands.hint}.</p>}
      {few && <p><strong>{t('item.few_cycles', { count: t.number(policy.judgedCyclesPerRun, 0, 1) })}.</strong> {t('item.few_cycles_hint')}</p>}
      {drawn && <details className="more"><summary>{t(`item.demand_${drawn}` as TextKey).replace(/^./, (letter) => letter.toUpperCase())}</summary><p>{t(`item.demand_${drawn}_hint` as TextKey)}</p>{group && <p>{t(group === 'all' ? 'item.paths_all' : 'item.paths_class')}</p>}</details>}
    </>
  );
}

/** What to order today, and the three service figures; the one the target is set for says so. */
function Reached({ t, policy }: { t: Translator; policy: OptimizationResult }) {
  const reached = policy.status === 'tuned' && targetReached(policy);
  const figures: Record<ServiceMeasure, number | null> = { cycle: policy.achievedAlpha, period: policy.achievedAlphaPeriod, fill: policy.achievedBeta };
  const order = policy.orderToday;
  return (
    <>
      <dl className="totals">
        <div><dt title={t('board.orderToday_hint')}>{t('board.orderToday')}</dt><dd className="is-gold">{order ? (order.orderQty > 0 ? t.number(order.orderQty) : t('order.none')) : '—'}</dd></div>
        {(Object.keys(figures) as ServiceMeasure[]).map((measure) => {
          const aimed = policy.serviceMeasure === measure;
          return (
            <div key={measure} className={aimed ? 'is-target' : undefined}>
              <dt title={t(`measure.${measure}_hint` as TextKey).replace('_', '')}>{t(`total.${measure}` as TextKey)}</dt>
              <dd className={aimed && !reached ? 'is-wrong' : undefined}>{t.percent(figures[measure], 1, 1)}{aimed && <small>{t('total.target', { share: t.percent(policy.targetAlpha, 0, 2) })} · {t(reached ? 'board.reached' : 'board.missed')}</small>}</dd>
            </div>
          );
        })}
      </dl>
      {order && <p>{decisionReason(order, t)}</p>}
    </>
  );
}

function PolicyFacts({ t, policy }: { t: Translator; policy: OptimizationResult }) {
  const facts: Array<[string, string, string?]> = [
    [t('setup.policy'), t(`policy.${policy.policy}` as TextKey), t(`policy.${policy.policy}_hint` as TextKey)],
    [t('item.s'), t.number(policy.avgSt, 1, 1)],
    policy.policy === 'rsq' && policy.orderQuantity != null ? [t('item.q'), t.number(policy.orderQuantity, 0, 2), t('params.orderQuantity_hint')] : [t('item.S'), t.number(policy.avgST, 1, 1)],
    [t('item.k'), `${t.number(policy.optimalSafetyFactor, 2, 2)}×`],
    [t('item.inventory'), policy.mcAvgInventory != null ? t.number(policy.mcAvgInventory) : '—'],
    ...(policy.mcAvgStockoutDays != null ? [[t('run.out'), t('item.stockout_days', { count: t.number(policy.mcAvgStockoutDays, 1, 1) })] as [string, string]] : []),
  ];
  return (
    <section className="block">
      <h3>{t('item.policy')}</h3>
      <dl className="facts">{facts.map(([name, value, hint]) => <div key={name} title={hint}><dt>{label(name)}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  );
}

/** What the product was given: its stock, what is on its way and how long a delivery takes. */
function Given({ t, f, sku, onParameters }: { t: Translator; f: Optimizer; sku: string; onParameters: () => void }) {
  const params = f.paramsFor(sku);
  const facts: Array<[string, ReactNode]> = [
    [t('params.initialStock'), params.initialStock == null ? <span className="is-wrong">{t('status.incomplete')}</span> : t.number(params.initialStock, 0, 2)],
    [t('params.openOrders'), params.openOrders.length ? t.number(openOrdersTotal(params.openOrders), 0, 2) : t('orders.none')],
    [t('params.backorders'), t.number(params.backorders, 0, 2)],
    [t('params.leadTimeDays'), params.leadTimeConfig.type === 'deterministic' ? leadTimeDays(params.leadTimeConfig, t) : `${leadTimeDays(params.leadTimeConfig, t)} · ${t(LEAD_TIME_KIND[params.leadTimeConfig.type])}`],
    [t('params.moqValue'), t.number(params.moqValue, 0, 2)],
  ];
  return (
    <section className="block">
      <div className="setup-line"><h3>{t('params.title')}</h3><button type="button" className="plain" disabled={f.busy} onClick={onParameters}>{t('params.edit')}</button></div>
      <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  );
}
