import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play, RefreshCw, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { Tabs } from '../../../app-shared/look/ui';
import { label } from '../components/Label';
import { StockPlot, type StockLine } from '../components/StockPlot';
import type { SimResult, TimelineDay } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

export type RunView = 'chart' | 'table';
/** How long a day stands while the run is played, per speed. */
const SPEEDS = [{ ms: 1000, times: 0.5 }, { ms: 500, times: 1 }, { ms: 200, times: 2 }, { ms: 100, times: 5 }, { ms: 50, times: 10 }];
const LINES: Array<{ line: StockLine; name: TextKey }> = [
  { line: 'stock', name: 'run.on_hand' }, { line: 'position', name: 'run.position' }, { line: 'S', name: 'run.S' }, { line: 's', name: 'run.s' }, { line: 'demand', name: 'run.demand' }, { line: 'arrived', name: 'run.arrived' },
];

/** "Today" for the day the stock is from, then the days of the forecast from 1 on. */
export const dayNameOf = (t: Translator, timeline: TimelineDay[]) => (index: number) => (timeline[index]?.isDecisionDay ? t('run.today') : t('run.day_number', { number: t.number(index + (timeline[0]?.isDecisionDay ? 0 : 1)) }));

/** One simulated run of the policy, to be played day by day, as a chart or as a table. */
export function ItemRun({ t, result, fixedLot, view, onView, speed, onSpeed, reloading, busy, onReload }: {
  t: Translator; result: SimResult; fixedLot: boolean; view: RunView; onView: (view: RunView) => void; speed: number; onSpeed: (times: number) => void; reloading: boolean; busy: boolean; onReload: () => void;
}) {
  const { timeline, metrics } = result;
  const last = timeline.length - 1;
  const warmup = metrics?.warmup_days ?? 0;
  // A run is shown whole at first; playing it starts at its first day.
  const [day, setDay] = useState(last);
  const [playing, setPlaying] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<StockLine>>(new Set());
  const [shownRun, setShownRun] = useState(timeline);
  if (shownRun !== timeline) { setShownRun(timeline); setDay(last); setPlaying(false); }
  const at = Math.min(day, last);
  const now = timeline[at];

  const pause = SPEEDS.find((entry) => entry.times === speed)?.ms ?? 200;
  useEffect(() => {
    if (!playing) return;
    if (at >= last) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setDay(at + 1), pause);
    return () => window.clearTimeout(timer);
  }, [playing, at, last, pause]);

  const go = (index: number) => { setPlaying(false); setDay(Math.max(0, Math.min(last, index))); };
  const dayName = useMemo(() => dayNameOf(t, timeline), [t, timeline]);
  const toggle = (line: StockLine) => setHidden((current) => { const next = new Set(current); if (!next.delete(line)) next.add(line); return next; });
  const share = (value: number | null | undefined) => t.percent(value, 1, 1);

  return (
    <section className="block item-run" aria-label={t('run.title')}>
      <div className="setup-line">
        <h3>{t('run.title')}</h3>
        <Tabs<RunView> label={t('run.view')} prefix="run" value={view} options={[{ value: 'chart', label: t('run.chart') }, { value: 'table', label: t('run.table') }]} onChange={onView} />
      </div>
      <p className="note">{t('run.text')}</p>
      <div className="replay-bar">
        <button type="button" className="btn dark round" onClick={() => { if (!playing && at >= last) setDay(0); setPlaying(!playing); }}>{playing ? <Pause size={18} /> : <Play size={18} />}{t(playing ? 'run.pause' : 'run.play')}</button>
        <button type="button" className="square" aria-label={t('run.start')} title={t('run.start')} disabled={at === 0} onClick={() => go(0)}><RotateCcw size={18} /></button>
        <button type="button" className="square" aria-label={t('run.back')} title={t('run.back')} disabled={at === 0} onClick={() => go(at - 1)}><SkipBack size={18} /></button>
        <input type="range" min={0} max={last} step={1} value={at} aria-label={t('run.day')} aria-valuetext={`${dayName(at)}, ${t.date(now.date)}`} onChange={(event) => go(Number(event.target.value))} style={{ '--at': `${last ? (at / last) * 100 : 0}%` } as CSSProperties} />
        <button type="button" className="square" aria-label={t('run.step')} title={t('run.step')} disabled={at === last} onClick={() => go(at + 1)}><SkipForward size={18} /></button>
        <label className="speed"><span>{t('run.speed')}</span><select value={speed} onChange={(event) => onSpeed(Number(event.target.value))}>{SPEEDS.map((entry) => <option key={entry.times} value={entry.times}>{t.number(entry.times, 0, 1)}×</option>)}</select></label>
      </div>
      <DayFigures t={t} day={now} name={dayName(at)} total={t.number(last + (timeline[0]?.isDecisionDay ? 0 : 1))} />
      <div role="tabpanel" id={`run-panel-${view}`} aria-labelledby={`run-tab-${view}`}>
        {view === 'chart' ? (
          <>
            <div className="legend" role="group" aria-label={t('run.show')}>
              {LINES.filter((entry) => entry.line !== 'S' || !fixedLot).map((entry) => <button key={entry.line} type="button" aria-pressed={!hidden.has(entry.line)} onClick={() => toggle(entry.line)}><i className={`key is-${entry.line}`} aria-hidden="true" />{t(entry.name)}</button>)}
              <span><i className="key is-out" aria-hidden="true" />{t('run.out')}</span>
            </div>
            <StockPlot t={t} timeline={timeline} day={at} dayName={dayName} warmup={warmup} fixedLot={fixedLot} hidden={hidden} label={t('run.title')} onDay={go} />
          </>
        ) : <DayTable t={t} timeline={timeline} day={at} warmup={warmup} fixedLot={fixedLot} dayName={dayName} onDay={go} />}
      </div>
      <div className="run-sum">
        <button type="button" className="btn line small" disabled={reloading || busy} aria-busy={reloading} onClick={onReload}><RefreshCw size={17} aria-hidden="true" />{t('run.again')}</button>
        {metrics && (
          <dl aria-label={t('run.figures')}>
            <dt>{t('run.figures')}</dt>
            <div title={t('measure.cycle_hint').replace('_', '')}><dt>{label('α_c')}</dt><dd>{share(metrics.alpha_cycle)}</dd></div>
            <div title={t('measure.period_hint').replace('_', '')}><dt>{label('α_p')}</dt><dd>{share(metrics.alpha_steady)}</dd></div>
            <div title={t('measure.fill_hint')}><dt>β</dt><dd>{share(metrics.beta_steady)}</dd></div>
            <div><dt>{t('run.inventory')}</dt><dd>{t.number(metrics.avgInventory)}</dd></div>
          </dl>
        )}
        {warmup > 0 && <p className="note">{t('run.warmup_out', { count: t.number(warmup) })}</p>}
      </div>
    </section>
  );
}

