import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import type { Routing } from '../data/useRouting';
import { onRoute, routeColor } from '../domain/colors';
import { customerState, searchPlan, type PlanRoute, type PlanStop } from '../domain/plan';
import type { Customer } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import type { OpenTables } from './Run';
import { showInside } from './showInside';

/** The routes with their trips and stops, and the customers that are on none. Before there is a plan: the customers. */
export function RouteList({ t, f, dark, onTables }: { t: Translator; f: Routing; dark: boolean; onTables: OpenTables }) {
  const box = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const scenario = f.scenario!;
  const plan = f.plan!;
  const { picked } = f;
  const hasPlan = plan.routes.length > 0;
  const customers = useMemo(() => new Map(scenario.customers.map((customer) => [customer.id, customer])), [scenario]);
  const depots = useMemo(() => new Map(scenario.depots.map((depot) => [depot.id, depot.name])), [scenario]);
  const found = useMemo(() => searchPlan(scenario, plan, query), [scenario, plan, query]);
  const asked = query.trim() !== '';

  // What was picked elsewhere comes into view here, without moving the page.
  useEffect(() => {
    if (!box.current || (!picked.route && !picked.customer)) return;
    const wanted = picked.customer ? box.current.querySelector(`[data-stop="${CSS.escape(picked.customer)}"]`) : box.current.querySelector(`[data-route="${CSS.escape(picked.route!)}"]`);
    if (wanted) showInside(box.current, wanted);
  }, [picked]);

  const off = scenario.customers.filter((customer) => !plan.placed.has(customer.id) && (!asked || found.others.includes(customer.id)));
  const inState = (state: 'unserved' | 'pending' | 'excluded') => off.filter((customer) => customerState(scenario, plan, customer.id) === state);
  // Without a plan every customer waits for one: they are the list itself, not a group in it.
  const waiting = hasPlan ? [] : inState('pending');
  const groups = (hasPlan ? ['unserved', 'pending', 'excluded'] as const : ['excluded'] as const).map((state) => ({ state, customers: inState(state) }));
  const nothing = asked && !found.routes.length && !off.length;

  const detail = (customer: Customer) => (
    <Detail t={t} f={f} customer={customer} depots={depots} onTables={onTables} />
  );
  const loose = (customer: Customer) => (
    <li key={customer.id} data-stop={customer.id} className={picked.customer === customer.id ? 'is-open' : undefined}>
      <button type="button" className="stop" aria-expanded={picked.customer === customer.id} onClick={() => (picked.customer === customer.id ? f.leaveCustomer() : f.pickCustomer(customer.id))}>
        <i className={`disc is-${customerState(scenario, plan, customer.id)}`} aria-hidden="true" />
        <span><b>{customer.name}</b><small>{customer.id} · {t.amount(customer.demand, scenario.demand_unit)}</small></span>
        <time>{t.span(customer.time_window)}</time>
      </button>
      {picked.customer === customer.id && detail(customer)}
    </li>
  );

  return (
    <div className="desk-list" ref={box} role="region" aria-label={t(hasPlan ? 'list.routes' : 'list.customers')} tabIndex={-1}>
      <div className="list-bar">
        <h3>{t(hasPlan ? 'list.routes' : 'list.customers')} <small>{t.number(hasPlan ? plan.routes.length : f.planned.length)}</small></h3>
        {picked.route && <button type="button" className="plain" onClick={() => f.pickRoute(null)}>{t('list.all')}</button>}
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t(hasPlan ? 'list.find' : 'list.find_customer')} aria-label={t(hasPlan ? 'list.find' : 'list.find_customer')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('list.clear')}><X size={16} /></button>}</label>
      </div>
      {nothing && <p className="none">{t('list.no_match', { query: query.trim() })}</p>}
      {hasPlan && (
        <ul className="routes">
          {found.routes.map(({ route, stops }) => {
            const open = picked.route === route.id;
            return (
              <li key={route.id} data-route={route.id} className={`${open ? 'is-open' : ''} ${picked.route && !open ? 'is-back' : ''}`}>
                <button type="button" className="route" aria-expanded={open || stops.size > 0} title={t('list.open', { route: route.plate })} onClick={() => f.pickRoute(open ? null : route.id)}>
                  <i className="mark" style={{ background: routeColor(route.index, dark) }} aria-hidden="true" />
                  <b>{route.plate}</b><b className="num">{t.money(route.cost, scenario.currency)}</b>
                  <small className="is-wide">{route.typeName} · {depots.get(route.depotId) ?? route.depotId}</small>
                  <small>{t.count('stop', route.stops)} · {t.count('trip', route.trips.length)} · {t.km(route.distance)}</small><small className="num">{t.clock(route.start)}–{t.clock(route.end)}</small>
                  {open && <small className="is-wide">{route.vehicleId} · {t.duration(route.end - route.start)} · {t('list.shift', { span: t.span(route.shift) })}</small>}
                </button>
                {(open || stops.size > 0) && <Trips t={t} route={route} only={open ? null : stops} color={routeColor(route.index, dark)} ink={onRoute(dark)} unit={scenario.demand_unit} customers={customers} picked={picked.customer} onStop={f.pickCustomer} onLeave={f.leaveCustomer} detail={detail} />}
              </li>
            );
          })}
        </ul>
      )}
      {waiting.length > 0 && <ul className="loose">{waiting.map(loose)}</ul>}
      {groups.map((group) => group.customers.length > 0 && (
        <section key={group.state} className="off" data-state={group.state}>
          <h4 className={group.state === 'unserved' ? 'is-wrong' : undefined}>{t(group.state === 'excluded' ? 'list.left_out' : `state.${group.state}` as TextKey)} <small>{t.number(group.customers.length)}</small></h4>
          <ul>{group.customers.map(loose)}</ul>
        </section>
      ))}
    </div>
  );
}

