import type { Section } from '../data/useDesk';
import type { Checked } from '../domain/types';
import type { Translator } from '../i18n';

/** The plan in six large figures. What still has to be looked at leads to where it stands. `given`: whether any patient knows a date yet. */
export function Totals({ t, checked, given, onSection }: { t: Translator; checked: Checked; given: boolean; onSection: (section: Section) => void }) {
  const { summary, sessions } = checked.verification;
  const over = sessions.filter((item) => item.overtime_minutes > 0).length;
  const moved = summary.planned_cases_moved + summary.planned_cases_dropped;
  const kinds = { day: 0, place: 0, dropped: summary.planned_cases_dropped };
  for (const item of checked.changes) { if (item.kind === 'day') kinds.day += 1; else if (item.kind === 'room' || item.kind === 'session') kinds.place += 1; }
  const figure = (value: number, section: Section) => (value ? <button type="button" className="plain" onClick={() => onSection(section)}>{t.number(value)}</button> : t.number(0));
  return (
    <dl className="totals">
      <div><dt>{t('total.scheduled')}</dt><dd className={summary.waiting ? undefined : 'is-gold'}>{t.number(summary.scheduled)}<small>{t('total.scheduled_note', { count: t.number(summary.cases) })}</small></dd></div>
      <div><dt>{t('total.waiting')}</dt><dd>{figure(summary.waiting, 'waiting')}<small>{summary.waiting ? t('total.waiting_note', { share: t.percent((100 * summary.waiting) / summary.cases) }) : t('total.waiting_none')}</small></dd></div>
      <div><dt>{t('total.missed')}</dt><dd className={summary.missed_due_dates ? 'is-wrong' : undefined}>{t.number(summary.missed_due_dates)}<small>{summary.missed_due_dates ? t('total.missed_note', { count: t.number(summary.missed_due_dates_most_urgent) }) : t('total.missed_none')}</small></dd></div>
      <div><dt>{t('total.use')}</dt><dd>{t.percent(summary.room_use_percent, 1)}<small>{t('total.use_note')}</small></dd></div>
      <div><dt>{t('total.overtime')}</dt><dd>{summary.planned_overtime_minutes < 120 ? t('unit.minutes', { count: t.number(summary.planned_overtime_minutes) }) : t.hours(summary.planned_overtime_minutes)}<small>{over ? t('total.overtime_note', { sessions: t.count('session', over) }) : t('total.overtime_none')}</small></dd></div>
      <div><dt>{t('total.moved')}</dt><dd>{given ? figure(moved, 'changes') : '–'}<small>{!given ? t('total.moved_none') : moved ? t('total.moved_note', { day: t.number(kinds.day), place: t.number(kinds.place), dropped: t.number(kinds.dropped) }) : t('total.moved_kept')}</small></dd></div>
    </dl>
  );
}
