import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Figures } from '../../../app-shared/look/Figures';
import { absentDays, fairnessRows, personName, shared, targetMinutes, type FairnessKey } from '../domain/roster';
import type { Result, Scenario, StaffSummary } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

const ONE_SHIFT = 480;
const COLUMNS: Array<[FairnessKey, TextKey]> = [
  ['name', 'desk.person'], ['ward', 'desk.ward'], ['hours', 'fair.hours'], ['difference', 'fair.difference'], ['shifts', 'fair.shifts'],
  ['nights', 'fair.nights'], ['weekends', 'fair.weekends'], ['holidays', 'fair.holidays'], ['wishes', 'fair.wishes'],
];
const isWord = (key: FairnessKey) => key === 'name' || key === 'ward';

/** How nights, weekends and hours are shared: one dot per person, and everybody in a table. */
export function Fairness({ t, scenario, result, onPerson }: { t: Translator; scenario: Scenario; result: Result | null; onPerson: (id: string) => void }) {
  const [sort, setSort] = useState<{ key: FairnessKey; down: boolean }>({ key: 'difference', down: true });
  const wards = useMemo(() => new Map(scenario.wards.map((item) => [item.id, item.name])), [scenario]);
  const staff = useMemo(() => {
    if (result) return result.verification.staff;
    const unpaid = absentDays(scenario, true);
    return scenario.staff.map((person): StaffSummary => ({ staff_id: person.id, shifts: 0, worked_minutes: 0, target_minutes: targetMinutes(scenario, person, unpaid), nights: 0, weekends: 0, holidays: 0, wishes_met: 0, wishes_total: 0 }));
  }, [result, scenario]);
  const rows = useMemo(() => fairnessRows(scenario, staff, sort.key, sort.down), [scenario, staff, sort]);
  const widest = Math.max(1, ...rows.map((row) => Math.abs(row.difference)));
  return (
    <>
      {result ? <Dots t={t} scenario={scenario} staff={staff} onPerson={onPerson} /> : <p className="note">{t('fair.before')}</p>}
      <Figures label={t('desk.section_fairness')} className="fair">
        <thead><tr>
          {COLUMNS.map(([key, text]) => {
            const active = sort.key === key;
            return (
              <th key={key} scope="col" className={isWord(key) ? undefined : 'num'} aria-sort={active ? (sort.down ? 'descending' : 'ascending') : 'none'}>
                <button type="button" title={t('fair.sort', { by: t(text) })} onClick={() => setSort({ key, down: active ? !sort.down : !isWord(key) })}>{t(text)}{active && (sort.down ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />)}</button>
              </th>
            );
          })}
          <th scope="col" className="num">{t('fair.contract')}</th>
        </tr></thead>
        <tbody>
          {rows.map(({ person, summary, difference }) => (
            <tr key={person.id}>
              <td><button type="button" className="plain" onClick={() => onPerson(person.id)}>{personName(person)}</button></td>
              <td>{wards.get(person.home_ward_id) ?? person.home_ward_id}</td>
              {!result ? COLUMNS.slice(2).map(([key]) => <td key={key} className="num">–</td>) : (
                <>
                  <td className="num">{t.hours(summary.worked_minutes)}</td>
                  <td className="num">
                    <span className="fair-bar" aria-hidden="true"><i className={difference > 0 ? 'is-over' : 'is-under'} style={{ width: `${(50 * Math.abs(difference)) / widest}%` }} /></span>
                    <b className={Math.abs(difference) < ONE_SHIFT ? undefined : difference > 0 ? 'is-wrong' : 'is-goldt'}>{difference > 0 ? '+' : difference < 0 ? '−' : ''}{t.hoursOnly(Math.abs(difference))}</b>
                  </td>
                  <td className="num">{t.number(summary.shifts)}</td>
                  <td className="num">{t.number(summary.nights)}</td>
                  <td className="num">{t.number(summary.weekends)}</td>
                  <td className="num">{t.number(summary.holidays)}</td>
                  <td className="num">{summary.wishes_total ? `${t.number(summary.wishes_met)}/${t.number(summary.wishes_total)}` : '–'}</td>
                </>
              )}
              <td className="num">{t.hours(summary.target_minutes)}</td>
            </tr>
          ))}
        </tbody>
      </Figures>
    </>
  );
}

/** Nights and weekends, each as one dot per person above the number they have. The table below says the same in figures. */
function Dots({ t, scenario, staff, onPerson }: { t: Translator; scenario: Scenario; staff: StaffSummary[]; onPerson: (id: string) => void }) {
  const names = new Map(scenario.staff.map((person) => [person.id, personName(person)]));
  const figures: Array<[TextKey, (row: StaffSummary) => number]> = [['fair.nights_each', (row) => row.nights], ['fair.weekends_each', (row) => row.weekends]];
  return (
    <div className="dots">
      {figures.map(([title, value]) => {
        const found = new Map(shared(staff, value));
        const most = Math.max(0, ...found.keys());
        return (
          <figure key={title}>
            <figcaption><h3>{t(title)}</h3><p className="note">{t('fair.dots')}</p></figcaption>
            <ol aria-label={t(title)}>
              {Array.from({ length: most + 1 }, (_, count) => {
                const people = found.get(count) ?? [];
                return (
                  <li key={count} aria-label={`${t.number(count)}: ${t.count('person', people.length)}`}>
                    <small aria-hidden="true">{people.length ? t.number(people.length) : ''}</small>
                    <span aria-hidden="true">{people.map((row) => <i key={row.staff_id} title={`${names.get(row.staff_id) ?? row.staff_id}: ${t.number(count)}`} onClick={() => onPerson(row.staff_id)} />)}</span>
                    <b aria-hidden="true">{t.number(count)}</b>
                  </li>
                );
              })}
            </ol>
          </figure>
        );
      })}
    </div>
  );
}
