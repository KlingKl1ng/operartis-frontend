import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useStoredFlag } from '../../../app-shared/hooks';
import { useWidth } from '../../../app-shared/look/useWidth';
import { Choice } from '../../../app-shared/look/ui';
import type { Picked } from '../data/useRouting';
import { onRoute, routeColor } from '../domain/colors';
import { daySpan, type Plan, type PlanRoute, type PlanStop } from '../domain/plan';
import type { Scenario } from '../domain/types';
import type { Translator } from '../i18n';
import { showInside } from './showInside';

const ZOOMS = ['1', '2', '4'] as const;
type Zoom = typeof ZOOMS[number];
interface Tip { left: number; top: number; above: boolean; title: string; lines: string[] }

/** Hours between two marks on the axis, so that their labels never touch. */
export const hourStep = (hourWidth: number) => [1, 2, 3, 4, 6, 12, 24].find((step) => step * hourWidth >= 52) ?? 24;

/** Every vehicle on one time axis: when it drives, waits, serves and reloads. */
export function Day({ t, scenario, plan, picked, dark, onRoute: pickRoute, onCustomer }: {
  t: Translator; scenario: Scenario; plan: Plan; picked: Picked; dark: boolean; onRoute: (route: string | null) => void; onCustomer: (customer: string) => void;
}) {
  const [hidden, setHidden] = useStoredFlag('operartis_vrp_day_hidden');
  const [zoom, setZoom] = useState<Zoom>('1');
  const [box, width] = useWidth<HTMLDivElement>(1200);
  const [tip, setTip] = useState<Tip | null>(null);
  const span = useMemo(() => daySpan(plan), [plan]);
  const hours = (span.end - span.start) / 3600;
  // The names begin where the text of the page does; on a phone they are narrower.
  const name = (width < 600 ? 122 : 170) + Math.max(width * 0.024, 18);
  const track = Math.floor(Math.max(420, width - name - 30)) * Number(zoom);
  const step = hourStep(track / hours);
  const marks = Array.from({ length: Math.floor(hours / step) + 1 }, (_, index) => span.start + index * step * 3600);
  const names = useMemo(() => new Map(scenario.customers.map((customer) => [customer.id, customer.name])), [scenario]);
  const reloads = useMemo(() => new Map(scenario.depots.map((depot) => [depot.id, depot.reload_duration_seconds])), [scenario]);

  useEffect(() => {
    if (!box.current || (!picked.customer && !picked.route)) return;
    const wanted = picked.customer ? box.current.querySelector(`[data-block="${CSS.escape(picked.customer)}"]`) : box.current.querySelector(`[data-row="${CSS.escape(picked.route!)}"] .day-name`);
    if (wanted) showInside(box.current, wanted);
  }, [picked, zoom, box]);

  // The rows get the same functions every time, so that a pick draws only the rows it touches.
  const acts = useRef({ route: pickRoute, customer: onCustomer });
  acts.current = { route: pickRoute, customer: onCustomer };
  const row = useMemo(() => ({
    route: (id: string | null) => acts.current.route(id),
    customer: (id: string) => acts.current.customer(id),
    tip: (element: Element | null, title = '', lines: string[] = []) => {
      if (!element) { setTip(null); return; }
      const at = element.getBoundingClientRect();
      setTip({ left: Math.min(window.innerWidth - 160, Math.max(160, at.left + Math.min(at.width, 400) / 2)), top: at.top > 170 ? at.top - 8 : at.bottom + 8, above: at.top > 170, title, lines });
    },
  }), []);

  return (
    <section className={`desk-day ${hidden ? 'is-hidden' : ''}`} aria-label={t('day.title')}>
      <header>
        <h3>{t('day.title')}</h3>
        {!hidden && (
          <>
            <ul className="keys" aria-hidden="true">
              <li><i className="key is-drive" />{t('day.key_drive')}</li><li><i className="key is-stay" />{t('day.key_stop')}</li><li><i className="key is-wait" />{t('day.key_wait')}</li><li><i className="key is-reload" />{t('day.key_reload')}</li>
            </ul>
            <Choice<Zoom> label={t('day.width')} value={zoom} options={ZOOMS.map((value) => ({ value, label: `${value}×` }))} onChange={setZoom} />
          </>
        )}
        <button type="button" className="square" aria-expanded={!hidden} aria-label={t(hidden ? 'day.show' : 'day.hide')} title={t(hidden ? 'day.show' : 'day.hide')} onClick={() => setHidden(!hidden)}>{hidden ? <ChevronUp size={20} /> : <ChevronDown size={20} />}</button>
      </header>
      <div className="day-scroll" ref={box} hidden={hidden} onScroll={() => tip && setTip(null)} tabIndex={-1}>
        <div className="day-body" style={{ '--name': `${name}px`, '--track': `${track}px`, '--hour': `${(track / hours) * step}px` } as CSSProperties}>
          <div className="day-axis" aria-hidden="true"><span className="day-name" /><div>{marks.map((mark) => <time key={mark} className={mark === span.start ? 'is-first' : undefined} style={{ left: `${((mark - span.start) / (span.end - span.start)) * 100}%` }}>{t.clock(mark)}</time>)}</div></div>
          {plan.routes.map((route) => (
            <Row key={route.id} t={t} route={route} color={routeColor(route.index, dark)} ink={onRoute(dark)} from={span.start} length={span.end - span.start} track={track} reload={reloads.get(route.depotId) ?? 0} unit={scenario.demand_unit} names={names} depot={scenario.depots.find((depot) => depot.id === route.depotId)?.name ?? route.depotId} back={picked.route !== null && picked.route !== route.id} open={picked.route === route.id} customer={picked.customer && plan.placed.get(picked.customer)?.route.id === route.id ? picked.customer : null} acts={row} />
          ))}
        </div>
      </div>
      {tip && <div className="day-tip" data-above={tip.above || undefined} style={{ left: tip.left, top: tip.top }} role="tooltip"><strong>{tip.title}</strong>{tip.lines.map((line) => <p key={line}>{line}</p>)}</div>}
    </section>
  );
}