/** The day the run stands at. */
function DayFigures({ t, day, name, total }: { t: Translator; day: TimelineDay; name: string; total: string }) {
  const some = (value: number) => (value > 0 ? t.number(value) : '—');
  const orders = day.pipelineOrders.length;
  return (
    <div className="day">
      <p><strong>{day.isDecisionDay ? name : t('run.day_of', { day: name, total })}</strong> {t.date(day.date)}{day.isDecisionDay ? <span title={t('run.decision_hint')}>{t('run.decision')}</span> : day.isReviewDay && <span>{t('run.review')}</span>}</p>
      <dl>
        <div className={day.invAfterDemand <= 0 ? 'is-wrong' : undefined}><dt>{t('run.on_hand')}</dt><dd>{t.number(day.invAfterDemand)}{day.stockoutEvent && <small>{t('run.out')}</small>}</dd></div>
        {/* Demand leaves the stock, so it carries a minus sign. */}
        <div><dt>{t('run.demand')}</dt><dd>{Math.round(day.actualDemand) > 0 ? `−${t.number(day.actualDemand)}` : t.number(0)}</dd></div>
        <div className={day.arrivedQty > 0 ? 'is-goldt' : undefined}><dt>{t('run.arrived')}</dt><dd>{day.arrivedQty > 0 ? `+${t.number(day.arrivedQty)}` : '—'}</dd></div>
        <div><dt>{t('run.transit')}</dt><dd>{some(day.inTransit)}{orders > 0 && <small>{orders === 1 ? t('run.orders_one') : t('run.orders_many', { count: t.number(orders) })}</small>}</dd></div>
        <div title={t('run.position_hint')} className={day.inventoryPosition < day.s_t ? 'is-goldt' : undefined}><dt>{t('run.position')}</dt><dd>{t.number(day.inventoryPosition)}</dd></div>
        <div className={day.backlog > 0 ? 'is-wrong' : undefined}><dt>{t('run.backlog')}</dt><dd>{some(day.backlog)}</dd></div>
      </dl>
    </div>
  );
}

