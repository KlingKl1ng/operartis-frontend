import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { Figures } from '../../../app-shared/look/Figures';
import { caseFilter, nameOf, waitingRows, type WaitingRow } from '../domain/plan';
import type { Checked, Scenario } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { Urgency, WhyWaiting } from './words';

type Sort = 'urgency' | 'due' | 'minutes' | 'case';
const FAR = '9999';
// Urgency is the order the rows come in; the other columns sort on top of it.
const ORDER: Record<Sort, (a: WaitingRow, b: WaitingRow) => number> = {
  urgency: () => 0, due: (a, b) => (a.case.due_date ?? FAR).localeCompare(b.case.due_date ?? FAR), minutes: (a, b) => a.case.minutes - b.case.minutes, case: (a, b) => a.case.id.localeCompare(b.case.id),
};
export const MANY = 60;

/** Finds cases in a list. */
export function Find({ t, value, onChange }: { t: Translator; value: string; onChange: (value: string) => void }) {
  return (
    <div className="find">
      <Search size={18} aria-hidden="true" />
      <input type="search" value={value} placeholder={t('desk.find')} aria-label={t('desk.find')} onChange={(event) => onChange(event.target.value)} />
      {value && <button type="button" aria-label={t('desk.clear')} title={t('desk.clear')} onClick={() => onChange('')}><X size={17} /></button>}
    </div>
  );
}

/** Cases without a date, most urgent first, and why each of them waits. */
export function Waiting({ t, scenario, checked, planned, searched, dark, onCase }: { t: Translator; scenario: Scenario; checked: Checked; planned: boolean; searched: boolean; dark: boolean; onCase: (id: string) => void }) {
  const [words, setWords] = useState('');
  const [sort, setSort] = useState<{ by: Sort; down: boolean }>({ by: 'urgency', down: false });
  const [all, setAll] = useState(false);
  const rows = useMemo(() => waitingRows(scenario, checked), [scenario, checked]);
  const surgeons = useMemo(() => new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const specialties = useMemo(() => new Map(scenario.specialties.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const shown = useMemo(() => {
    const fits = caseFilter(scenario, { words, specialty: '', surgeon: '' });
    const list = (fits ? rows.filter((row) => fits(row.case, row.case.id)) : [...rows]).sort(ORDER[sort.by]);
    return sort.down ? list.reverse() : list;
  }, [scenario, rows, words, sort]);
  const head = (by: Sort, name: TextKey, number = false) => {
    const on = sort.by === by;
    return (
      <th scope="col" className={number ? 'num' : undefined} aria-sort={on ? (sort.down ? 'descending' : 'ascending') : 'none'}>
        <button type="button" title={t('waiting.sort', { by: t(name) })} onClick={() => setSort({ by, down: on && !sort.down })}>{t(name)}{on && (sort.down ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />)}</button>
      </th>
    );
  };
  return (
    <section className="block">
      <div className="list-head">
        <h3>{t(planned ? (rows.length === 1 ? 'waiting.count_one' : 'waiting.count_many') : rows.length === 1 ? 'waiting.before_one' : 'waiting.before_many', { count: t.number(rows.length) })}</h3>
        {rows.length > 0 && <Find t={t} value={words} onChange={setWords} />}
      </div>
      {!rows.length ? <p>{t('waiting.none')}</p> : (
        <>
          {planned && <p className="note">{t('waiting.note')}</p>}
          {!shown.length ? <p className="none">{t('waiting.nobody')}</p> : (
            <Figures label={t('desk.section_waiting')} className="sorted">
              <thead><tr>{head('case', 'waiting.case')}{head('urgency', 'case.urgency')}<th scope="col">{t('case.procedure')}</th><th scope="col">{t('case.specialty')}</th><th scope="col">{t('case.surgeon')}</th>{head('minutes', 'waiting.minutes', true)}{head('due', 'case.due')}<th scope="col">{t('waiting.why')}</th></tr></thead>
              <tbody>
                {(all ? shown : shown.slice(0, MANY)).map((row) => (
                  <tr key={row.case.id}>
                    <th scope="row"><button type="button" className="plain" onClick={() => onCase(row.case.id)}>{row.case.id}</button></th>
                    <td><Urgency scenario={scenario} id={row.case.urgency_id} dark={dark} /></td>
                    <td>{row.case.procedure ?? '–'}</td>
                    <td>{row.case.specialty_id ? specialties.get(row.case.specialty_id) ?? row.case.specialty_id : '–'}</td>
                    <td>{surgeons.get(row.case.surgeon_id) ?? row.case.surgeon_id}</td>
                    <td className="num">{t.number(row.case.minutes)}</td>
                    <td>{row.case.due_date ? t.day(row.case.due_date) : '–'}</td>
                    <td><WhyWaiting t={t} row={row} planned={planned} searched={searched} /></td>
                  </tr>
                ))}
              </tbody>
            </Figures>
          )}
          {shown.length > MANY && <p><button type="button" className="plain" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('callout.fewer') : t('callout.more', { count: t.number(shown.length) })}</button></p>}
        </>
      )}
    </section>
  );
}
