import { useMemo, type CSSProperties } from 'react';
import { addDays, planningDates, surgeonLimits, surgeonRows } from '../domain/plan';
import type { Checked, Scenario } from '../domain/types';
import type { Translator } from '../i18n';
import { dayClass } from './Plan';

/** How long each surgeon operates on each day, against the limit of that day. */
export function Surgeons({ t, scenario, checked }: { t: Translator; scenario: Scenario; checked: Checked }) {
  const dates = useMemo(() => planningDates(scenario), [scenario]);
  const rows = useMemo(() => surgeonRows(scenario, checked), [scenario, checked]);
  const limitOf = useMemo(() => surgeonLimits(scenario), [scenario]);
  const holidays = new Set(scenario.holidays);
  const link = scenario.roster?.first_day ? scenario.roster : null;
  const days = checked.verification.surgeons;
  const twoRooms = days.some((item) => item.two_rooms_at_once);
  // One digit after the comma everywhere, so that the figures stand in line.
  const hours = (minutes: number) => t.number(minutes / 60, 1, 1);
  const last = addDays(scenario.start_date, scenario.days - 1);
  return (
    <section className="block">
      <div className="list-head">
        <h3>{t('surgeons.title')}</h3>
        <ul className="keys">
          <li><i className="key is-share" />{t('surgeons.share')}</li>
          {days.some((item) => item.limit > 0 && item.minutes === item.limit) && <li><i className="key is-full" />{t('surgeons.at_limit')}</li>}
          {days.some((item) => item.minutes > item.limit) && <li><i className="key is-overfull" />{t('surgeons.over')}</li>}
          <li><i className="key is-off" />{t('surgeons.off')}</li>
          {twoRooms && <li><i className="two-rooms" />{t('surgeons.two_rooms')}</li>}
        </ul>
      </div>
      {link && <p className="note">{t('surgeons.from_roster', { from: t.day(link.first_day!, 'plain'), to: t.day(link.last_day ?? last, 'plain'), name: link.name })}</p>}
      <div className="scroll" tabIndex={0} role="region" aria-label={t('surgeons.title')}>
        <table className="surgeons" aria-label={t('surgeons.title')} style={{ minWidth: 330 + dates.length * 46 }}>
          <colgroup><col className="col-name" />{dates.map((date) => <col key={date} />)}<col className="col-sum" /><col className="col-sum" /></colgroup>
          <thead>
            <tr>
              <th scope="col" className="is-name">{t('desk.surgeon')}</th>
              {dates.map((date) => <th key={date} scope="col" className={dayClass(date, holidays)}><small>{t.day(date, 'weekday')}</small><b>{Number(date.slice(8))}</b></th>)}
              <th scope="col" className="is-sum">{t('surgeons.cases')}</th><th scope="col" className="is-sum">{t('surgeons.hours')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="is-name"><b>{row.name}</b><small>{row.id}{link?.unmatched.includes(row.id) && <> · <span className="is-goldt">{t('surgeons.not_in_roster')}</span></>}</small></th>
                {dates.map((date) => {
                  const load = row.days.get(date);
                  const limit = load?.limit ?? limitOf(row.id, date);
                  const minutes = load?.minutes ?? 0;
                  const over = minutes > limit;
                  const says = minutes > 0 ? [t('surgeons.cell', { count: t.number(minutes), limit: t.number(limit) }), load?.two_rooms_at_once && t('surgeons.two_rooms')].filter(Boolean).join('. ') : limit === 0 ? t('surgeons.off') : t('surgeons.free', { limit: t.number(limit) });
                  const classes = [dayClass(date, holidays), limit === 0 && !minutes ? 'is-off' : '', over ? 'is-overfull' : limit > 0 && minutes >= limit ? 'is-full' : ''].filter(Boolean).join(' ');
                  return (
                    <td key={date} className={classes || undefined} title={says} style={minutes > 0 ? { '--share': `${limit > 0 ? Math.min(100, (100 * minutes) / limit) : 100}%` } as CSSProperties : undefined}>
                      {minutes > 0 ? <>{hours(minutes)}{load?.two_rooms_at_once && <i className="two-rooms" />}<span className="sr">{says}</span></> : <span className="sr">{says}</span>}
                    </td>
                  );
                })}
                <td className="is-sum">{t.number(row.cases)}</td><td className="is-sum">{hours(row.minutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {twoRooms && <p className="note">{t('surgeons.two_rooms_note')}</p>}
    </section>
  );
}
