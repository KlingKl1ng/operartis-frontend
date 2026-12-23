import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeftRight, Lock, LockOpen, Star, TriangleAlert, X } from 'lucide-react';
import type { PlanState } from '../data/usePlan';
import { clock, findingsFor, nameOf, openOptions, waitingRows } from '../domain/plan';
import type { Placement } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { figuresOf, signed, Urgency, WhyWaiting } from './words';

const FEW = 6;

/** One case: its facts, where it is, what it breaks there, and what the planner can do with it by hand. */
export function CasePanel({ t, f, dark, focus }: { t: Translator; f: PlanState; dark: boolean; focus: boolean }) {
  const box = useRef<HTMLElement>(null);
  const scenario = f.scenario!;
  const { id, moving } = f.open!;
  // Opened with a key, or over the page: the panel takes the focus. So does the other face of the panel.
  const face = useRef<string | null>(null);
  useEffect(() => {
    const now = `${id}|${moving}`;
    if (focus || (face.current !== null && face.current !== now && box.current?.contains(document.activeElement) !== true && document.activeElement === document.body)) box.current?.focus({ preventScroll: true });
    face.current = now;
  }, [id, moving, focus]);
  const item = scenario.cases.find((entry) => entry.id === id);
  if (!item) return null;
  const placed = f.checked?.assignments.find((entry) => entry.case_id === id) ?? null;
  const room = (roomId: string) => nameOf(scenario.rooms.find((entry) => entry.id === roomId), roomId);
  const session = (place: Placement) => f.checked?.verification.sessions.find((entry) => entry.date === place.date && entry.room_id === place.room_id && entry.session_id === place.session_id);
  const times = (place: Placement) => { const at = session(place); return at ? `${clock(at.start)}–${clock(at.end)}` : place.session_id; };
  const head = (title: string, note: string | null, onClose: () => void) => (
    <header><div><h3>{title}</h3>{note && <p>{note}</p>}</div><button type="button" className="square" onClick={onClose} aria-label={t(moving ? 'page.cancel' : 'page.close')} title={t(moving ? 'page.cancel' : 'page.close')}><X size={20} /></button></header>
  );
  const shell = (label: string, children: ReactNode) => (
    <aside ref={box} className="desk-side case-panel" tabIndex={-1} aria-label={label} onKeyDown={(event) => { if (event.key === 'Escape' && !moving && !event.defaultPrevented) { event.preventDefault(); f.closeCase(); } }}>{children}</aside>
  );

  if (moving) {
    const { options } = f.open!;
    const open = options && openOptions(options.options);
    return shell(t('move.title', { id }), (
      <>
        {head(t('move.title', { id }), [item.procedure, t('unit.minutes', { count: t.number(item.minutes) })].filter(Boolean).join(' · '), f.stopMove)}
        <p role="status">{!open ? t('move.loading') : !open.length ? t('move.none') : t(open.length === 1 ? 'move.open_one' : 'move.open_many', { count: t.number(open.length) })}</p>
        {open && open.length > 0 && (
          <>
            <h4 title={t('move.points')}>{t('move.best_first')}</h4>
            <ul className="choices">
              {open.slice(0, FEW).map((option, index) => (
                <li key={`${option.date}|${option.room_id}|${option.session_id}`}>
                  <span className="choice-cost" title={t('move.points')}>{signed(t, option.cost_change)}</span>
                  <div><b>{t.day(option.date)}</b>{index === 0 && <small className="is-goldt"><Star size={12} aria-hidden="true" /> {t('move.best')}</small>}<p className="note">{room(option.room_id)} · {times(option)}</p></div>
                  <button type="button" className="plain" disabled={f.busy} aria-label={`${t('move.here')}: ${t.day(option.date)}, ${room(option.room_id)}, ${times(option)}`} onClick={() => f.placeCase(option)}>{t('move.here')}</button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="acts"><button type="button" className="btn line small" onClick={f.stopMove}>{t('page.cancel')}</button></p>
      </>
    ));
  }

  const broken = f.planned ? findingsFor(f.checked, id) : [];
  // A frozen or locked date that still holds: the case stays where it is until the planner releases it.
  const held = Boolean(placed?.kept);
  const changed = Boolean(placed?.moved) || Boolean(item.planned && !placed);
  const waiting = placed || !f.checked ? null : waitingRows(scenario, f.checked).find((row) => row.case.id === id) ?? null;
  const ready = Boolean(f.checked) && !f.busy;
  const fact = (label: TextKey, value: ReactNode) => <div><dt>{t(label)}</dt><dd>{value}</dd></div>;
  return shell(t('case.title', { id }), (
    <>
      {head(t('case.title', { id }), item.procedure, f.closeCase)}
      <p className="cell-now">{placed ? <>{t.day(placed.date, 'long')}<br />{room(placed.room_id)}, {times(placed)}</> : t('case.waiting')}</p>
      <ul className="case-marks">
        {broken.map((finding, index) => <li key={index} className="is-wrong"><TriangleAlert size={15} aria-hidden="true" />{[t.maybe(`breach.${finding.code}`, finding.code), figuresOf(t, finding)].filter(Boolean).join(': ')}</li>)}
        {placed?.late && <li className="is-wrong"><i className="key is-late" />{t('desk.late')}</li>}
        {held && <li><Lock size={14} aria-hidden="true" />{t('desk.kept')}</li>}
        {changed && <li className="is-goldt"><ArrowLeftRight size={15} aria-hidden="true" />{t('desk.moved')}</li>}
        {waiting && <li><WhyWaiting t={t} row={waiting} planned={f.planned} searched={f.seconds !== null} /></li>}
      </ul>
      <p className="acts">
        <button type="button" className="btn dark small" disabled={!ready || held} onClick={f.startMove}>{t(placed ? 'case.move' : 'case.place')}</button>
        {item.locked ? <button type="button" className="btn line small" disabled={f.busy} onClick={() => f.lock(false)}><LockOpen size={15} aria-hidden="true" />{t('case.unlock')}</button>
          : placed && <button type="button" className="btn line small" disabled={f.busy} title={t('case.lock_hint')} onClick={() => f.lock(true)}><Lock size={15} aria-hidden="true" />{t('case.lock')}</button>}
        {placed && <button type="button" className="plain" disabled={!ready || held} onClick={f.takeOff}>{t('case.take_off')}</button>}
      </p>
      {held && <p className="note">{t(item.locked ? 'case.held_locked' : 'case.held_frozen')}</p>}
      <dl className="case-facts">
        {fact('case.urgency', <Urgency scenario={scenario} id={item.urgency_id} dark={dark} />)}
        {fact('case.due', item.due_date ? t.day(item.due_date, 'full') : '–')}
        {item.ready_date && fact('case.ready', t.day(item.ready_date, 'full'))}
        {fact('case.surgeon', nameOf(scenario.surgeons.find((entry) => entry.id === item.surgeon_id), item.surgeon_id))}
        {item.specialty_id && fact('case.specialty', nameOf(scenario.specialties.find((entry) => entry.id === item.specialty_id), item.specialty_id))}
        {fact('case.duration', item.minutes_sd > 0 ? t('case.spread', { count: t.number(item.minutes), spread: t.number(item.minutes_sd) }) : t('unit.minutes', { count: t.number(item.minutes) }))}
        {fact('case.beds', !item.icu_nights && !item.ward_nights ? t('case.beds_none') : t('case.beds_value', { icu: t.number(item.icu_nights), ward: t.number(item.ward_nights) }))}
        {item.needs.length > 0 && fact('case.needs', item.needs.join(', '))}
        {item.allowed_room_ids && fact('case.only', item.allowed_room_ids.map(room).join(', '))}
        {item.planned && fact('case.given', [t.day(item.planned.date, 'full'), room(item.planned.room_id), item.locked && t('case.locked')].filter(Boolean).join(' · '))}
      </dl>
    </>
  ));
}