interface Acts { route: (id: string | null) => void; customer: (id: string) => void; tip: (element: Element | null, title?: string, lines?: string[]) => void }

const Row = memo(function Row({ t, route, color, ink, from, length, track, reload, unit, names, depot, back, open, customer, acts }: {
  t: Translator; route: PlanRoute; color: string; ink: string; from: number; length: number; track: number; reload: number; unit: string; names: Map<string, string>; depot: string;
  /** Another route is picked. */
  back: boolean; open: boolean; customer: string | null; acts: Acts;
}) {
  const at = (time: number) => ((time - from) / length) * 100;
  const place = (start: number, end: number) => ({ left: `${at(start)}%`, width: `${((end - start) / length) * 100}%` });
  const tipFor = (stop: PlanStop) => [
    t('list.stop_at', { number: t.number(stop.number), time: t.clock(stop.arrival) }),
    ...(stop.waiting >= 30 ? [t('list.waits', { time: t.duration(stop.waiting) })] : []),
    `${t('list.service')} ${t.clock(stop.service)}–${t.clock(stop.departure)}`,
    `${t('list.delivered')} ${t.amount(stop.delivered, unit)}`,
  ].map((line) => line.charAt(0).toUpperCase() + line.slice(1));
  const over = (title: string, lines: string[]) => ({ onMouseEnter: (event: { currentTarget: Element }) => acts.tip(event.currentTarget, title, lines), onMouseLeave: () => acts.tip(null) });
  return (
    <div className={`day-row ${open ? 'is-open' : ''} ${back ? 'is-back' : ''}`} data-row={route.id} style={{ '--c': color, '--i': ink } as CSSProperties}>
      <button type="button" className="day-name" aria-pressed={open} title={`${route.vehicleId} · ${route.typeName} · ${t('list.shift', { span: t.span(route.shift) })}`} onClick={() => acts.route(open ? null : route.id)}>
        <i className="mark" aria-hidden="true" />
        <span><b>{route.plate}</b><small>{t('day.full', { share: t.percent(route.use) })}<i> · {t.count('trip', route.trips.length)}</i></small></span>
      </button>
      <div className="day-track">
        {route.trips.map((trip, index) => {
          const before = route.trips[index - 1];
          return (
            <div key={trip.id} className="day-trip">
              {before && reload > 0 && <i className="is-reload" style={place(before.end, Math.min(trip.start, before.end + reload))} {...over(depot, [t('day.reload', { time: t.duration(reload) }), `${t.clock(before.end)}–${t.clock(Math.min(trip.start, before.end + reload))}`])} />}
              <i className="is-drive" style={place(trip.start, trip.end)} />
              <i className="is-depot" style={{ left: `${at(trip.start)}%` }} {...over(depot, [t('day.leaves', { time: t.clock(trip.start) }), t('list.load', { load: t.number(trip.load, 0, 2), capacity: t.amount(trip.capacity, unit) })])} />
              <i className="is-depot" style={{ left: `${at(trip.end)}%` }} {...over(depot, [t('day.back', { time: t.clock(trip.end) }), `${t.count('stop', trip.stops.length)} · ${t.km(trip.distance)}`])} />
              {trip.stops.map((stop) => {
                // The number stands in the filled part, where the vehicle serves the customer.
                const wide = ((stop.departure - stop.service) / length) * track;
                const waits = (stop.waiting / Math.max(1, stop.departure - stop.arrival)) * 100;
                const name = names.get(stop.customerId) ?? stop.customerId;
                return (
                  // The list beside the map says the same for the keyboard and for screen readers.
                  <button key={stop.customerId} type="button" tabIndex={-1} className="is-stop" data-block={stop.customerId} aria-pressed={customer === stop.customerId} aria-label={`${stop.number}. ${name}, ${t.clock(stop.arrival)}`} style={place(stop.arrival, stop.departure)} onClick={() => acts.customer(stop.customerId)} {...over(`${stop.number}. ${name}`, tipFor(stop))}>
                    {stop.waiting > 0 && <i style={{ width: `${waits}%` }} />}
                    <span style={{ left: `${waits}%` }}>{wide >= (stop.number > 9 ? 19 : 12) ? stop.number : ''}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
});
