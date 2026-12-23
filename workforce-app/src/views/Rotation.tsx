import type { CSSProperties } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { shiftColor } from '../domain/colors';
import { addDays, personName } from '../domain/roster';
import type { Result, RotationOutcome, Scenario } from '../domain/types';
import type { Translator } from '../i18n';

const OFF = '-';
const WEEK = [0, 1, 2, 3, 4, 5, 6];
/** Any Monday, for the names of the weekdays. */
const MONDAY = '2024-01-01';
const nameOf = (rows: Array<{ id: string; name: string }>, id: string) => rows.find((item) => item.id === id)?.name ?? id;

/** The repeating weekly patterns: each line is a week, and everybody moves one line down every week. */
export function Rotation({ t, scenario, result, dark, onPerson }: { t: Translator; scenario: Scenario; result: Result | null; dark: boolean; onPerson: (id: string) => void }) {
  const groups = scenario.rotations ?? [];
  const outcomes = result?.rotations ?? [];
  if (!groups.length && !outcomes.length) return <p className="none rotation-none">{t('rotation.none')}</p>;
  if (!outcomes.length) {
    return (
      <>
        <p className="note">{t('rotation.before')}</p>
        <ul className="found">{groups.map((group) => <li key={group.id}><b>{group.name}</b><span>{[nameOf(scenario.wards, group.ward_id), nameOf(scenario.skills, group.skill_id), t.count('person', group.staff_ids.length)].join(' · ')}</span></li>)}</ul>
      </>
    );
  }
  return <>{outcomes.map((outcome) => <Pattern key={outcome.group_id} t={t} scenario={scenario} outcome={outcome} dark={dark} onPerson={onPerson} />)}</>;
}

function Pattern({ t, scenario, outcome, dark, onPerson }: { t: Translator; scenario: Scenario; outcome: RotationOutcome; dark: boolean; onPerson: (id: string) => void }) {
  const people = new Map(scenario.staff.map((person) => [person.id, personName(person)]));
  const holders = new Map(outcome.people.map((row) => [row.first_line, row]));
  const sum = (of: 'followed_days' | 'days') => outcome.people.reduce((total, row) => total + row[of], 0);
  const range = ([low, high]: [number, number]) => (low === high ? t.number(low) : `${t.number(low)}–${t.number(high)}`);
  const forbidden = outcome.forbidden.map((sequence) => sequence.map((item) => (item === OFF ? '–' : item)).join(' → ')).join(', ');
  const followed = sum('days') ? (100 * sum('followed_days')) / sum('days') : 0;
  return (
    <section className="block rotation">
      <h3>{outcome.name}</h3>
      <p className="note">{[nameOf(scenario.wards, outcome.ward_id), nameOf(scenario.skills, outcome.skill_id), t.count('person', outcome.people.length), t('rotation.cycle', { weeks: t.count('week', outcome.lines.length), date: t.day(outcome.cycle_start, 'full') })].join(' · ')}</p>
      <dl className="facts">
        <div><dt>{t('rotation.rules')}</dt><dd className={outcome.keeps_rules ? undefined : 'is-wrong'}>{outcome.keeps_rules ? t('rotation.keeps') : t(outcome.problems.length === 1 ? 'rotation.breaks_one' : 'rotation.breaks_many', { count: t.number(outcome.problems.length) })}</dd></div>
        <div><dt>{t('rotation.followed_all')}</dt><dd>{t.percent(followed)}</dd></div>
        <div><dt>{t('rotation.work_days')}</dt><dd>{range(outcome.work_days)}</dd></div>
        <div><dt>{t('rotation.days_off')}</dt><dd>{range(outcome.days_off)}</dd></div>
        <div><dt>{t('rotation.shift_runs')}</dt><dd>{outcome.shift_ids.map((id, index) => `${id}: ${range(outcome.shift_runs[index])}`).join(', ')}</dd></div>
        {forbidden && <div><dt>{t('rotation.forbidden')}</dt><dd>{forbidden}</dd></div>}
      </dl>
      {!outcome.keeps_rules && <div className="callout is-wrong"><ul className="found">{outcome.problems.map((problem) => <li key={problem}>{t.message(problem)}</li>)}</ul></div>}
      <Figures label={outcome.name} className="pattern">
        <thead><tr>
          <th scope="col">{t('rotation.line')}</th>
          {WEEK.map((day) => <th key={day} scope="col" className={day >= 5 ? 'is-weekend' : undefined}>{t.day(addDays(MONDAY, day), 'weekday')}</th>)}
          <th scope="col" className="is-person">{t('rotation.first_week')}</th><th scope="col" className="num">{t('rotation.followed')}</th>
        </tr></thead>
        <tbody>
          {outcome.lines.map((line, index) => {
            const holder = holders.get(index);
            return (
              <tr key={index}>
                <th scope="row">{t.number(index + 1)}</th>
                {line.map((cell, day) => <td key={day} className={day >= 5 ? 'is-weekend' : undefined}>{cell === OFF ? <span className="sr">{t('cell.off')}</span> : <span className="shift" style={{ '--c': shiftColor(scenario, cell, dark) } as CSSProperties}>{cell}</span>}</td>)}
                <td className="is-person">{holder ? <button type="button" className="plain" onClick={() => onPerson(holder.staff_id)}>{people.get(holder.staff_id) ?? holder.staff_id}</button> : '–'}</td>
                <td className="num">{holder?.days ? t.percent((100 * holder.followed_days) / holder.days) : '–'}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          {outcome.shift_ids.map((id, row) => (
            <tr key={id}><th scope="row">{t('rotation.needed', { shift: id })}</th>{outcome.requirement[row].map((count, day) => <td key={day} className={day >= 5 ? 'is-weekend' : undefined}>{t.number(count)}</td>)}<td colSpan={2} /></tr>
          ))}
        </tfoot>
      </Figures>
      <p className="note">{t('rotation.hint')}</p>
    </section>
  );
}