const Trips = memo(function Trips({ t, route, only, color, ink, unit, customers, picked, onStop, onLeave, detail }: {
  t: Translator; route: PlanRoute;
  /** Only these stops: the ones a search found. */
  only: Set<string> | null;
  color: string; ink: string; unit: string; customers: Map<string, Customer>; picked: string | null; onStop: (customer: string) => void; onLeave: () => void; detail: (customer: Customer) => ReactNode;
}) {
  const stopRow = (stop: PlanStop) => {
    const customer = customers.get(stop.customerId);
    const open = picked === stop.customerId;
    return (
      <li key={stop.customerId} data-stop={stop.customerId} className={open ? 'is-open' : undefined}>
        <button type="button" className="stop" aria-expanded={open} onClick={() => (open ? onLeave() : onStop(stop.customerId))}>
          <i className="disc" style={{ background: color, color: ink }}>{stop.number}</i>
          <span><b>{customer?.name ?? stop.customerId}</b><small>{stop.customerId} · {t.amount(stop.delivered, unit)}{stop.waiting >= 30 && ` · ${t('list.waits', { time: t.duration(stop.waiting) })}`}</small></span>
          <time>{t.clock(stop.arrival)}</time>
        </button>
        {open && customer && detail(customer)}
      </li>
    );
  };
  return (
    <ol className="trips">
      {route.trips.map((trip) => {
        const stops = only ? trip.stops.filter((stop) => only.has(stop.customerId)) : trip.stops;
        return stops.length > 0 && (
          <li key={trip.id}>
            <p><b>{t('list.trip', { number: t.number(trip.number) })}</b><small>{t('list.load', { load: t.number(trip.load, 0, 2), capacity: t.amount(trip.capacity, unit) })} · {t.km(trip.distance)}</small><time>{t.clock(trip.start)}–{t.clock(trip.end)}</time></p>
            <ol>{stops.map(stopRow)}</ol>
          </li>
        );
      })}
    </ol>
  );
});

/** Everything about one customer: what is asked for, and what the plan does. */
function Detail({ t, f, customer, depots, onTables }: { t: Translator; f: Routing; customer: Customer; depots: Map<string, string>; onTables: OpenTables }) {
  const scenario = f.scenario!;
  const plan = f.plan!;
  const place = plan.placed.get(customer.id);
  const state = customerState(scenario, plan, customer.id);
  const reason = plan.unserved.get(customer.id);
  const reasonText = reason ? t(`reason.${reason}` as TextKey) : '';
  // The depot chosen in the tables where one was chosen, else what the data say.
  const allowed = f.choice.allowed && customer.id in f.choice.allowed ? f.choice.allowed[customer.id] : customer.compatible_depot_ids;
  const rows: Array<[TextKey, string]> = [
    ['list.window', t.span(customer.time_window)],
    ...(place ? [
      ['list.arrival', t.clock(place.stop.arrival)],
      ...(place.stop.waiting >= 30 ? [['list.waiting', t.duration(place.stop.waiting)], ['list.service_start', t.clock(place.stop.service)]] as Array<[TextKey, string]> : []),
      ['list.departure', t.clock(place.stop.departure)],
    ] as Array<[TextKey, string]> : []),
    [place ? 'list.delivered' : 'list.demand', t.amount(place ? place.stop.delivered : customer.demand, scenario.demand_unit)],
    ['list.service', t.duration(customer.service_duration_seconds)],
    ['list.depot', place ? depots.get(place.trip.depotId) ?? place.trip.depotId : allowed?.map((id) => depots.get(id) ?? id).join(', ') || t('list.depot_any')],
  ];
  return (
    <div className="stop-detail">
      {state === 'unserved' && <p className="is-wrong">{reasonText.startsWith('reason.') ? t('reason.unknown') : reasonText}</p>}
      {customer.address_label && <p>{customer.address_label}</p>}
      <dl>{rows.map(([name, value]) => <div key={name}><dt>{t(name)}</dt><dd>{value}</dd></div>)}</dl>
      <button type="button" className="plain" disabled={f.busy} onClick={() => onTables('customers', customer.id)}>{t('list.in_table')}</button>
    </div>
  );
}
