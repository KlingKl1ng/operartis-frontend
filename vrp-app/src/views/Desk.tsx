import { lazy, Suspense, useMemo } from 'react';
import { X } from 'lucide-react';
import type { Routing } from '../data/useRouting';
import type { Translator } from '../i18n';
import { Day } from './Day';
import { RouteList } from './RouteList';
import type { OpenTables } from './Run';

// The map is by far the largest part of the page: it comes when there is something to show on it.
const MapView = lazy(() => import('../map/MapView'));

/** The map, the routes and the vehicles' day on one screen. What is picked in one of them is picked in all three. */
export function Desk({ t, f, dark, onTables }: { t: Translator; f: Routing; dark: boolean; onTables: OpenTables }) {
  const scenario = f.scenario!;
  const plan = f.plan!;
  const { picked } = f;
  const customer = useMemo(() => (picked.customer ? scenario.customers.find((item) => item.id === picked.customer) ?? null : null), [scenario, picked.customer]);
  const place = customer ? plan.placed.get(customer.id) : undefined;
  const waiting = f.planned.some((item) => !plan.placed.has(item.id) && !plan.unserved.has(item.id));
  return (
    <section className={`desk ${plan.routes.length ? 'has-day' : ''}`} aria-label={t('desk.title')}>
      <div className="desk-map">
        <Suspense fallback={<p className="map-wait" role="status">{t('map.loading')}</p>}>
          {/* The map takes its few words when it is made, so another language makes a new one. */}
          <MapView key={t.lang} t={t} customers={f.planned} depots={f.depots} plan={plan} picked={picked} unit={scenario.demand_unit} shown={f.shown} dark={dark} onRoute={f.pickRoute} onCustomer={f.pickOnMap} />
        </Suspense>
        <ul className="map-keys" aria-hidden="true">
          <li><i className="mark is-depot" />{t('map.key_depot')}</li>
          {plan.placed.size > 0 && <li><i className="mark is-stop">1</i>{t('map.key_stop')}</li>}
          {waiting && <li><i className="mark is-open" />{t('map.key_open')}</li>}
          {plan.unserved.size > 0 && <li><i className="mark is-missed">!</i>{t('map.key_missed')}</li>}
        </ul>
        {customer && (
          <div className="map-card">
            <p><strong>{customer.name}</strong>{place ? `${place.route.plate} · ${t('list.stop_at', { number: t.number(place.stop.number), time: t.clock(place.stop.arrival) })}` : `${t.span(customer.time_window)} · ${t.amount(customer.demand, scenario.demand_unit)}`}</p>
            <button type="button" className="square" aria-label={t('list.close_customer', { customer: customer.name })} onClick={f.leaveCustomer}><X size={18} /></button>
          </div>
        )}
      </div>
      <RouteList t={t} f={f} dark={dark} onTables={onTables} />
      {plan.routes.length > 0 && <Day t={t} scenario={scenario} plan={plan} picked={picked} dark={dark} onRoute={f.pickRoute} onCustomer={f.pickCustomer} />}
    </section>
  );
}
