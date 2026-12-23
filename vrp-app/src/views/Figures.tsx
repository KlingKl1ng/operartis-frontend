import { Figures } from '../../../app-shared/look/Figures';
import { depotWork, type Plan } from '../domain/plan';
import type { Scenario, Solution } from '../domain/types';
import type { Translator } from '../i18n';

/** The plan in large figures. */
export function Totals({ t, scenario, solution, vehicles }: { t: Translator; scenario: Scenario; solution: Solution; vehicles: number }) {
  const { summary } = solution;
  const km = summary.distance_meters / 1000;
  const missed = summary.customers_served < summary.customers_total;
  return (
    <dl className="totals" aria-label={t('total.title')}>
      <div><dt>{t('total.served')}</dt><dd className={missed ? 'is-wrong' : undefined}>{t.number(summary.customers_served)}<small>{t('total.of', { total: t.number(summary.customers_total) })}</small></dd></div>
      <div><dt>{t('total.vehicles')}</dt><dd>{t.number(summary.vehicles_used)}<small>{t('total.of', { total: t.number(vehicles) })}</small></dd></div>
      <div><dt>{t('total.trips')}</dt><dd>{t.number(summary.trips)}</dd></div>
      <div><dt>{t('total.distance')}</dt><dd>{t.km(summary.distance_meters)}</dd></div>
      <div><dt>{t('total.cost')}</dt><dd>{t.money(summary.total_cost, scenario.currency)}{km > 0 && <small>{t('total.per_km', { cost: t.money(summary.total_cost / km, scenario.currency) })}</small>}</dd></div>
    </dl>
  );
}

/** What the plan costs and for what, and what each depot has to do. */
export function Costs({ t, scenario, solution, plan }: { t: Translator; scenario: Scenario; solution: Solution; plan: Plan }) {
  const { summary } = solution;
  const parts = [
    { key: 'activation', name: t('costs.activation'), value: summary.activation_cost },
    { key: 'distance', name: t('costs.distance'), value: summary.distance_cost },
    { key: 'time', name: t('costs.time'), value: summary.working_time_cost },
  ];
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const several = plan.routes.filter((route) => route.trips.length > 1).length;
  return (
    <div className="after">
      <section aria-label={t('costs.title')}>
        <h3>{t('costs.title')}</h3>
        {total > 0 && <div className="split" aria-hidden="true">{parts.filter((part) => part.value > 0).map((part) => <i key={part.key} className={`is-${part.key}`} style={{ flexGrow: part.value }} />)}</div>}
        <dl className="split-parts">
          {parts.map((part) => <div key={part.key}><dt><i className={`key is-${part.key}`} aria-hidden="true" />{part.name}</dt><dd>{t.money(part.value, scenario.currency)}<small>{total > 0 ? t.percent(part.value / total) : ''}</small></dd></div>)}
        </dl>
      </section>
      <section aria-label={t('costs.depots')}>
        <h3>{t('costs.depots')}</h3>
        <Figures label={t('costs.depots')}>
          <thead><tr><th scope="col">{t('costs.depot')}</th><th scope="col" className="num">{t('tables.vehicles')}</th><th scope="col" className="num">{t('total.trips')}</th><th scope="col" className="num">{t('tables.customers')}</th></tr></thead>
          <tbody>{depotWork(scenario, plan).map((depot) => <tr key={depot.id}><th scope="row">{depot.name}</th><td className="num">{t.number(depot.vehicles)}</td><td className="num">{t.number(depot.trips)}</td><td className="num">{t.number(depot.stops)}</td></tr>)}</tbody>
        </Figures>
        {several > 0 && <p className="note">{several === 1 ? t('costs.more_trips_one') : t('costs.more_trips_many', { count: t.number(several) })}</p>}
      </section>
    </div>
  );
}
