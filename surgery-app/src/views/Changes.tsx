import { useMemo, useState } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { Choice } from '../../../app-shared/look/ui';
import type { PlanState } from '../data/usePlan';
import { caseFilter, nameOf } from '../domain/plan';
import type { Placement } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { Find, MANY } from './Waiting';
import { ruleName, Urgency } from './words';

type Kind = 'changed' | 'first';

/** What patients have to be told: dates that differ from the ones already given, and first dates. */
export function Changes({ t, f, dark, onCase }: { t: Translator; f: PlanState; dark: boolean; onCase: (id: string) => void }) {
  const scenario = f.scenario!;
  const changes = f.checked?.changes ?? [];
  const changed = changes.filter((item) => item.kind !== 'new');
  const first = changes.filter((item) => item.kind === 'new');
  const [chosen, setKind] = useState<Kind | null>(null);
  const [words, setWords] = useState('');
  const [all, setAll] = useState(false);
  // Without a choice the page opens the list that says something.
  const kind = chosen ?? (changed.length || !first.length ? 'changed' : 'first');
  const isChanged = kind === 'changed';
  const surgeons = useMemo(() => new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const rooms = useMemo(() => new Map(scenario.rooms.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  // A session is named only for a room that has more than one.
  const several = useMemo(() => {
    const ids = new Map<string, Set<string>>();
    for (const item of scenario.sessions) ids.set(item.room_id, (ids.get(item.room_id) ?? new Set<string>()).add(item.session_id));
    return new Set([...ids].filter(([, sessions]) => sessions.size > 1).map(([room]) => room));
  }, [scenario]);
  if (!f.planned) return <p className="none">{t('changes.before')}</p>;
  const fits = caseFilter(scenario, { words, specialty: '', surgeon: '' });
  const list = isChanged ? changed : first;
  const shown = fits ? list.filter((item) => fits(item, item.case_id)) : list;
  const anyGiven = scenario.cases.some((item) => item.planned);
  const place = (at: Placement | null) => (at ? <>{t.day(at.date)}<small>{rooms.get(at.room_id) ?? at.room_id}{several.has(at.room_id) ? ` · ${at.session_id}` : ''}</small></> : <span className="is-wrong">{t('changes.to_waiting')}</span>);
  const days = (value: number | null) => (value === null ? '–' : value > 0 ? `+${t.number(value)}` : value < 0 ? `−${t.number(-value)}` : '0');
  return (
    <section className="block">
      <div className="list-head">
        <Choice<Kind> label={t('desk.section_changes')} value={kind} onChange={(next) => { setKind(next); setAll(false); }} options={[{ value: 'changed', label: `${t('changes.changed')} (${t.number(changed.length)})` }, { value: 'first', label: `${t('changes.first')} (${t.number(first.length)})` }]} />
        {list.length > 0 && <Find t={t} value={words} onChange={setWords} />}
        {changes.length > 0 && <button type="button" className="btn line small" disabled={f.busy || !f.settled} title={t('callout.publish_hint')} onClick={() => { void f.publish(); }}>{t('callout.publish')}</button>}
      </div>
      {!list.length ? <p>{t(!isChanged ? 'changes.first_none' : anyGiven ? 'changes.none' : 'changes.none_given')}</p> : (
        <>
          <p className="note">{t(isChanged ? 'changes.note' : 'changes.first_note')}</p>
          {!shown.length ? <p className="none">{t('waiting.nobody')}</p> : (
            <Figures label={t(isChanged ? 'changes.changed' : 'changes.first')} className="changed">
              <thead>
                <tr>
                  <th scope="col">{t('waiting.case')}</th><th scope="col">{t('changes.change')}</th>{isChanged && <th scope="col">{t('changes.given')}</th>}<th scope="col">{t('changes.new')}</th>{isChanged && <th scope="col" className="num">{t('changes.days')}</th>}
                  <th scope="col">{t('case.urgency')}</th><th scope="col">{t('case.surgeon')}</th><th scope="col">{t('case.procedure')}</th>{isChanged && <th scope="col">{t('changes.why')}</th>}
                </tr>
              </thead>
              <tbody>
                {(all ? shown : shown.slice(0, MANY)).map((row) => (
                  <tr key={row.case_id}>
                    <th scope="row"><button type="button" className="plain" onClick={() => onCase(row.case_id)}>{row.case_id}</button></th>
                    <td className={row.kind === 'dropped' ? 'is-wrong' : row.kind === 'new' ? undefined : 'is-goldt'}>{t(`changes.kind_${row.kind}` as TextKey)}</td>
                    {isChanged && <td>{place(row.from)}</td>}
                    <td>{place(row.to)}</td>
                    {isChanged && <td className="num">{days(row.days)}</td>}
                    <td><Urgency scenario={scenario} id={row.urgency_id} dark={dark} /></td>
                    <td>{surgeons.get(row.surgeon_id) ?? row.surgeon_id}</td>
                    <td>{row.procedure ?? '–'}</td>
                    {isChanged && <td>{row.reason ? ruleName(t, row.reason) : <span className="note">{t('changes.better')}</span>}</td>}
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
