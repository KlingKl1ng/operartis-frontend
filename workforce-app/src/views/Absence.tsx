import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import type { RosterState, Solved } from '../data/useRoster';
import { shiftColor } from '../domain/colors';
import { addDays, personName } from '../domain/roster';
import type { Placement } from '../domain/types';
import type { Translator } from '../i18n';
import { Lines } from './Run';

/** Enters an absence; the roster is then repaired around it. */
export function AbsenceWindow({ t, f, roster, person, onClose }: { t: Translator; f: RosterState; roster: Solved; person: string | null; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const { scenario, result } = roster;
  const first = scenario.start_date;
  const last = addDays(first, scenario.days - 1);
  const [staffId, setStaffId] = useState(person ?? scenario.staff[0]?.id ?? '');
  const [start, setStart] = useState(first);
  const [end, setEnd] = useState(first);
  const [from, setFrom] = useState(first);
  const lost = result.assignments.filter((item) => item.staff_id === staffId && item.date >= start && item.date <= end).length;
  const inside = (date: string) => date >= first && date <= last;
  const valid = Boolean(staffId) && start <= end && inside(start) && inside(from);
  const begin = (value: string) => { setStart(value); setFrom(value); if (end < value) setEnd(value); };
  const day = (label: string, value: string, set: (value: string) => void, least: string, most?: string) => (
    <label className="field"><span>{label}</span><input type="date" min={least} max={most} value={value} onChange={(event) => { if (event.target.value) set(event.target.value); }} /></label>
  );
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="dialog" aria-modal="true" aria-label={t('absence.title')}>
        <h2 className="big">{t('absence.title')}</h2>
        <form className="absence" onSubmit={(event) => { event.preventDefault(); if (!valid || f.busy || f.checking) return; onClose(); void f.reportAbsence({ staff_id: staffId, start, end, from_date: from }); }}>
          <p>{t('absence.lead')}</p>
          <label className="field"><span>{t('desk.person')}</span>
            <select data-first value={staffId} onChange={(event) => setStaffId(event.target.value)}>
              {scenario.wards.map((ward) => <optgroup key={ward.id} label={ward.name}>{scenario.staff.filter((item) => item.home_ward_id === ward.id).map((item) => <option key={item.id} value={item.id}>{personName(item)}</option>)}</optgroup>)}
            </select>
          </label>
          <div className="fields">{day(t('absence.first'), start, begin, first, last)}{day(t('absence.last'), end, setEnd, start)}</div>
          {day(t('absence.from'), from, setFrom, first, last)}
          <small className="note">{t('absence.from_hint')}</small>
          <p className="absence-lost" role="status"><strong className={lost ? 'is-wrong' : undefined}>{t(lost === 1 ? 'absence.lost_one' : 'absence.lost_many', { count: t.number(lost) })}</strong> {t('absence.no_reason')}</p>
          <div className="acts"><button type="submit" className="btn dark" disabled={!valid || f.busy || f.checking}>{t('absence.repair')}</button><button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button></div>
        </form>
      </section>
    </div>, document.body);
}

/** What a repair changed, person by person. */
export function Changes({ t, roster, dark, onPerson, onClose }: { t: Translator; roster: Solved; dark: boolean; onPerson: (id: string) => void; onClose: () => void }) {
  const { scenario, result: { repair } } = roster;
  const names = useMemo(() => new Map(scenario.staff.map((person) => [person.id, personName(person)])), [scenario]);
  if (!repair) return null;
  const lost = repair.changes.filter((change) => change.absent).length;
  const placed = (items: Placement[]) => (items.length ? items.map((item) => (
    <span key={`${item.shift_id}|${item.ward_id}`}><i className="shift" style={{ '--c': shiftColor(scenario, item.shift_id, dark) } as CSSProperties}>{item.shift_id}</i>{scenario.wards.find((ward) => ward.id === item.ward_id)?.name ?? item.ward_id}</span>
  )) : <span><i className="shift is-off">–</i>{t('cell.off')}</span>);
  return (
    <section className="changes" aria-label={t('changes.title')}>
      <header>
        <h3>{t('changes.title')}</h3>
        <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={20} /></button>
      </header>
      <p>{[
        repair.changed_days === 0 ? t('changes.none') : t('changes.moved', { days: t.count('day', repair.changed_days), people: t.count('person', repair.people_changed), seconds: t.number(repair.seconds, 0, 1) }),
        t(lost === 1 ? 'changes.lost_one' : 'changes.lost_many', { count: t.number(lost) }), t('changes.from', { date: t.day(repair.from_date) }),
      ].join(' ')}</p>
      {repair.changes.length > 0 && <Lines t={t} items={repair.changes} few={6} draw={(change) => (
        <li key={`${change.staff_id}|${change.date}`} className="change">
          <button type="button" className="plain" onClick={() => onPerson(change.staff_id)}>{names.get(change.staff_id) ?? change.staff_id}</button>
          <time dateTime={change.date}>{t.day(change.date)}</time>
          <span className="change-way">{placed(change.before)}<ArrowRight size={16} aria-label={t('changes.to')} />{placed(change.after)}</span>
          <small className={change.absent ? 'is-wrong' : 'is-goldt'}>{t(change.absent ? 'changes.absent' : 'changes.other')}</small>
        </li>
      )} />}
    </section>
  );
}
