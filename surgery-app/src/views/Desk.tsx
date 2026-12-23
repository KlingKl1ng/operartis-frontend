import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, Lock, Search, TriangleAlert, X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import type { DeskState } from '../data/useDesk';
import type { PlanState } from '../data/usePlan';
import { urgencyColor } from '../domain/colors';
import { breachCases, caseFilter, nameOf, planningDates, scheduleOf } from '../domain/plan';
import type { Checked, Scenario } from '../domain/types';
import type { Translator } from '../i18n';
import { CasePanel } from './CasePanel';
import { Plan } from './Plan';

const NARROW = '(max-width: 1080px)';
/** Beside the plan there is no room for a second column. */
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

/** The plan, and beside it the case that is looked at. */
export function Desk({ t, f, desk, dark }: { t: Translator; f: PlanState; desk: DeskState; dark: boolean }) {
  const narrow = useNarrow();
  const [byKeyboard, setByKeyboard] = useState(false);
  const scenario = f.scenario!;
  const { checked, open } = f;
  const { words, specialty, surgeon } = desk;
  const dates = useMemo(() => planningDates(scenario), [scenario.start_date, scenario.days]); // eslint-disable-line react-hooks/exhaustive-deps
  const schedule = useMemo(() => (checked ? scheduleOf(checked) : null), [checked]);
  // Before a plan the page shows the dates already given; the input check judges those.
  const breaches = useMemo(() => breachCases(f.planned ? checked : null), [checked, f.planned]);
  const lit = useMemo(() => {
    const fits = caseFilter(scenario, { words, specialty, surgeon });
    return fits && checked ? new Set(checked.assignments.filter((item) => fits(item, item.case_id)).map((item) => item.case_id)) : null;
  }, [scenario, checked, words, specialty, surgeon]);
  const known = open && scenario.cases.some((item) => item.id === open.id);
  // While a case is moved on a narrow screen, the plan has to stay in sight.
  const over = narrow && !open?.moving;
  const panel = known ? <CasePanel t={t} f={f} dark={dark} focus={byKeyboard || over} /> : null;
  return (
    <section id="desk" className={`desk ${panel && !narrow ? 'has-side' : ''}`} aria-label={t('desk.title')}>
      <div className="desk-main">
        <div className="desk-bar">
          <h2 className="big">{t('desk.title')}</h2>
          <div className="find">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={desk.words} placeholder={t('desk.find')} aria-label={t('desk.find')} onChange={(event) => desk.setWords(event.target.value)} />
            {desk.words && <button type="button" aria-label={t('desk.clear')} title={t('desk.clear')} onClick={() => desk.setWords('')}><X size={17} /></button>}
          </div>
          {scenario.specialties.length > 1 && <select aria-label={t('desk.specialty')} value={specialty} onChange={(event) => desk.setSpecialty(event.target.value)}><option value="">{t('desk.every_specialty')}</option>{scenario.specialties.map((item) => <option key={item.id} value={item.id}>{nameOf(item, item.id)}</option>)}</select>}
          <select aria-label={t('desk.surgeon')} value={surgeon} onChange={(event) => desk.setSurgeon(event.target.value)}><option value="">{t('desk.every_surgeon')}</option>{scenario.surgeons.map((item) => <option key={item.id} value={item.id}>{nameOf(item, item.id)}</option>)}</select>
          <p className="note" role="status">{lit && t(!lit.size ? 'desk.hits_none' : lit.size === 1 ? 'desk.hits_one' : 'desk.hits_many', { count: t.number(lit.size) })}</p>
        </div>
        {panel && narrow && open!.moving && <div className="case-above">{panel}</div>}
        {!schedule ? <div className="grid-scroll is-empty"><p className="none" role="status">{t(f.check && !f.check.valid ? 'desk.fix_first' : 'desk.checking')}</p></div> : (
          <Plan t={t} scenario={scenario} dates={dates} schedule={schedule} breaches={breaches} lit={lit} open={open} dark={dark} asked={desk.asked} live={!f.busy} onPlace={f.placeCase} onCase={(id, keyboard) => { setByKeyboard(keyboard); f.openCase(id); }} />
        )}
        {checked && <Legend t={t} scenario={scenario} checked={checked} broken={breaches.size > 0} dark={dark} />}
      </div>
      {panel && (!narrow ? panel : over && <Over label={t('case.title', { id: open!.id })} onClose={f.closeCase}>{panel}</Over>)}
    </section>
  );
}

/** On a narrow screen the case lies over the page. */
function Over({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useWindow(ref, onClose);
  return createPortal(<div className="layer"><div className="shade" onClick={onClose} aria-hidden="true" /><div ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={label}>{children}</div></div>, document.body);
}

/** What the greys and marks mean; only those this plan has. */
function Legend({ t, scenario, checked, broken, dark }: { t: Translator; scenario: Scenario; checked: Checked; broken: boolean; dark: boolean }) {
  const { assignments, verification } = checked;
  const urgencies = scenario.urgency_classes;
  const reserve = scenario.planning.safety_level > 0 && scenario.cases.some((item) => item.minutes_sd > 0);
  return (
    <div className="desk-foot">
      <ul className="keys" aria-label={t('desk.urgency')}>
        {urgencies.map((item, index) => <li key={item.id}><i className="key is-urgency" style={{ background: urgencyColor(index, urgencies.length, dark).background }} />{nameOf(item, item.id)}</li>)}
      </ul>
      <ul className="keys" aria-label={t('desk.marks')}>
        {assignments.some((item) => item.kept) && <li><Lock size={13} aria-hidden="true" />{t('desk.kept')}</li>}
        {assignments.some((item) => item.moved) && <li><i className="key is-moved" /><ArrowLeftRight size={14} aria-hidden="true" />{t('desk.moved')}</li>}
        {broken && <li><i className="key is-broken" /><TriangleAlert size={14} aria-hidden="true" />{t('desk.broken')}</li>}
        {assignments.some((item) => item.late) && <li><i className="key is-late" />{t('desk.late')}</li>}
        {reserve && <li><i className="key is-reserve" />{t('desk.reserve')}</li>}
        {verification.sessions.some((item) => item.overtime_minutes > 0) && <li><i className="key is-over" />{t('desk.over')}</li>}
      </ul>
      <p className="note">{t('desk.hint')}</p>
    </div>
  );
}
