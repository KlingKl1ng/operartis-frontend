import { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { DateInput } from '../../components/DateInput';
import { Figures } from '../../../../app-shared/look/Figures';
import { useQuestion } from '../../components/Questions';
import { Switch, Tabs } from '../../../../app-shared/look/ui';
import {
  calendarConflictBulkResolutionPatch, calendarConflictDateLabel, calendarConflictResolutionPatch, calendarDisablePatch, coverageExceptionConflicts, dropCoveredHolidayProposals, findCalendarExceptionConflicts,
  groupCalendarConflicts, holidaySuggestionState, mergeProposedHolidayClosures, overlappingExceptionMessage, proposableHolidayClosures, pruneCalendarConflictsSeen, pruneCalendarSalesResolutions,
  retainPendingHolidayProposals, sortedCalendarExceptionRows, suggestedOpeningWeekdays, visibleCalendarExceptions, weeklyExceptionConflicts, weeklyRedundantExceptionMessage,
  type CalendarRestore, type ConflictGroup, type ConflictResolution, type ExceptionConflict, type Holiday,
} from '../../domain/calendar';
import { fmtNumber, formatCalendarMessage, formatForecastDate } from '../../domain/format';
import { datasetRequest } from '../../domain/source';
import type { CalendarException, CalendarSalesResolutions, Frequency, OperatingCalendar, Preparation, PreviewReview } from '../../domain/types';
import type { Translator } from '../../i18n';

const WEEK: Record<string, string[]> = { de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], vi: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
const COUNTRIES = [['DE', 'Germany'], ['VN', 'Vietnam'], ['US', 'United States'], ['GB', 'United Kingdom'], ['FR', 'France'], ['AU', 'Australia'], ['CA', 'Canada']];
const MOST_EXCEPTIONS = 200;
const blank = (): OperatingCalendar => ({ enabled: false, start: '', end: '', weekdays: [0, 1, 2, 3, 4], ids: [], exceptions: [] });
const noEntry = { start: '', end: '', status: 'closed' as 'closed' | 'open', ids: '', label: '' };
const idsOf = (text: string) => text.split(',').map((id) => id.trim()).filter(Boolean);
const coversDay = (exceptions: CalendarException[], date: string) => exceptions.some((row) => row.start === date && row.end === date && !(row.ids || []).length);
type View = 'schedule' | 'exceptions' | 'holidays';

export interface CalendarProps {
  t: Translator;
  baseUrl: string;
  calendar: OperatingCalendar | undefined;
  resolutions: CalendarSalesResolutions;
  frequency: Frequency | null;
  review: PreviewReview | null;
  update: (patch: Partial<Preparation>) => void;
  onDirty: (dirty: boolean) => void;
}

export const calendarSummary = (t: Translator, calendar: OperatingCalendar | undefined, dirty: boolean) => (dirty ? t.dialog('Unapplied changes')
  : calendar?.enabled ? `${calendar.weekdays.map((day) => WEEK[t.lang][day]).join(', ')} · ${t.dialog(`${calendar.exceptions.length} ${calendar.exceptions.length === 1 ? 'exception' : 'exceptions'}`)}`
  : t.dialog('Optional · set your opening days'));

/** Opening days, exceptions and public holidays. Changes are a draft until they are applied. */
export function Calendar({ t, baseUrl, calendar, resolutions, frequency, review, update, onDirty }: CalendarProps) {
  const say = t.dialog;
  const week = WEEK[t.lang];
  const date = (value: string | null | undefined) => formatForecastDate(value, t.numberLocale);
  const [draft, setDraft] = useState<OperatingCalendar>(() => ({ ...blank(), ...calendar }));
  const [scope, setScope] = useState((calendar?.ids || []).join(', '));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [entry, setEntry] = useState(noEntry);
  const [country, setCountry] = useState(t.lang === 'vi' ? 'VN' : 'DE');
  const [region, setRegion] = useState('');
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [proposals, setProposals] = useState<Holiday[]>([]);
  const [weekFromData, setWeekFromData] = useState(false);
  const [view, setView] = useState<View>('schedule');
  const [clashes, setClashes] = useState<ExceptionConflict[]>([]);
  const [stopping, setStopping] = useState(false);
  const [explained, setExplained] = useState(false);
  const [wrongDates, setWrongDates] = useState<Record<string, boolean>>({});
  // Date fields hold what was typed; a new key gives them the applied dates back.
  const [round, setRound] = useState(0);
  const notice = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const importField = useRef<HTMLInputElement>(null);
  const restore = useRef<CalendarRestore | null>(null);

  useEffect(() => { if (clashes.length) notice.current?.focus(); }, [clashes]);
  useEffect(() => { if (stopping) question.current?.focus(); }, [stopping]);
  useEffect(() => {
    if (dirty) return;
    const applied = review?.policy?.operating_calendar?.exceptions;
    if (!applied) return;
    const conflictDates = new Set(groupCalendarConflicts(review).dates.map((group) => group.date));
    setProposals((all) => {
      if (!all.length) return all;
      const next = retainPendingHolidayProposals(all, applied, conflictDates);
      return next.length === all.length && next.every((row, index) => row.date === all[index].date) ? all : next;
    });
  }, [review, dirty]);
  const pending = proposals.some((row) => !coversDay(draft.exceptions, row.date));
  const unapplied = dirty || pending;
  useEffect(() => { onDirty(unapplied); }, [unapplied]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (dirty) return;
    setDraft({ ...blank(), ...calendar });
    setScope((calendar?.ids || []).join(', '));
  }, [JSON.stringify(calendar)]); // eslint-disable-line react-hooks/exhaustive-deps

  const wrong = (key: string) => (invalid: boolean) => setWrongDates((all) => (!!all[key] === invalid ? all : { ...all, [key]: invalid }));
  const change = (patch: Partial<OperatingCalendar>) => { setDraft((current) => ({ ...current, ...patch })); setDirty(true); setError(''); setClashes([]); };
  const settle = () => { setDirty(false); setError(''); setClashes([]); setStopping(false); setWrongDates({}); setRound((count) => count + 1); };

  const disable = () => {
    const patch = calendarDisablePatch(calendar, resolutions, frequency, restore.current);
    restore.current = null;
    setDraft({ ...blank(), ...patch.operating_calendar });
    setScope((patch.operating_calendar.ids || []).join(', '));
    setProposals([]);
    setEntry(noEntry);
    setHolidays([]);
    setWeekFromData(false);
    settle();
    update(patch);
  };
  const enable = () => {
    setStopping(false);
    if (!calendar?.enabled) {
      const seen = Object.fromEntries(Object.entries(review?.policy?.calendar_conflicts_seen || {}).map(([id, dates]) => [id, [...dates]]));
      restore.current = { operating_calendar: { ...blank(), ...calendar }, calendar_sales_resolutions: { ...resolutions }, calendar_conflicts_seen: seen, frequency };
    }
    const days = (review?.records || []).map((row) => row.ds).sort();
    // A first calendar starts from the week the data shows, not from Monday to Friday.
    const suggested = !calendar?.enabled && !draft.exceptions.length && draft.weekdays.join() === blank().weekdays.join() ? suggestedOpeningWeekdays(review?.records) : null;
    setWeekFromData(!!suggested);
    change({
      enabled: true,
      ...(suggested ? { weekdays: suggested } : {}),
      ...(!draft.start && days.length ? { start: days[0].slice(0, 10), end: `${Number(days[days.length - 1].slice(0, 4)) + 1}-12-31` } : {}),
    });
  };
  const discard = () => {
    setDraft({ ...blank(), ...calendar });
    setScope((calendar?.ids || []).join(', '));
    setProposals((all) => all.filter((row) => (calendar?.exceptions || []).some((item) => item.start === row.date && item.end === row.date)));
    settle();
  };
  const apply = () => {
    if (!draft.enabled) { disable(); return; }
    if (wrongDates.start || wrongDates.end) { setError('Correct the calendar coverage dates.'); return; }
    const exceptions = mergeProposedHolidayClosures(draft.exceptions, proposals);
    const stop = (message: string) => { setError(message); setView('exceptions'); };
    if (exceptions.some((row) => !String(row.label || '').trim())) { stop('Give every calendar exception a reason.'); return; }
    // The list of exceptions already names this one and marks its rows.
    if (coverageExceptionConflicts(exceptions, draft.start, draft.end).length) { stop(''); return; }
    const found = findCalendarExceptionConflicts(exceptions);
    if (found.length) { setClashes(found); setView('exceptions'); return; }
    const weekly = weeklyExceptionConflicts(exceptions, draft.weekdays)[0]?.message;
    if (weekly) { stop(weekly); return; }
    if (!draft.start || !draft.end || draft.end < draft.start || !draft.weekdays.length) { setError('Set calendar coverage and at least one opening weekday.'); setView('schedule'); return; }
    const kept = pruneCalendarSalesResolutions(resolutions, exceptions, draft.weekdays);
    update({
      operating_calendar: { ...draft, exceptions, start: draft.start || null, end: draft.end || null, ids: idsOf(scope) },
      calendar_sales_resolutions: kept,
      calendar_conflicts_seen: pruneCalendarConflictsSeen(review?.policy?.calendar_conflicts_seen, exceptions, kept),
      frequency,
    });
    setProposals((all) => dropCoveredHolidayProposals(all, exceptions));
    setDraft((current) => ({ ...current, exceptions }));
    setDirty(false);
    setError('');
    setClashes([]);
  };

  const typed = { start: entry.start, end: entry.end || entry.start, status: entry.status, ids: idsOf(entry.ids), label: entry.label };
  const overlap = entry.start ? overlappingExceptionMessage(typed, draft.exceptions) : '';
  const redundant = entry.start && !overlap ? weeklyRedundantExceptionMessage(typed, draft.weekdays, draft.exceptions) : '';
  const canAdd = !!entry.label.trim() && !wrongDates.entryStart && !wrongDates.entryEnd && !!entry.start && !(entry.end && entry.end < entry.start) && draft.exceptions.length < MOST_EXCEPTIONS && !overlap && !redundant;
  const add = () => {
    if (!canAdd) return;
    const row: CalendarException = { ...typed, label: entry.label.trim() };
    change({ exceptions: [...draft.exceptions, row] });
    setProposals((all) => dropCoveredHolidayProposals(all, [row]));
    setEntry(noEntry);
    setRound((count) => count + 1);
  };
  const work = async (job: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await job(); } catch (problem) { setError(problem instanceof Error ? problem.message : ''); } finally { setBusy(false); }
  };
  const importFile = (file: File) => work(async () => {
    const body = new FormData();
    body.append('file', file);
    const data: { exceptions?: CalendarException[] } = await (await datasetRequest(baseUrl, '/data/operating-calendar', { method: 'POST', body })).json();
    const kept: CalendarException[] = [];
    let refused = '';
    for (const row of data.exceptions || []) {
      const problem = overlappingExceptionMessage(row, [...draft.exceptions, ...kept]) || weeklyRedundantExceptionMessage(row, draft.weekdays, [...draft.exceptions, ...kept]);
      if (problem) refused ||= problem; else kept.push(row);
    }
    if (kept.length) { change({ exceptions: [...draft.exceptions, ...kept] }); setProposals((all) => dropCoveredHolidayProposals(all, kept)); }
    if (refused) setError(refused);
  });
  const findHolidays = () => {
    if (!draft.start || !draft.end) { setError('Set calendar coverage before loading public holidays.'); return; }
    const { start, end } = draft;
    void work(async () => {
      const query = new URLSearchParams({ country, subdivision: region, start_year: start.slice(0, 4), end_year: end.slice(0, 4), language: t.lang });
      const data: { holidays: Holiday[] } = await (await datasetRequest(baseUrl, `/data/public-holidays?${query}`)).json();
      setHolidays(data.holidays.filter((row) => row.date >= start && row.date <= end));
    });
  };

  const weeklyProblems = weeklyExceptionConflicts(draft.enabled ? draft.exceptions : [], draft.weekdays);
  const coverageProblems = coverageExceptionConflicts(draft.enabled ? draft.exceptions : [], draft.start, draft.end);
  const marked = [...clashes, ...weeklyProblems, ...coverageProblems];
  const visible = visibleCalendarExceptions(draft.exceptions, proposals);
  const applied = calendar?.enabled;
  const span = (row: { start: string; end?: string | null }) => `${date(row.start)}${row.end && row.end !== row.start ? ` – ${date(row.end)}` : ''}`;
  const allHolidays = proposableHolidayClosures(holidays, draft.exceptions, proposals, draft.weekdays);

  return (
    <div className="calendar">
      <Switch on={draft.enabled} onChange={(on) => (on ? enable() : setStopping(true))} label={say('Use an operating calendar')} note={say('Enable the calendar to distinguish scheduled closures from missing data, and show zero expected sales on closed days.')} />
      {stopping && (
        <div ref={question} tabIndex={-1} className="callout" role="alertdialog" aria-label={say('Turn off the operating calendar?')}>
          <p><strong>{say('Turn off the operating calendar?')}</strong> {say('Calendar changes and conflict decisions will be discarded, and preparation will return to the state from before the calendar was turned on.')}</p>
          <div className="acts">
            <button type="button" className="btn dark small" onClick={disable}>{say('Turn off calendar')}</button>
            <button type="button" className="plain" onClick={() => setStopping(false)}>{say('Keep calendar on')}</button>
          </div>
        </div>
      )}
      {draft.enabled && (
        <>
          <Tabs<View> label={say('Calendar sections')} prefix="calendar" value={view} onChange={setView} options={[{ value: 'schedule', label: say('Weekly schedule') }, { value: 'exceptions', label: say(`Exceptions (${visible.length})`) }, { value: 'holidays', label: say('Public holidays') }]} />

          <div role="tabpanel" id="calendar-panel-schedule" aria-labelledby="calendar-tab-schedule" hidden={view !== 'schedule'}>
            <p className="note">{say('Select the days you are usually open.')}</p>
            <div className="week" role="group" aria-label={say('Opening weekdays')}>
              {week.map((day, index) => {
                const open = draft.weekdays.includes(index);
                return <button key={day} type="button" aria-pressed={open} aria-label={say(`${day}: ${open ? 'open' : 'closed'}`)} onClick={() => { setWeekFromData(false); change({ weekdays: open ? draft.weekdays.filter((at) => at !== index) : [...draft.weekdays, index].sort() }); }}><strong>{day}</strong><small>{say(open ? 'Open' : 'Closed')}</small></button>;
              })}
            </div>
            {weekFromData && <p className="note is-gold" role="status">{say('Opening days are taken from the weekdays with recorded sales. Change them if they are wrong.')}</p>}
            <div className="fields">
              <div className="field"><span>{say('Coverage starts')}</span><DateInput key={`start-${round}`} t={t} label={say('Calendar coverage start')} value={draft.start || ''} onChange={(next) => change({ start: next })} onInvalid={wrong('start')} /></div>
              <div className="field"><span>{say('Coverage ends')}</span><DateInput key={`end-${round}`} t={t} label={say('Calendar coverage end')} least={draft.start || ''} value={draft.end || ''} onChange={(next) => change({ end: next })} onInvalid={wrong('end')} /></div>
              <label className="field is-wide"><span>{say('Applies to IDs')}</span><input aria-label={say('Calendar item IDs')} placeholder={say('All IDs, or comma-separated IDs')} value={scope} onChange={(event) => { setScope(event.target.value); change({}); }} /></label>
            </div>
            <p className="note">{say('Include your historical data and forecast horizon. Closed days show zero expected sales.')}</p>
          </div>

          <div role="tabpanel" id="calendar-panel-exceptions" aria-labelledby="calendar-tab-exceptions" hidden={view !== 'exceptions'}>
            <p className="note">{say('Exceptions override your regular week.')}</p>
            {!!clashes.length && (
              <div ref={notice} tabIndex={-1} className="callout is-wrong" role="alert">
                <p><strong>{say('Calendar exceptions conflict')}</strong> {say('Exceptions cannot share the same dates. Remove or correct one of the highlighted exceptions, then apply again.')}</p>
                <ul>{clashes.map((clash, index) => <li key={index}>{span(clash)}</li>)}</ul>
              </div>
            )}
            {[...new Set([...weeklyProblems, ...coverageProblems].map((problem) => problem.message))].map((message) => message && <p key={message} className="note is-wrong" role="alert">{say(message)}</p>)}
            <div className="fields">
              <div className="field"><span>{say('From')}</span><DateInput key={`entry-start-${round}`} t={t} label={say('Exception start')} value={entry.start} onChange={(start) => setEntry((current) => ({ ...current, start }))} onInvalid={wrong('entryStart')} /></div>
              <div className="field"><span>{say('Through')}</span><DateInput key={`entry-end-${round}`} t={t} label={say('Exception end')} least={entry.start} value={entry.end} onChange={(end) => setEntry((current) => ({ ...current, end }))} onInvalid={wrong('entryEnd')} /></div>
              <label className="field"><span>{say('Status')}</span><select aria-label={say('Exception status')} value={entry.status} onChange={(event) => setEntry({ ...entry, status: event.target.value as 'open' | 'closed' })}><option value="closed">{say('Closed')}</option><option value="open">{say('Open')}</option></select></label>
              <label className="field"><span>{say('Applies to')}</span><input aria-label={say('Exception item IDs')} placeholder={say('All calendar IDs')} value={entry.ids} onChange={(event) => setEntry({ ...entry, ids: event.target.value })} /></label>
              <label className="field is-wide"><span>{say('Reason')} {say('(required)')}</span><input required aria-label={say('Exception reason')} placeholder={say('e.g. Extra Saturday opening')} maxLength={120} value={entry.label} onChange={(event) => setEntry({ ...entry, label: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} /></label>
            </div>
            {(overlap || redundant) && <p className="note is-wrong" role="alert">{say(overlap || redundant)}</p>}
            <div className="acts">
              <button type="button" className="btn line small" disabled={!canAdd} onClick={add}>{say('+ Add exception')}</button>
              <button type="button" className="plain" disabled={busy} onClick={() => importField.current?.click()}>{say('Import calendar')}</button>
              <input ref={importField} type="file" accept=".xlsx,.csv" hidden aria-label={say('Import calendar')} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importFile(file); }} />
            </div>
            <ul className="days">
              {!visible.length && <li className="none">{say('No exceptions yet. Add a date above or import your calendar.')}</li>}
              {sortedCalendarExceptionRows(draft.exceptions, proposals).map(({ row, index }) => (
                <li key={index} className={marked.some((problem) => problem.indices.includes(index)) ? 'is-wrong' : undefined}>
                  <span><strong>{span(row)}</strong> {say(row.status === 'open' ? 'Open' : 'Closed')}<small>{row.label ? `${say(row.label)} · ` : ''}{(row.ids || []).join(', ') || say('All calendar IDs')}</small></span>
                  <button type="button" className="plain" aria-label={say(`Remove exception ${index + 1}`)} onClick={() => change({ exceptions: draft.exceptions.filter((_, at) => at !== index) })}>{say('Remove')}</button>
                </li>
              ))}
            </ul>
            <details className="more"><summary>{say('How handling works')}</summary><p>{say('Closed days with recorded sales require your confirmation before prepared values are set to zero. Original values always stay unchanged.')} {say('To reopen a confirmed weekly closed day, add an Open exception. Remove that exception and apply the calendar to review the conflict again.')} {say('Do not add a Closed exception on a day the weekly schedule already closes.')}</p></details>
            <details className="more"><summary>{say('Import file format')}</summary><p>{say('Excel or CSV, first sheet: Start Date, End Date, Status (open/closed), Label (reason required). Optional: Item ID. Imported exceptions are added to your list.')}</p></details>
          </div>

          <div role="tabpanel" id="calendar-panel-holidays" aria-labelledby="calendar-tab-holidays" hidden={view !== 'holidays'}>
            <p className="note">{say('Choose only the holidays when your business closes.')} <button type="button" className="hint" aria-expanded={explained} aria-label={say('How holiday closures work')} title={say('How holiday closures work')} onClick={() => setExplained(!explained)}><Info size={16} /></button></p>
            {explained && <p className="callout">{say('Propose a holiday closure, then apply the calendar. The holiday is added as Closed if there is no recorded-sales conflict, or if you confirm zero. If you keep recorded sales, it is added as Open.')}</p>}
            <div className="fields">
              <label className="field"><span>{say('Country')}</span><select aria-label={say('Holiday country')} value={country} onChange={(event) => { setCountry(event.target.value); setHolidays([]); }}>{COUNTRIES.map(([code, name]) => <option key={code} value={code}>{say(name)}</option>)}</select></label>
              <label className="field"><span>{say('Region code')} {say('(optional)')}</span><input aria-label={say('Holiday region')} placeholder={say('e.g. BE')} value={region} onChange={(event) => { setRegion(event.target.value); setHolidays([]); }} /></label>
            </div>
            <div className="acts">
              <button type="button" className="btn line small" disabled={busy} onClick={findHolidays}>{say(busy ? 'Loading…' : 'Find holidays')}</button>
              {!!holidays.length && <button type="button" className="plain" disabled={!allHolidays.length} onClick={() => { setProposals((all) => [...all, ...allHolidays]); setError(''); setClashes([]); }}>{say('Propose all closures')}</button>}
            </div>
            <ul className="days">
              {!holidays.length && <li className="none">{say('Holiday suggestions will appear here.')}</li>}
              {holidays.map((row) => {
                const state = holidaySuggestionState(row, draft.exceptions, proposals, draft.weekdays);
                const fixed = state.opened || state.closedAdded || state.alreadyClosed || state.appliedPending;
                return (
                  <li key={row.date}>
                    <span><strong>{date(row.date)}</strong> {row.label}</span>
                    <button type="button" className="plain" aria-pressed={state.proposed} disabled={fixed} onClick={() => {
                      setProposals((all) => (state.proposed ? all.filter((item) => item.date !== row.date) : [...all, { date: row.date, label: row.label.slice(0, 120) }]));
                      setError('');
                      setClashes([]);
                    }}>{say(state.opened ? 'Opened' : state.closedAdded ? 'Added' : state.alreadyClosed ? 'Already closed' : state.proposed ? 'Proposed' : 'Propose closure')}</button>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
      {error && <p className="note is-wrong" role="alert">{say(formatCalendarMessage(error, t.numberLocale))}</p>}
      {draft.enabled && !stopping && <Conflicts t={t} review={review} calendar={calendar} resolutions={resolutions} update={(patch) => { update(patch); if (patch.operating_calendar) setDraft((current) => ({ ...current, ...patch.operating_calendar })); setError(''); setClashes([]); }} />}
      {(unapplied || applied) && !stopping && (
        <div className="calendar-foot">
          <p role="status">{unapplied ? <><strong>{say('Changes ready to apply')}</strong> {say('Your preview updates after applying.')}</> : <>{date(calendar!.start)} – {date(calendar!.end)} · {fmtNumber(review?.closed_count || 0, 0, 0, t.numberLocale)} {say('closed item-days ·')} {fmtNumber(review?.conflict_count || 0, 0, 0, t.numberLocale)} {say('conflicts')}</>}</p>
          {unapplied && <button type="button" className="btn dark small" disabled={busy} onClick={apply}>{say('Apply calendar')}</button>}
          {unapplied && <button type="button" className="plain" disabled={busy} onClick={discard}>{say('Discard changes')}</button>}
        </div>
      )}
    </div>
  );
}

/** Sales recorded on a day the calendar closes: keep them, or confirm the closure. */
function Conflicts({ t, review, calendar, resolutions, update }: { t: Translator; review: PreviewReview | null; calendar: OperatingCalendar | undefined; resolutions: CalendarSalesResolutions; update: (patch: Partial<Preparation>) => void }) {
  const say = t.dialog;
  const ask = useQuestion();
  const conflicts = groupCalendarConflicts(review);
  const resolve = async (group: ConflictGroup, resolution: ConflictResolution) => {
    if (resolution === 'closed' && !(await ask(say('Confirm this closure and set the affected prepared sales to 0? Original values will remain unchanged.')))) return;
    update(calendarConflictResolutionPatch(calendar, resolutions, group, resolution));
  };
  const resolveAll = async (resolution: ConflictResolution) => {
    if (resolution === 'closed' && !(await ask(say('Confirm all closures and set the affected prepared sales to 0? Original values will remain unchanged.')))) return;
    update(calendarConflictBulkResolutionPatch(calendar || {}, resolutions, conflicts.dates, resolution));
  };
  const n = (value: number) => fmtNumber(value, 0, 0, t.numberLocale);
  return (
    <>
      {!!conflicts.dates.length && (
        <section className="callout is-wrong" aria-label={say('Calendar conflicts')}>
          <p role="alert"><strong>{say('Recorded sales found on proposed closed dates:')} {n(conflicts.dates.length)} {say(conflicts.dates.length === 1 ? 'date' : 'dates')} · {n(conflicts.itemCount)} {say(conflicts.itemCount === 1 ? 'ID' : 'IDs')}</strong></p>
          <p>{say('No prepared values have been changed. Keep the recorded sales (recommended), or explicitly confirm that the affected prepared values should be 0.')}</p>
          <div className="acts"><button type="button" className="btn dark small" onClick={() => resolveAll('open')}>{say('Keep records (recommended)')}</button><button type="button" className="plain" onClick={() => resolveAll('closed')}>{say('Confirm closed')}</button></div>
          {conflicts.dates.map((group) => {
            const holiday = calendarConflictDateLabel(calendar?.exceptions, group.date);
            return (
              <details key={group.date} className="more" open={conflicts.dates.length === 1}>
                <summary>{holiday ? `${say(holiday)} · ` : ''}{formatForecastDate(group.date, t.numberLocale)} · {n(group.ids.length)} {say(group.ids.length === 1 ? 'ID' : 'IDs')}</summary>
                <Figures label={formatForecastDate(group.date, t.numberLocale)}>
                  <thead><tr><th scope="col">{say('Item ID')}</th><th scope="col" className="num">{say('Original')}</th></tr></thead>
                  <tbody>{group.items.map((item) => <tr key={item.id}><th scope="row">{item.id}</th><td className="num">{item.original == null ? '—' : fmtNumber(item.original, 0, 2, t.numberLocale)}</td></tr>)}</tbody>
                </Figures>
                <div className="acts"><button type="button" className="btn line small" onClick={() => resolve(group, 'open')}>{say('Keep records (recommended)')}</button><button type="button" className="plain" onClick={() => resolve(group, 'closed')}>{say('Confirm closed')}</button></div>
              </details>
            );
          })}
        </section>
      )}
      {conflicts.otherErrors.map((message, index) => <p key={index} className="note is-wrong" role="alert">{say(formatCalendarMessage(message, t.numberLocale))}</p>)}
    </>
  );
}
