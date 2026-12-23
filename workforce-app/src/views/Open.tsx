import { useState } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import type { DeskState } from '../data/useDesk';
import type { Result, Scenario } from '../domain/types';
import type { Translator } from '../i18n';
import { reasonsOf } from './Roster';

const MANY = 40;

/** What is still missing: shifts nobody works, and breaks nobody covers. */
export function Open({ t, scenario, result, onDay }: { t: Translator; scenario: Scenario; result: Result; onDay: DeskState['showDay'] }) {
  const [all, setAll] = useState(false);
  const nameOf = (rows: Array<{ id: string; name: string }>, id: string) => rows.find((item) => item.id === id)?.name ?? id;
  const gaps = [...result.gaps].sort((a, b) => a.date.localeCompare(b.date) || b.missing - a.missing);
  const breaks = [...(result.verification.break_gaps ?? [])].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const day = (item: { date: string; ward_id: string; skill_id: string }) => <button type="button" className="plain" onClick={() => onDay(item.date, { ward: item.ward_id, skill: item.skill_id })}>{t.day(item.date)}</button>;
  return (
    <>
      <section className="block">
        <h3>{t('open.shifts')}</h3>
        {!gaps.length ? <p>{t('open.no_shifts')}</p> : (
          <Figures label={t('open.shifts')}>
            <thead><tr><th scope="col">{t('open.day')}</th><th scope="col">{t('desk.ward')}</th><th scope="col">{t('open.shift')}</th><th scope="col">{t('desk.role')}</th><th scope="col" className="num">{t('open.missing')}</th><th scope="col">{t('open.why')}</th></tr></thead>
            <tbody>
              {(all ? gaps : gaps.slice(0, MANY)).map((gap) => (
                <tr key={`${gap.date}|${gap.ward_id}|${gap.shift_id}|${gap.skill_id}`}>
                  <td>{day(gap)}</td><td>{nameOf(scenario.wards, gap.ward_id)}</td><td>{nameOf(scenario.shifts, gap.shift_id)}</td><td>{nameOf(scenario.skills, gap.skill_id)}</td>
                  <td className="num is-wrong"><b>{t.number(gap.missing)}</b></td><td className="is-wide">{reasonsOf(t, gap).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </Figures>
        )}
        {gaps.length > MANY && <button type="button" className="plain" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('callout.fewer') : t('callout.more', { count: t.number(gaps.length) })}</button>}
      </section>
      <section className="block">
        <h3>{t('open.breaks')}</h3>
        <p className="note">{t('open.breaks_hint')}</p>
        {!breaks.length ? <p>{t('open.no_breaks')}</p> : (
          <Figures label={t('open.breaks')}>
            <thead><tr><th scope="col">{t('open.day')}</th><th scope="col">{t('open.time')}</th><th scope="col">{t('desk.ward')}</th><th scope="col">{t('desk.role')}</th><th scope="col" className="num">{t('day.at_work')}</th><th scope="col" className="num">{t('day.needed')}</th></tr></thead>
            <tbody>
              {breaks.map((gap) => (
                <tr key={`${gap.date}|${gap.ward_id}|${gap.skill_id}|${gap.shift_id}|${gap.start}`}>
                  <td>{day(gap)}</td><td>{t.time(gap.start)}–{t.time(gap.end)}</td><td>{nameOf(scenario.wards, gap.ward_id)}</td><td>{nameOf(scenario.skills, gap.skill_id)}</td>
                  <td className="num is-wrong"><b>{t.number(gap.present)}</b></td><td className="num">{t.number(gap.required)}</td>
                </tr>
              ))}
            </tbody>
          </Figures>
        )}
      </section>
    </>
  );
}
