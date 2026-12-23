import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Lock, Search, X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import type { DeskState } from '../data/useDesk';
import type { RosterState } from '../data/useRoster';
import { shiftColor } from '../domain/colors';
import { gridOf, shiftTimes } from '../domain/roster';
import type { Result, Scenario } from '../domain/types';
import type { Translator } from '../i18n';
import { CellPanel } from './CellPanel';
import { Day } from './Day';
import { Roster } from './Roster';

const NARROW = '(max-width: 1080px)';
/** Beside the roster there is no room for a second column. */
function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(NARROW).matches);
  useEffect(() => {
    const query = window.matchMedia(NARROW);
    const change = () => setNarrow(query.matches);
    change();
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return narrow;
}

/** The roster, the day of one person beside it, and one day of a ward below it. */
export function Desk({ t, f, desk, dark, onAbsence }: { t: Translator; f: RosterState; desk: DeskState; dark: boolean; onAbsence: () => void }) {
  const narrow = useNarrow();
  const [byKeyboard, setByKeyboard] = useState(false);
  const scenario = f.effective!;
  const result = f.roster?.result ?? null;
  const live = f.roster !== null && !f.busy;
  const panel = f.cell && f.roster ? <CellPanel t={t} f={f} dark={dark} focus={byKeyboard || narrow} /> : null;
  return (
    <section className={`desk ${panel && !narrow ? 'has-side' : ''}`} aria-label={t('desk.title')}>
      <div className="desk-main">
        <div className="desk-bar">
          <h2 className="big">{t('desk.title')}</h2>
          <div className="find">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={desk.words} placeholder={t('desk.find')} aria-label={t('desk.find')} onChange={(event) => desk.setWords(event.target.value)} />
            {desk.words && <button type="button" aria-label={t('desk.clear')} title={t('desk.clear')} onClick={() => desk.setWords('')}><X size={17} /></button>}
          </div>
          {scenario.wards.length > 1 && <select aria-label={t('desk.ward')} value={desk.ward} onChange={(event) => desk.setWard(event.target.value)}><option value="">{t('desk.every_ward')}</option>{scenario.wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}</select>}
          {scenario.skills.length > 1 && <select aria-label={t('desk.role')} value={desk.skill} onChange={(event) => desk.setSkill(event.target.value)}><option value="">{t('desk.every_role')}</option>{scenario.skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select>}
          {result && <button type="button" className="btn line small" disabled={!live || f.checking} onClick={onAbsence}>{t('absence.report')}</button>}
        </div>
        <Roster t={t} scenario={scenario} result={result} dark={dark} desk={desk} cell={live ? f.cell : null} onCell={live ? (staffId, date, keyboard) => { setByKeyboard(keyboard); desk.markPerson(null); f.openCell(staffId, date); } : undefined} />
        <Legend t={t} scenario={scenario} result={result} dark={dark} />
      </div>
      {panel && (narrow ? <Over label={t('cell.title')} onClose={f.closeCell}>{panel}</Over> : panel)}
      {result && <Day t={t} scenario={scenario} result={result} dark={dark} desk={desk} />}
    </section>
  );
}

/** On a narrow screen the day of a person lies over the page. */
function Over({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useWindow(ref, onClose);
  return createPortal(<div className="layer"><div className="shade" onClick={onClose} aria-hidden="true" /><div ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={label}>{children}</div></div>, document.body);
}

/** What the colours and marks mean; only those this roster can have. */
function Legend({ t, scenario, result, dark }: { t: Translator; scenario: Scenario; result: Result | null; dark: boolean }) {
  const { lent, moved, broken } = gridOf(scenario, result);
  return (
    <div className="desk-foot">
      <ul className="keys" aria-label={t('desk.shifts')}>
        {scenario.shifts.map((shift) => <li key={shift.id}><span className="shift" aria-hidden="true" style={{ '--c': shiftColor(scenario, shift.id, dark) } as CSSProperties}>{shift.id}</span>{shift.name} {shiftTimes(shift)}</li>)}
      </ul>
      <ul className="keys" aria-label={t('desk.marks')}>
        {scenario.absences.length > 0 && <li><span className="away" aria-hidden="true">{t('cell.absent_letter')}</span>{t('cell.absent')}</li>}
        {scenario.wishes.length > 0 && (result
          ? <><li><i className="wish is-met" />{t('desk.wish_met')}</li><li><i className="wish is-missed" />{t('desk.wish_missed')}</li></>
          : <li><i className="wish" />{t('desk.wish')}</li>)}
        {scenario.fixed.length > 0 && <li><Lock size={13} aria-hidden="true" />{t('desk.locked')}</li>}
        {lent && <li><i className="key is-away" />{t('desk.other_ward')}</li>}
        {moved && <li><i className="key is-moved" />{t('desk.moved')}</li>}
        {broken && <li><i className="key is-broken" />{t('desk.broken')}</li>}
        {result && <><li><i className="count is-short">−1</i>{t('desk.key_short')}</li><li><i className="count is-below" />{t('desk.key_below')}</li><li><i className="count is-met" />{t('desk.key_met')}</li></>}
      </ul>
      <p className="note">{t(result ? 'desk.hint' : 'desk.before')}</p>
    </div>
  );
}
