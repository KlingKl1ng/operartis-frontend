// Daily work on a planned roster: change or lock one cell, report an absence, see what a repair changed.
import { useMemo, useState } from 'react';
import { ArrowRight, CalendarX2, Check, LoaderCircle, Lock, LockOpen, PencilLine, ShieldAlert, Wrench, X } from 'lucide-react';
import { Dialog } from './Dialogs';
import type { Translator } from './i18n';
import { addDays, personName, rosterOf, shiftColour, shiftTimes } from './model';
import type { CellAnswer, CellBreak, Placement, Result, Scenario } from './types';

function Breaks({ items, t }: { items: CellBreak[]; t: Translator }) {
  return (
    <ul className="wfs-cell-breaks">
      {items.map((item, index) => (
        <li key={`${item.code}-${index}`}>
          <ShieldAlert size={12} />
          <span>{t.maybe(`breach_${item.code}`, item.message)}
            {item.date && <small> · {t.day(item.date, { weekday: 'short', day: 'numeric', month: 'short' })}</small>}
            {item.actual !== null && item.limit !== null && <small> · {t('findingLimit', t.n(item.actual), t.n(item.limit))}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function CellDialog({ scenario, staffId, date, answer, trouble, busy, dark, onChoose, onLock, onClose, t }: {
  scenario: Scenario;
  staffId: string;
  date: string;
  answer: CellAnswer | null;
  trouble: string | null;
  busy: boolean;
  dark: boolean;
  /** ``allowed``: the choice keeps every rule, so it can be locked. */
  onChoose: (choice: Placement | null, allowed: boolean) => void;
  onLock: (lock: boolean) => void;
  onClose: () => void;
  t: Translator;
}) {
  const person = scenario.staff.find((item) => item.id === staffId);
  const shifts = useMemo(() => new Map(scenario.shifts.map((shift) => [shift.id, shift])), [scenario]);
  const wards = useMemo(() => new Map(scenario.wards.map((ward) => [ward.id, ward.name])), [scenario]);
  const skills = useMemo(() => new Map(scenario.skills.map((skill) => [skill.id, skill.name])), [scenario]);
  const title = `${person ? personName(person) : staffId} · ${t.day(date, { weekday: 'long', day: 'numeric', month: 'long' })}`;
  const current = answer?.current[0];
  const footer = answer && (
    <>
      <button type="button" className="wfs-button" disabled={busy} onClick={() => onLock(!answer.locked)}>
        {answer.locked ? <><LockOpen size={15} />{t('unlockCell')}</> : <><Lock size={15} />{t('lockCell')}</>}
      </button>
      <small className="wfs-cell-hint">{t('cellHint')}</small>
    </>
  );
  return (
    <Dialog icon={<PencilLine size={19} />} title={title} subtitle={t('cellSubtitle')} onClose={onClose} footer={footer} t={t}>
      {trouble && <div className="wfs-trouble" role="alert"><p>{trouble}</p></div>}
      {!answer && !trouble && <p className="wfs-none"><LoaderCircle size={14} className="wfs-spin" />{t('cellLoading')}</p>}
      {answer && (
        <>
          <p className="wfs-cell-now">
            {answer.absent ? t('cellAbsent') : current ? t('cellNow', `${current.shift_id} · ${wards.get(current.ward_id) ?? current.ward_id} · ${skills.get(current.skill_id) ?? current.skill_id}`) : t('cellNowOff')}
            {answer.locked && <span className="ops-pill"><Lock size={10} />{t('locked')}</span>}
          </p>
          <ul className="wfs-choices">
            {/* Choices that keep every rule first; the server's order (by shift) stays within each part. */}
            {[...answer.choices].sort((a, b) => Number(b.allowed) - Number(a.allowed)).map((choice) => {
              const shift = shifts.get(choice.shift_id);
              const short = choice.minimum > choice.planned;
              return (
                <li key={`${choice.shift_id}|${choice.ward_id}|${choice.skill_id}`} className={`${choice.current ? 'is-current' : ''} ${choice.allowed ? '' : 'is-blocked'}`}>
                  <span className="wfs-chip" style={{ background: shiftColour(scenario, choice.shift_id, dark) }}>{choice.shift_id}</span>
                  <span className="wfs-choice-text">
                    <strong>{shift?.name ?? choice.shift_id} <small>{shift ? shiftTimes(shift) : ''}</small></strong>
                    <small>{wards.get(choice.ward_id) ?? choice.ward_id} · {skills.get(choice.skill_id) ?? choice.skill_id} · <b className={short ? 'is-bad' : ''}>{t('cellStaffing', t.n(choice.planned), t.n(choice.minimum))}</b></small>
                    {choice.allowed ? <span className="wfs-choice-ok"><Check size={12} />{t('cellAllowed')}</span> : <Breaks items={choice.breaks} t={t} />}
                  </span>
                  {choice.current ? <span className="wfs-choice-now">{t('cellCurrent')}</span> : (
                    <button type="button" className={`wfs-button ${choice.allowed ? '' : 'is-risky'}`} disabled={busy || answer.locked} onClick={() => onChoose(choice, choice.allowed)}>
                      {t(choice.allowed ? 'cellChoose' : 'cellChooseAnyway')}
                    </button>
                  )}
                </li>
              );
            })}
            <li className={`${answer.off.current ? 'is-current' : ''} ${answer.off.allowed ? '' : 'is-blocked'}`}>
              <span className="wfs-chip is-off">–</span>
              <span className="wfs-choice-text">
                <strong>{t('dayOff')}</strong>
                {answer.off.allowed ? <span className="wfs-choice-ok"><Check size={12} />{t('cellAllowed')}</span> : <Breaks items={answer.off.breaks} t={t} />}
              </span>
              {answer.off.current ? <span className="wfs-choice-now">{t('cellCurrent')}</span> : (
                <button type="button" className={`wfs-button ${answer.off.allowed ? '' : 'is-risky'}`} disabled={busy || answer.locked} onClick={() => onChoose(null, answer.off.allowed)}>
                  {t(answer.off.allowed ? 'cellChoose' : 'cellChooseAnyway')}
                </button>
              )}
            </li>
          </ul>
          {answer.locked && <p className="wfs-dialog-hint">{t('cellLockedHint')}</p>}
        </>
      )}
    </Dialog>
  );
}

export interface AbsenceInput { staff_id: string; start: string; end: string; from_date: string }

export function AbsenceDialog({ scenario, result, busy, onSubmit, onClose, t }: {
  scenario: Scenario;
  result: Result;
  busy: boolean;
  onSubmit: (input: AbsenceInput) => void;
  onClose: () => void;
  t: Translator;
}) {
  const first = scenario.start_date;
  const last = addDays(scenario.start_date, scenario.days - 1);
  const [staffId, setStaffId] = useState(scenario.staff[0]?.id ?? '');
  const [start, setStart] = useState(first);
  const [end, setEnd] = useState(first);
  const [from, setFrom] = useState(first);
  const grid = useMemo(() => rosterOf(scenario, result.assignments), [scenario, result]);
  const lost = [...(grid.get(staffId)?.entries() ?? [])].filter(([date]) => date >= start && date <= end).length;
  const valid = Boolean(staffId) && start <= end && start >= first && start <= last && from >= first && from <= last;
  const setFirstDay = (value: string) => {
    setStart(value);
    if (end < value) setEnd(value);
    setFrom(value);
  };
  const footer = (
    <>
      <button type="button" className="wfs-button" onClick={onClose}>{t('cancel')}</button>
      <button type="button" className="wfs-button is-primary" disabled={!valid || busy} onClick={() => onSubmit({ staff_id: staffId, start, end, from_date: from })}>
        {busy ? <LoaderCircle size={15} className="wfs-spin" /> : <Wrench size={15} />}{t('absenceRepair')}
      </button>
    </>
  );
  return (
    <Dialog icon={<CalendarX2 size={19} />} title={t('absenceTitle')} subtitle={t('absenceSubtitle')} onClose={onClose} footer={footer} t={t}>
      <div className="wfs-absence">
        <label className="ops-field"><span>{t('person')}</span>
          <select className="ops-select" value={staffId} onChange={(event) => setStaffId(event.target.value)}>
            {scenario.wards.map((ward) => (
              <optgroup key={ward.id} label={ward.name}>
                {scenario.staff.filter((person) => person.home_ward_id === ward.id).map((person) => <option key={person.id} value={person.id}>{personName(person)}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="wfs-pair">
          <label className="ops-field"><span>{t('absenceFirst')}</span>
            <input className="ops-input" type="date" min={first} max={last} value={start} onChange={(event) => event.target.value && setFirstDay(event.target.value)} />
          </label>
          <label className="ops-field"><span>{t('absenceLast')}</span>
            <input className="ops-input" type="date" min={start} value={end} onChange={(event) => event.target.value && setEnd(event.target.value)} />
          </label>
        </div>
        <label className="ops-field"><span>{t('absenceFrom')}</span>
          <input className="ops-input" type="date" min={first} max={last} value={from} onChange={(event) => event.target.value && setFrom(event.target.value)} />
        </label>
        <p className="wfs-dialog-hint">{t('absenceFromHint')}</p>
        <p className={`wfs-absence-lost ${lost ? 'is-warn' : ''}`}>{lost === 1 ? t('absenceLostOne') : t('absenceLost', t.n(lost))}</p>
        <p className="wfs-dialog-hint">{t('absenceNoReason')}</p>
      </div>
    </Dialog>
  );
}

/** What a repair changed, person by person. */
export function ChangesCard({ scenario, result, dark, onClose, t }: { scenario: Scenario; result: Result; dark: boolean; onClose: () => void; t: Translator }) {
  const repair = result.repair;
  const names = useMemo(() => new Map(scenario.staff.map((person) => [person.id, personName(person)])), [scenario]);
  const wards = useMemo(() => new Map(scenario.wards.map((ward) => [ward.id, ward.name])), [scenario]);
  if (!repair) return null;
  const chips = (items: Placement[]) => (items.length ? items.map((item) => (
    <span key={`${item.shift_id}|${item.ward_id}`} className="wfs-change-shift">
      <span className="wfs-chip" style={{ background: shiftColour(scenario, item.shift_id, dark) }}>{item.shift_id}</span>
      <small>{wards.get(item.ward_id) ?? item.ward_id}</small>
    </span>
  )) : <span className="wfs-change-shift"><span className="wfs-chip is-off">–</span><small>{t('dayOff')}</small></span>);
  const lost = repair.changes.filter((change) => change.absent).length;
  return (
    <section className="ops-card wfs-changes">
      <header>
        <Wrench size={15} />
        <strong>{t('repairTitle')}</strong>
        <span>{repair.changed_days === 0 ? t('repairNone') : t('repairSummary', t.n(repair.changed_days), t.n(repair.people_changed), t.n(repair.seconds, 1))}</span>
        <small>{t('repairLost', t.n(lost))} · {t('repairFrom', t.day(repair.from_date, { weekday: 'short', day: 'numeric', month: 'short' }))}</small>
        <button type="button" className="ops-icon-button" onClick={onClose} aria-label={t('close')} title={t('close')}><X size={16} /></button>
      </header>
      {repair.changes.length > 0 && (
        <ul className="ops-scroller">
          {repair.changes.map((change) => (
            <li key={`${change.staff_id}|${change.date}`} className={change.absent ? 'is-absent' : ''}>
              <strong>{names.get(change.staff_id) ?? change.staff_id}</strong>
              <small>{t.day(change.date, { weekday: 'short', day: 'numeric', month: 'short' })}</small>
              {chips(change.before)}<ArrowRight size={13} />{chips(change.after)}
              <em>{t(change.absent ? 'repairBecauseAbsent' : 'repairMoved')}</em>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