const DayRow = memo(function DayRow({ t, day, name, index, state, warm, fixedLot, onDay }: { t: Translator; day: TimelineDay; name: string; index: number; state: 'now' | 'ahead' | 'past'; warm: boolean; fixedLot: boolean; onDay: (index: number) => void }) {
  const some = (value: number) => (value > 0 ? t.number(value) : '—');
  const ordered = day.orderPlaced ? day.orderPlaced.qty ?? day.orderPlaced.quantity : null;
  return (
    <tr data-day={index} className={state === 'now' ? 'is-now' : state === 'ahead' ? 'is-ahead' : undefined} aria-current={state === 'now' || undefined} onClick={() => onDay(index)}>
      <th scope="row" title={day.isDecisionDay ? t('run.decision_hint') : warm ? t('run.warmup_note') : undefined}>{name} <small>{t.date(day.date)}{warm && ` · ${t('run.warmup')}`}</small></th>
      <td className="num">{t.number(day.s_t)}</td>
      {!fixedLot && <td className="num">{t.number(day.S_t)}</td>}
      <td className="num">{t.number(day.actualDemand)}</td>
      <td className={`num ${ordered != null ? 'is-goldt' : ''}`}>{ordered != null ? t.number(ordered) : '—'}</td>
      <td className={`num ${day.arrivedQty > 0 ? 'is-goldt' : ''}`}>{some(day.arrivedQty)}</td>
      <td className="num">{t.number(day.inventoryPosition)}</td>
      <td className="num">{t.number(day.invAfterDemand)}</td>
      <td className="num">{some(day.inTransit)}</td>
      <td className={`num ${day.backlog > 0 ? 'is-wrong' : ''}`}>{some(day.backlog)}</td>
      <td className={day.stockoutEvent ? 'is-wrong' : undefined}>{day.stockoutEvent ? t('run.yes') : '—'}</td>
      <td>{day.isReviewDay ? t('run.yes') : '—'}</td>
    </tr>
  );
});

/** Every day of the run as a row; the day the run stands at stays in view. */
function DayTable({ t, timeline, day, warmup, fixedLot, dayName, onDay }: { t: Translator; timeline: TimelineDay[]; day: number; warmup: number; fixedLot: boolean; dayName: (index: number) => string; onDay: (index: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef(onDay);
  pick.current = onDay;
  const choose = useRef((index: number) => pick.current(index)).current;
  useEffect(() => {
    const element = box.current;
    const row = element?.querySelector<HTMLElement>(`tr[data-day="${day}"]`);
    if (!element || !row) return;
    const head = element.querySelector('thead')!.offsetHeight;
    if (row.offsetTop - head < element.scrollTop || row.offsetTop + row.offsetHeight > element.scrollTop + element.clientHeight) element.scrollTop = row.offsetTop - element.clientHeight / 2;
  }, [day]);
  const heads: TextKey[] = ['run.s', ...(fixedLot ? [] : ['run.S' as const]), 'run.demand', 'run.ordered', 'run.arrived', 'run.position', 'run.on_hand', 'run.transit', 'run.backlog'];
  return (
    <div className="scroll day-table" ref={box} tabIndex={0} role="region" aria-label={t('run.table')}>
      <table className="figures">
        <thead><tr><th scope="col">{t('run.day')}</th>{heads.map((key) => <th key={key} scope="col" className="num">{t(key)}</th>)}<th scope="col">{t('run.out')}</th><th scope="col">{t('run.review')}</th></tr></thead>
        <tbody>{timeline.map((entry, index) => <DayRow key={index} t={t} day={entry} name={dayName(index)} index={index} state={index === day ? 'now' : index > day ? 'ahead' : 'past'} warm={index < warmup} fixedLot={fixedLot} onDay={choose} />)}</tbody>
      </table>
    </div>
  );
}
