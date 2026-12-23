import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Choice, useWindow } from '../../../app-shared/look/ui';
import type { PlanState } from '../data/usePlan';
import { absences, addDays, closuresInPeriod, nameOf, setAway } from '../domain/plan';
import type { Scenario } from '../domain/types';
import type { Translator } from '../i18n';

type Kind = 'away' | 'closed';

/** A surgeon is away or a room is closed. Each entry changes the input at once, so the plan on the page is checked against it. */
export function ReportWindow({ t, f, onClose }: { t: Translator; f: PlanState; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const scenario = f.scenario!;
  const first = scenario.start_date;
  const last = addDays(first, scenario.days - 1);
  const [kind, setKind] = useState<Kind>('away');
  const [surgeon, setSurgeon] = useState(scenario.surgeons[0]?.id ?? '');
  const [room, setRoom] = useState(scenario.rooms[0]?.id ?? '');
  const [start, setStart] = useState(first);
  const [end, setEnd] = useState(first);
  // The limits belong to these days: a date typed past them is not taken.
  const valid = Boolean(start && end) && start <= end && end >= first && start <= last && (kind === 'closed' || Boolean(surgeon));
  const change = (next: Scenario) => { if (!f.busy) f.edit(next); };
  const add = () => change(kind === 'away' ? setAway(scenario, surgeon, start, end, true) : { ...scenario, closures: [...scenario.closures, { room_id: room || null, start, end }] });

  // Earliest first.
  const rows = useMemo(() => {
    const surgeonName = (id: string) => nameOf(scenario.surgeons.find((item) => item.id === id), id);
    const roomName = (id: string | null) => (id === null ? t('report.all_rooms') : nameOf(scenario.rooms.find((item) => item.id === id), id));
    return [
      ...absences(scenario).map((row) => ({ key: `${row.surgeon_id}|${row.start}`, start: row.start, end: row.end, text: t('report.away_row', { name: surgeonName(row.surgeon_id) }), without: () => setAway(scenario, row.surgeon_id, row.start, row.end, false) })),
      ...closuresInPeriod(scenario).map((row) => ({ key: `closure-${row.index}`, start: row.start, end: row.end, text: t('report.closed_row', { name: roomName(row.room_id) }), without: () => ({ ...scenario, closures: scenario.closures.filter((_, index) => index !== row.index) }) })),
    ].sort((a, b) => a.start.localeCompare(b.start));
  }, [scenario, t]);
  const range = (from: string, to: string) => (from === to ? t.day(from) : t('page.period', { from: t.day(from), to: t.day(to) }));

  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box report" role="dialog" aria-modal="true" aria-label={t('report.title')}>
        <h2 className="big">{t('report.title')}</h2>
        <p>{t('report.lead')}</p>
        <Choice<Kind> label={t('report.kind')} value={kind} onChange={setKind} options={[{ value: 'away', label: t('report.away') }, { value: 'closed', label: t('report.closed') }]} />
        <form className="report-form" onSubmit={(event) => { event.preventDefault(); if (valid) add(); }}>
          {kind === 'away' ? (
            <label className="field"><span>{t('desk.surgeon')}</span>
              <select value={surgeon} onChange={(event) => setSurgeon(event.target.value)}>{scenario.surgeons.map((item) => <option key={item.id} value={item.id}>{nameOf(item, item.id)}</option>)}</select>
            </label>
          ) : (
            <label className="field"><span>{t('desk.room')}</span>
              <select value={room} onChange={(event) => setRoom(event.target.value)}>
                {scenario.rooms.map((item) => <option key={item.id} value={item.id}>{nameOf(item, item.id)}</option>)}
                <option value="">{t('report.all_rooms')}</option>
              </select>
            </label>
          )}
          <label className="field"><span>{t('report.from')}</span><input type="date" value={start} min={first} max={last} onChange={(event) => { const { value } = event.target; if (!value) return; setStart(value); if (value > end) setEnd(value); }} /></label>
          <label className="field"><span>{t('report.to')}</span><input type="date" value={end} min={start} max={last} onChange={(event) => { if (event.target.value) setEnd(event.target.value); }} /></label>
          <button type="submit" className="btn dark" disabled={!valid || f.busy}>{t('report.add')}</button>
        </form>
        <h3>{t('report.reported')}</h3>
        {rows.length ? (
          <ul className="setup-reported">
            {rows.map((row) => (
              <li key={row.key}><span>{row.text}</span><small>{range(row.start, row.end)}</small>
                <button type="button" className="plain" disabled={f.busy} aria-label={`${t('report.remove')}: ${row.text}, ${range(row.start, row.end)}`} onClick={() => change(row.without())}>{t('report.remove')}</button></li>
            ))}
          </ul>
        ) : <p className="note">{t('report.none')}</p>}
        <div className="acts"><button type="button" className="btn line" onClick={onClose}>{t('page.done')}</button></div>
      </section>
    </div>, document.body);
}
