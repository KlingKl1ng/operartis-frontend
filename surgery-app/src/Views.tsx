// The views of a plan: Schedule, Waiting list, Changes, Beds, Surgeons and Rules.
import { useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowDown, ArrowLeftRight, ArrowUp, CheckCircle2, Lock, Move, Plus, Search, Star, Users } from 'lucide-react';
import type { TextKey, Translator } from './i18n';
import { addDays, atLimit, bestOption, clock, nameOf, planningDates, scheduleOf, surgeonLimits, surgeonRows, urgencyColour, urgencyRanks, waitingRows, wardTarget, weekday, type SessionBlock } from './model';
import type { BedDay, Change, Checked, CostParts, Finding, Issue, MoveOption, MoveOptions, Placement, PlannedCase, Scenario, Validation } from './types';

/** A rule by its code, in the short words of the waiting list where there are some. */
const ruleName = (code: string, t: Translator) => t.maybe(`reason_${code}`, t.maybe(`breach_${code}`, code));
const signed = (value: number, t: Translator) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${t.n(Math.abs(value))}`;
/** A case being moved by hand: every session says whether it is open for the case. ``options`` is null while the server checks. */
export interface MoveState { caseId: string; options: MoveOptions | null; onPlace: (place: MoveOption) => void; onCancel: () => void }

const hours = (minutes: number, t: Translator) => t.n(minutes / 60, 1);

function DayHead({ date, scenario, closed, t }: { date: string; scenario: Scenario; closed?: boolean; t: Translator }) {
  const frozen = date < addFrozen(scenario);
  const holiday = scenario.holidays.includes(date);
  return (
    <th className={`sgs-day ${weekday(date) >= 5 ? 'is-weekend' : ''} ${holiday ? 'is-holiday' : ''} ${frozen ? 'is-frozen' : ''} ${closed ? 'is-closed' : ''}`}
      title={[holiday && t('holiday'), frozen && t('frozenDay')].filter(Boolean).join(' · ') || undefined}>
      <small>{t.day(date, { weekday: 'short' })}</small>
      <span>{t.day(date, { day: 'numeric' })}</span>
    </th>
  );
}
/** The first day after the frozen ones. */
const addFrozen = (scenario: Scenario) => addDays(scenario.start_date, scenario.planning.freeze_days);

function Waiting({ check, t }: { check: Validation | null; t: Translator }) {
  return <p className="sgs-none">{t(check && !check.valid ? 'fixInputFirst' : 'statusChecking')}</p>;
}

// ---------------- Schedule ----------------

export function ScheduleView({ scenario, checked, check, breaches, move, dark, onCase, t }: {
  scenario: Scenario; checked: Checked | null; check: Validation | null; breaches: Set<string>; move: MoveState | null; dark: boolean; onCase: (caseId: string) => void; t: Translator;
}) {
  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [surgeon, setSurgeon] = useState('');
  const dates = useMemo(() => planningDates(scenario), [scenario]);
  const schedule = useMemo(() => (checked ? scheduleOf(checked) : null), [checked]);
  const rank = useMemo(() => urgencyRanks(scenario), [scenario]);
  const surgeons = useMemo(() => new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const specialties = useMemo(() => new Map(scenario.specialties.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const urgencies = scenario.urgency_classes;
  const words = query.trim().toLowerCase();
  const filtering = Boolean(words || specialty || surgeon);
  const matches = (item: PlannedCase) => (!specialty || item.specialty_id === specialty) && (!surgeon || item.surgeon_id === surgeon)
    && (!words || `${item.case_id} ${item.procedure ?? ''} ${surgeons.get(item.surgeon_id) ?? ''}`.toLowerCase().includes(words));
  const anyLate = Boolean(checked?.assignments.some((item) => item.late));
  const anyKept = Boolean(checked?.assignments.some((item) => item.kept));
  const anyMoved = Boolean(checked?.assignments.some((item) => item.moved));
  // Moving a case by hand: what the server says about each session.
  const optionOf = useMemo(() => new Map((move?.options?.options ?? []).map((item) => [`${item.date}|${item.room_id}|${item.session_id}`, item])), [move?.options]);
  const best = useMemo(() => (move?.options ? bestOption(move.options.options) : null), [move?.options]);
  const openCount = move?.options ? move.options.options.filter((item) => !item.current && !item.blockers.length).length : 0;

  const target = (option: MoveOption) => {
    if (option.current) return <span className="sgs-target is-here">{t('hereNow')}</span>;
    if (option.blockers.length) {
      return <span className="sgs-target is-closed" title={option.blockers.map((code) => ruleName(code, t)).join(' · ')}>{ruleName(option.blockers[0], t)}{option.blockers.length > 1 && ` +${option.blockers.length - 1}`}</span>;
    }
    return (
      <button type="button" className={`sgs-target is-open ${option === best ? 'is-best' : ''}`} title={`${option === best ? `${t('bestFit')} · ` : ''}${t('costChangeTitle')}`} onClick={() => move?.onPlace(option)}>
        {option === best ? <Star size={10} /> : <Plus size={10} />}<span>{t('placeHere')}</span><b>{signed(option.cost_change, t)}</b>
      </button>
    );
  };

  const session = (block: SessionBlock, several: boolean) => {
    const { load } = block;
    const share = load.capacity ? load.load_minutes / load.capacity : 0;
    const over = load.overtime_minutes > 0;
    const option = move ? optionOf.get(`${load.date}|${load.room_id}|${load.session_id}`) : undefined;
    return (
      <div key={load.session_id} className={`sgs-session ${over ? 'is-over' : ''} ${option ? (option.current ? 'is-here' : option.blockers.length ? 'is-blocked' : 'is-open') : ''}`}>
        <div className="sgs-session-head" title={t('sessionTitle', clock(load.start), clock(load.end), t.n(load.load_minutes), t.n(load.capacity))}>
          <span>{several ? `${clock(load.start)}–${clock(load.end)}` : clock(load.start)}</span>
          <b>{t.n(100 * share)} %</b>
        </div>
        <div className="sgs-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, 100 * share)}%` }} /></div>
        {option && target(option)}
        {block.cases.map((item) => (
          <button
            key={item.case_id} type="button"
            className={`sgs-case ${filtering && !matches(item) ? 'is-dim' : ''} ${breaches.has(item.case_id) ? 'is-broken' : ''} ${move?.caseId === item.case_id ? 'is-moving' : ''}`}
            style={{ ...urgencyColour(rank(item.urgency_id), urgencies.length, dark), minHeight: Math.max(18, Math.round(item.minutes * 0.2)) }}
            title={[item.procedure, surgeons.get(item.surgeon_id), t('minutesShort', t.n(item.minutes)), nameOf(urgencies[rank(item.urgency_id)], item.urgency_id),
              breaches.has(item.case_id) && t('breaksRule'), item.late && t('afterDueDate'), item.kept && t('dateKept'), item.moved && t('dateChanged')].filter(Boolean).join(' · ')}
            onClick={() => !move && onCase(item.case_id)}
          >
            {item.kept && <Lock size={9} />}
            {item.moved && <ArrowLeftRight size={9} />}
            <span>{item.case_id}</span>
            <small>{item.minutes}</small>
            {item.late && <i className="sgs-late" />}
          </button>
        ))}
      </div>
    );
  };

  return (
    <section className="ops-card sgs-list">
      <header>
        <label className="sgs-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchCase')} aria-label={t('searchCase')} /></label>
        {scenario.specialties.length > 1 && (
          <select className="ops-select sgs-filter" value={specialty} onChange={(event) => setSpecialty(event.target.value)} aria-label={t('colSpecialty')}>
            <option value="">{t('allSpecialties')}</option>
            {scenario.specialties.map((item) => <option key={item.id} value={item.id}>{nameOf(item, item.id)}</option>)}
          </select>
        )}
        <select className="ops-select sgs-filter" value={surgeon} onChange={(event) => setSurgeon(event.target.value)} aria-label={t('colSurgeon')}>
          <option value="">{t('allSurgeons')}</option>
          {scenario.surgeons.map((item) => <option key={item.id} value={item.id}>{nameOf(item, item.id)}</option>)}
        </select>
        <div className="sgs-legend" aria-label={t('legend')}>
          {urgencies.map((item, index) => <span key={item.id}><i style={{ background: urgencyColour(index, urgencies.length, dark).background }} />{nameOf(item, item.id)}</span>)}
          {anyKept && <span><Lock size={11} />{t('dateKept')}</span>}
          {anyMoved && <span><ArrowLeftRight size={11} />{t('dateChanged')}</span>}
          {breaches.size > 0 && <span><i className="is-broken" />{t('breaksRule')}</span>}
          {anyLate && <span><i className="sgs-late" />{t('afterDueDate')}</span>}
          {scenario.planning.freeze_days > 0 && <span><i className="is-frozen" />{t('frozenDays')}</span>}
        </div>
      </header>
      {move && (
        <div className="sgs-moving" role="status">
          <Move size={15} />
          <span><strong>{t('movingTitle', move.caseId)}</strong><small>{!move.options ? t('movingLoading') : openCount === 1 ? t('movingOpenOne') : openCount ? t('movingOpen', t.n(openCount)) : t('movingNone')}</small></span>
          <button type="button" className="sgs-button" onClick={move.onCancel}>{t('cancel')}</button>
        </div>
      )}
      {!schedule ? <Waiting check={check} t={t} /> : (
        <div className="sgs-grid-scroll ops-scroller">
          <table className={`sgs-schedule ${move ? 'is-moving' : ''}`}>
            <thead>
              <tr>
                <th className="sgs-room-head">{t('colRoom')}</th>
                {dates.map((date) => <DayHead key={date} date={date} scenario={scenario} closed={!schedule.openDays.has(date)} t={t} />)}
              </tr>
            </thead>
            <tbody>
              {scenario.rooms.map((room) => (
                <tr key={room.id}>
                  <th className="sgs-room">
                    <strong>{nameOf(room, room.id)}</strong>
                    <small>{room.specialty_ids.length ? room.specialty_ids.map((id) => specialties.get(id) ?? id).join(', ') : t('everySpecialty')}</small>
                  </th>
                  {dates.map((date) => {
                    const blocks = schedule.cells.get(`${date}|${room.id}`);
                    return (
                      <td key={date} className={`sgs-slot ${blocks ? '' : 'is-closed'} ${weekday(date) >= 5 ? 'is-weekend' : ''}`}>
                        {blocks?.map((block) => session(block, blocks.length > 1))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------- Waiting list ----------------

type WaitingSort = 'urgency' | 'due' | 'minutes' | 'case';

export function WaitingView({ scenario, checked, planned, check, dark, onCase, t }: {
  scenario: Scenario; checked: Checked | null; planned: boolean; check: Validation | null; dark: boolean; onCase: (caseId: string) => void; t: Translator;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: WaitingSort; down: boolean }>({ key: 'urgency', down: false });
  const rows = useMemo(() => waitingRows(scenario, checked), [scenario, checked]);
  const surgeons = useMemo(() => new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const specialties = useMemo(() => new Map(scenario.specialties.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const words = query.trim().toLowerCase();
  const shown = useMemo(() => {
    const list = rows.filter((row) => !words || `${row.case.id} ${row.case.procedure ?? ''} ${surgeons.get(row.case.surgeon_id) ?? ''}`.toLowerCase().includes(words));
    // Urgency is the order the rows come in; the other columns sort on top of it.
    const by: Record<WaitingSort, (a: typeof rows[number], b: typeof rows[number]) => number> = {
      urgency: () => 0,
      due: (a, b) => (a.case.due_date ?? '9999').localeCompare(b.case.due_date ?? '9999'),
      minutes: (a, b) => a.case.minutes - b.case.minutes,
      case: (a, b) => a.case.id.localeCompare(b.case.id),
    };
    const sorted = [...list].sort(by[sort.key]);
    return sort.down ? sorted.reverse() : sorted;
  }, [rows, words, sort, surgeons]);

  const head = (key: WaitingSort, text: TextKey, number = false) => (
    <th className={number ? 'is-number' : ''}>
      <button type="button" className={`sgs-sort ${sort.key === key ? 'is-active' : ''}`} onClick={() => setSort({ key, down: sort.key === key ? !sort.down : false })}>
        {t(text)}{sort.key === key && (sort.down ? <ArrowDown size={11} /> : <ArrowUp size={11} />)}
      </button>
    </th>
  );
  const reason = (row: typeof rows[number]): ReactNode => {
    if (!planned || !row.known) return <span>{t('notPlannedYet')}</span>;
    if (row.possible === 0) return <span className="is-bad">{t('reasonNoSession')}</span>;
    if (row.free > 0) return <span>{t('reasonCostsMore', t.n(row.free))}</span>;
    return row.reasons.slice(0, 3).map(([code, sessions]) => <span key={code} title={t('reasonSessions', t.n(sessions), t.n(row.possible))}>{t.maybe(`reason_${code}`, code)} <b>{t.n(sessions)}</b></span>);
  };

  if (!checked) return <section className="ops-card sgs-list"><Waiting check={check} t={t} /></section>;
  return (
    <section className="ops-card sgs-list">
      <header>
        <h2>{planned ? t('waitingCount', t.n(rows.length)) : t('notPlannedCount', t.n(rows.length))}</h2>
        <label className="sgs-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchCase')} aria-label={t('searchCase')} /></label>
      </header>
      {planned && rows.length > 0 && <p className="sgs-note">{t('waitingNote')}</p>}
      {!rows.length ? <p className="sgs-none is-good"><CheckCircle2 size={15} />{t('waitingNone')}</p> : (
        <div className="sgs-table-scroll">
          <table className="sgs-table">
            <thead>
              <tr>
                {head('case', 'colCase')}{head('urgency', 'colUrgency')}<th>{t('colProcedure')}</th><th>{t('colSpecialty')}</th><th>{t('colSurgeon')}</th>
                {head('minutes', 'colMinutes', true)}{head('due', 'colDue')}<th>{t('colWhy')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const urgency = scenario.urgency_classes[row.rank];
                return (
                  <tr key={row.case.id}>
                    <td><button type="button" className="sgs-link sgs-mono" onClick={() => onCase(row.case.id)}>{row.case.id}</button></td>
                    <td><span className="sgs-urgency" style={urgencyColour(row.rank, scenario.urgency_classes.length, dark)}>{nameOf(urgency, urgency.id)}</span></td>
                    <td>{row.case.procedure ?? '–'}</td>
                    <td>{row.case.specialty_id ? specialties.get(row.case.specialty_id) ?? row.case.specialty_id : '–'}</td>
                    <td>{surgeons.get(row.case.surgeon_id) ?? row.case.surgeon_id}</td>
                    <td className="is-number">{t.n(row.case.minutes)}</td>
                    <td>{row.case.due_date ? t.day(row.case.due_date, { day: 'numeric', month: 'short' }) : '–'}</td>
                    <td><div className="sgs-reasons">{reason(row)}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------- Changes ----------------

const KIND_TONE: Record<Change['kind'], string> = { dropped: 'is-bad', day: 'is-warn', room: '', session: '', new: '' };

export function ChangesView({ scenario, checked, check, dark, onCase, t }: {
  scenario: Scenario; checked: Checked | null; check: Validation | null; dark: boolean; onCase: (caseId: string) => void; t: Translator;
}) {
  const [tab, setTab] = useState<'changed' | 'fresh'>('changed');
  const [query, setQuery] = useState('');
  const rank = useMemo(() => urgencyRanks(scenario), [scenario]);
  const surgeons = useMemo(() => new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  const rooms = useMemo(() => new Map(scenario.rooms.map((item) => [item.id, nameOf(item, item.id)])), [scenario]);
  // A session is named only for a room that has more than one a day.
  const several = useMemo(() => {
    const ids = new Map<string, Set<string>>();
    for (const item of scenario.sessions) ids.set(item.room_id, (ids.get(item.room_id) ?? new Set<string>()).add(item.session_id));
    return new Set([...ids].filter(([, sessions]) => sessions.size > 1).map(([room]) => room));
  }, [scenario]);
  if (!checked) return <section className="ops-card sgs-list"><Waiting check={check} t={t} /></section>;
  const changed = checked.changes.filter((row) => row.kind !== 'new');
  const fresh = checked.changes.filter((row) => row.kind === 'new');
  const words = query.trim().toLowerCase();
  const rows = (tab === 'changed' ? changed : fresh).filter((row) => !words || `${row.case_id} ${row.procedure ?? ''} ${surgeons.get(row.surgeon_id) ?? ''}`.toLowerCase().includes(words));
  const anyGiven = scenario.cases.some((item) => item.planned);
  const place = (value: Placement | null) => (value === null ? <span className="sgs-muted">{t('toWaitingList')}</span> : (
    <span className="sgs-place"><strong>{t.day(value.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong><small>{rooms.get(value.room_id) ?? value.room_id}{several.has(value.room_id) ? ` · ${value.session_id}` : ''}</small></span>
  ));
  const days = (value: number | null) => (value === null ? '–' : value > 0 ? `+${t.n(value)}` : value < 0 ? `−${t.n(-value)}` : '0');
  const empty = tab === 'fresh' ? t('changesFreshNone') : anyGiven ? t('changesNone') : t('changesNoneGiven');
  return (
    <section className="ops-card sgs-list">
      <header>
        <h2>{t('changesCount', t.n(changed.length))}</h2>
        <div className="sgs-seg" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'changed'} className={tab === 'changed' ? 'is-active' : ''} onClick={() => setTab('changed')}>{t('changesTabChanged')}<em>{t.n(changed.length)}</em></button>
          <button type="button" role="tab" aria-selected={tab === 'fresh'} className={tab === 'fresh' ? 'is-active' : ''} onClick={() => setTab('fresh')}>{t('changesTabFresh')}<em>{t.n(fresh.length)}</em></button>
        </div>
        <label className="sgs-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchCase')} aria-label={t('searchCase')} /></label>
      </header>
      {(tab === 'changed' ? changed : fresh).length > 0 && <p className="sgs-note">{t(tab === 'changed' ? 'changesNote' : 'changesFreshNote')}</p>}
      {!rows.length ? <p className={`sgs-none ${tab === 'changed' && anyGiven && !words ? 'is-good' : ''}`}>{tab === 'changed' && anyGiven && !words && <CheckCircle2 size={15} />}{empty}</p> : (
        <div className="sgs-table-scroll">
          <table className="sgs-table">
            <thead>
              <tr>
                <th>{t('colCase')}</th><th>{t('colChange')}</th>
                {tab === 'changed' && <th>{t('colGiven')}</th>}
                <th>{t('colNew')}</th>
                {tab === 'changed' && <th className="is-number">{t('colDays')}</th>}
                <th>{t('colUrgency')}</th><th>{t('colSurgeon')}</th><th>{t('colProcedure')}</th>
                {tab === 'changed' && <th>{t('colWhyMoved')}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const urgency = scenario.urgency_classes[rank(row.urgency_id)];
                return (
                  <tr key={row.case_id}>
                    <td><button type="button" className="sgs-link sgs-mono" onClick={() => onCase(row.case_id)}>{row.case_id}</button></td>
                    <td><span className={`ops-pill sgs-pill ${KIND_TONE[row.kind]}`}>{t(`change_${row.kind}` as TextKey)}</span></td>
                    {tab === 'changed' && <td>{place(row.from)}</td>}
                    <td>{place(row.to)}</td>
                    {tab === 'changed' && <td className="is-number">{days(row.days)}</td>}
                    <td><span className="sgs-urgency" style={urgencyColour(rank(row.urgency_id), scenario.urgency_classes.length, dark)}>{nameOf(urgency, urgency.id)}</span></td>
                    <td>{surgeons.get(row.surgeon_id) ?? row.surgeon_id}</td>
                    <td>{row.procedure ?? '–'}</td>
                    {tab === 'changed' && <td>{row.reason ? ruleName(row.reason, t) : <span className="sgs-muted">{t('whyBetter')}</span>}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------- Beds ----------------

interface BedColumn { date: string; used: number; free: number | null; target: number | null }

function BedChart({ title, columns, scenario, t }: { title: string; columns: BedColumn[]; scenario: Scenario; t: Translator }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = Math.max(1, ...columns.map((item) => Math.max(item.used, item.free ?? 0)));
  const height = (value: number) => `${(100 * value) / top}%`;
  const tone = (item: BedColumn) => (item.free !== null && item.used > item.free ? 'is-bad' : item.target !== null && item.used > item.target ? 'is-warn' : '');
  const limited = columns.some((item) => item.free !== null);
  const withTarget = columns.some((item) => item.target !== null);
  const at = hover === null ? null : columns[hover];
  return (
    <section className="ops-card sgs-panel">
      <header className="sgs-chart-head">
        <h2>{title}</h2>
        <div className="sgs-legend">
          <span><i className="is-used" />{t('bedsUsed')}</span>
          {limited && <span><i className="is-line" />{t('bedsFree')}</span>}
          {withTarget && <><span><i className="is-target" />{t('bedsTarget')}</span><span><i className="is-used is-warn" />{t('bedsAboveTarget')}</span></>}
        </div>
      </header>
      {!limited && <p className="sgs-muted">{t('bedsNoLimit')}</p>}
      <div className="sgs-chart" onMouseLeave={() => setHover(null)}>
        <div className="sgs-chart-axis"><span>{t.n(top)}</span><span>0</span></div>
        <div className="sgs-chart-plot" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
          {columns.map((item, index) => (
            <div key={item.date} className={`sgs-chart-column ${hover === index ? 'is-hover' : ''} ${weekday(item.date) >= 5 ? 'is-weekend' : ''}`} onMouseEnter={() => setHover(index)}>
              <div className="sgs-chart-bars">
                <i className={`sgs-chart-bar ${tone(item)}`} style={{ height: height(item.used) }} />
                {item.free !== null && <i className="sgs-chart-line" style={{ bottom: height(item.free) }} />}
                {item.target !== null && <i className="sgs-chart-line is-target" style={{ bottom: height(item.target) }} />}
              </div>
              <small>{t.day(item.date, { day: 'numeric' })}</small>
            </div>
          ))}
        </div>
        {at && (
          <div className="sgs-chart-tip" style={hover! < columns.length / 2 ? { left: `calc(28px + ${(100 * (hover! + 1)) / columns.length}% - ${(28 * (hover! + 1)) / columns.length}px)` } : { right: `calc(${(100 * (columns.length - hover!)) / columns.length}% - ${(28 * (columns.length - hover!)) / columns.length}px)` }}>
            <strong>{t.day(at.date, { weekday: 'short', day: 'numeric', month: 'short' })}{scenario.holidays.includes(at.date) ? ` · ${t('holiday')}` : ''}</strong>
            <span>{t('bedsUsed')}: <b>{t.n(at.used)}</b></span>
            {at.free !== null && <span>{t('bedsFree')}: <b>{t.n(at.free)}</b></span>}
            {at.target !== null && <span>{t('bedsTarget')}: <b>{t.n(at.target, 1)}</b></span>}
          </div>
        )}
      </div>
    </section>
  );
}

export function BedsView({ scenario, checked, check, t }: { scenario: Scenario; checked: Checked | null; check: Validation | null; t: Translator }) {
  if (!checked) return <section className="ops-card sgs-list"><Waiting check={check} t={t} /></section>;
  const days = checked.verification.beds;
  const state = (day: BedDay) => {
    const target = wardTarget(day, scenario);
    if ((day.icu_free !== null && day.icu_used > day.icu_free) || (day.ward_free !== null && day.ward_used > day.ward_free)) return <span className="ops-pill sgs-pill is-bad">{t('bedsOver')}</span>;
    if (day.icu_free !== null && day.icu_used === day.icu_free && day.icu_used > 0) return <span className="ops-pill sgs-pill is-warn">{t('bedsIcuFull')}</span>;
    if (target !== null && day.ward_used > target) return <span className="ops-pill sgs-pill is-warn">{t('bedsAboveTarget')}</span>;
    return null;
  };
  return (
    <div className="sgs-beds">
      <BedChart title={t('bedsIcu')} scenario={scenario} t={t} columns={days.map((day) => ({ date: day.date, used: day.icu_used, free: day.icu_free, target: null }))} />
      <BedChart title={t('bedsWard')} scenario={scenario} t={t} columns={days.map((day) => ({ date: day.date, used: day.ward_used, free: day.ward_free, target: wardTarget(day, scenario) }))} />
      <section className="ops-card sgs-list is-wide">
        <header><h2>{t('bedsTable')}</h2></header>
        <p className="sgs-note">{t('bedsNote')}</p>
        <div className="sgs-table-scroll">
          <table className="sgs-table">
            <thead><tr><th>{t('colNight')}</th><th className="is-number">{t('bedsIcu')}</th><th className="is-number">{t('bedsIcuFree')}</th><th className="is-number">{t('bedsWard')}</th><th className="is-number">{t('bedsWardFree')}</th><th className="is-number">{t('bedsTarget')}</th><th /></tr></thead>
            <tbody>
              {days.map((day) => {
                const target = wardTarget(day, scenario);
                return (
                  <tr key={day.date}>
                    <td>{t.day(day.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                    <td className="is-number">{t.n(day.icu_used)}</td><td className="is-number">{day.icu_free === null ? '–' : t.n(day.icu_free)}</td>
                    <td className="is-number">{t.n(day.ward_used)}</td><td className="is-number">{day.ward_free === null ? '–' : t.n(day.ward_free)}</td>
                    <td className="is-number">{target === null ? '–' : t.n(target, 1)}</td>
                    <td>{state(day)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ---------------- Surgeons ----------------

export function SurgeonsView({ scenario, checked, check, t }: { scenario: Scenario; checked: Checked | null; check: Validation | null; t: Translator }) {
  const dates = useMemo(() => planningDates(scenario), [scenario]);
  const rows = useMemo(() => surgeonRows(scenario, checked), [scenario, checked]);
  const limit = useMemo(() => surgeonLimits(scenario), [scenario]);
  if (!checked) return <section className="ops-card sgs-list"><Waiting check={check} t={t} /></section>;
  const twoRooms = checked.verification.surgeons.some((item) => item.two_rooms_at_once);
  const link = scenario.roster?.first_day ? scenario.roster : null;
  const short = (iso: string) => t.day(iso, { day: 'numeric', month: 'short' });
  return (
    <section className="ops-card sgs-list">
      <header>
        <h2>{t('surgeonsTitle')}</h2>
        <div className="sgs-legend">
          <span><i className="is-load" />{t('surgeonsShare')}</span>
          <span><i className="is-full" />{t('surgeonsAtLimit')}</span>
          <span><i className="is-off" />{t('surgeonsOff')}</span>
          {twoRooms && <span><i className="is-two" />{t('surgeonsTwoRooms')}</span>}
        </div>
      </header>
      {link && <p className="sgs-list-note"><Users size={13} />{t('surgeonsRoster', short(link.first_day!), short(link.last_day!), link.name)}</p>}
      <div className="sgs-grid-scroll ops-scroller">
        <table className="sgs-schedule sgs-surgeons">
          <thead>
            <tr>
              <th className="sgs-room-head">{t('colSurgeon')}</th>
              {dates.map((date) => <DayHead key={date} date={date} scenario={scenario} t={t} />)}
              <th className="sgs-total-head">{t('colCases')}</th><th className="sgs-total-head">{t('colHours')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th className="sgs-room"><strong>{row.name}</strong><small>{row.id}{link?.unmatched.includes(row.id) && <em> · {t('surgeonNotInRoster')}</em>}</small></th>
                {dates.map((date) => {
                  const load = row.days.get(date);
                  const most = load?.limit ?? limit(row.id, date);
                  const share = load && most > 0 ? Math.min(1, load.minutes / most) : 0;
                  return (
                    <td key={date} className={`sgs-hours ${most === 0 ? 'is-off' : ''} ${load && most > 0 && load.minutes >= most ? 'is-full' : ''} ${weekday(date) >= 5 ? 'is-weekend' : ''}`}
                      title={load ? `${t('surgeonCell', t.n(load.minutes), t.n(most))}${load.two_rooms_at_once ? ` · ${t('surgeonsTwoRooms')}` : ''}` : most === 0 ? t('surgeonsOff') : t('surgeonFree', t.n(most))}>
                      {load && load.minutes > 0 && <span style={{ ['--share' as string]: share }}>{hours(load.minutes, t)}{load.two_rooms_at_once && <i className="is-two" />}</span>}
                    </td>
                  );
                })}
                <td className="sgs-total">{t.n(row.cases)}</td><td className="sgs-total">{hours(row.minutes, t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {twoRooms && <p className="sgs-note is-foot">{t('surgeonsTwoRoomsNote')}</p>}
    </section>
  );
}

// ---------------- Rules ----------------

function FindingList({ findings, scenario, t }: { findings: Finding[]; scenario: Scenario; t: Translator }) {
  const rooms = new Map(scenario.rooms.map((item) => [item.id, nameOf(item, item.id)]));
  const surgeons = new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)]));
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) groups.set(finding.code, [...(groups.get(finding.code) ?? []), finding]);
  return (
    <ul className="sgs-findings">
      {[...groups].map(([code, items]) => (
        <li key={code}>
          <strong>{t.maybe(`breach_${code}`, code)} <em>{items.length}</em></strong>
          <ul>
            {items.slice(0, 20).map((item, index) => (
              <li key={index} title={item.message}>
                {[item.case_id, item.date && t.day(item.date, { day: 'numeric', month: 'short' }), item.room_id && (rooms.get(item.room_id) ?? item.room_id),
                  item.surgeon_id && (surgeons.get(item.surgeon_id) ?? item.surgeon_id)].filter(Boolean).join(' · ') || item.message}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function IssueList({ issues, t }: { issues: Issue[]; t: Translator }) {
  return (
    <ul className="sgs-issues">
      {issues.map((issue, index) => (
        <li key={index}><strong>{t.maybe(`issue_${issue.code}`, issue.code)}</strong><span>{issue.message}</span></li>
      ))}
    </ul>
  );
}

const COSTS: Array<[keyof CostParts, TextKey]> = [
  ['waiting', 'costWaiting'], ['late', 'costLate'], ['unscheduled', 'costUnscheduled'], ['overtime', 'costOvertime'], ['ward_over_target', 'costWard'], ['moved', 'costMoved'],
];

export function RulesView({ scenario, checked, planned, check, t }: {
  scenario: Scenario; checked: Checked | null; planned: boolean; check: Validation | null; t: Translator;
}) {
  // Before a plan exists the views show the dates already given; those are judged by the input check, not here.
  const result = planned ? checked : null;
  const verification = result?.verification;
  const limits = useMemo(() => (checked ? atLimit(scenario, checked) : null), [scenario, checked]);
  const broken = (...codes: string[]) => (verification ? verification.findings.filter((item) => codes.includes(item.code)).length : null);
  const range = (values: Array<number | null>) => {
    const known = values.filter((value): value is number => value !== null);
    if (!known.length) return t('noLimit');
    const low = Math.min(...known);
    const high = Math.max(...known);
    return low === high ? t.n(low) : `${t.n(low)}–${t.n(high)}`;
  };
  const beds = checked?.verification.beds ?? [];
  // Rows without a room are the hours in which a roster has nobody on duty, not a limit a planner would name.
  // Only rows that hold on a day of the period count: rows for an exact date win over rows for its weekday.
  const teams = planningDates(scenario).flatMap((date) => {
    const exact = scenario.team_limits.filter((item) => item.dates?.includes(date));
    return exact.length ? exact : scenario.team_limits.filter((item) => item.weekdays?.includes(weekday(date)));
  }).map((item) => item.rooms).filter((rooms) => rooms > 0 || !scenario.roster);
  const kept = result ? result.assignments.filter((item) => item.kept).length : null;
  // Each rule: what holds for this input, how many times the plan breaks it, and where the plan stands right at the limit.
  const rules: Array<{ name: TextKey; value: string; broken: number | null; near?: string | null }> = [
    { name: 'ruleRoomTime', value: t('ruleRoomTimeValue', t.n(scenario.planning.turnover_minutes), t.n(scenario.planning.safety_level, 2)), broken: broken('room_time', 'session_not_open'),
      near: result && limits ? (limits.sessions.length ? t('nearOvertime', t.n(limits.sessions.length)) : null) : null },
    { name: 'ruleFit', value: t('ruleFitValue', t.n(scenario.rooms.length), t.n(scenario.specialties.length)), broken: broken('specialty_not_allowed', 'equipment_missing', 'room_not_allowed') },
    { name: 'ruleReady', value: t('ruleReadyValue', t.n(scenario.cases.filter((item) => item.ready_date).length)), broken: broken('before_ready_date') },
    { name: 'ruleSurgeon', value: `${t('ruleSurgeonValue', t.n(scenario.surgeons.length))}${scenario.roster?.first_day ? ` · ${t('ruleFromRoster')}` : ''}`, broken: broken('surgeon_time', 'surgeon_unavailable'),
      near: result && limits ? (limits.surgeonDays.length ? t('nearSurgeon', t.n(limits.surgeonDays.length)) : null) : null },
    { name: 'ruleIcu', value: checked ? t('ruleBedsValue', range(beds.map((day) => day.icu_free))) : '–', broken: broken('icu_beds'),
      near: result && limits ? (limits.icuNights.length ? t('nearIcu', t.n(limits.icuNights.length)) : null) : null },
    { name: 'ruleWard', value: checked ? `${t('ruleBedsValue', range(beds.map((day) => day.ward_free)))} · ${t('ruleWardTarget', t.n(100 * scenario.planning.ward_target))}` : '–', broken: broken('ward_beds'),
      near: result && limits ? (limits.wardNights.length ? t('nearWard', t.n(limits.wardNights.length)) : null) : null },
    { name: 'ruleTeams', value: teams.length ? `${t('ruleTeamsValue', range(teams))}${scenario.roster?.first_day && scenario.roster.team.length ? ` · ${t('ruleFromRoster')}` : ''}` : t('noLimit'), broken: broken('team_limit') },
    { name: 'rulePublished', value: t('rulePublishedValue', t.n(scenario.planning.freeze_days), t.n(scenario.cases.filter((item) => item.locked).length)), broken: broken('locked_case_moved', 'unknown_case', 'case_planned_twice'),
      near: kept ? t('nearKept', t.n(kept)) : null },
  ];
  const cost = verification?.cost;
  return (
    <div className="sgs-rules">
      <section className="ops-card sgs-panel">
        <h2>{t('checkTitle')}</h2>
        {!verification ? <p className="sgs-muted">{t('checkBeforeRun')}</p>
          : verification.valid ? <p className="sgs-state is-good"><CheckCircle2 size={16} />{t('checkValid')}</p>
            : <><p className="sgs-state is-bad"><AlertTriangle size={16} />{t('checkBroken', verification.findings.length)}</p><FindingList findings={verification.findings} scenario={scenario} t={t} /></>}
        {result && result.released_locks.length > 0 && (
          <>
            <h3>{t('releasedTitle')}</h3>
            <p className="sgs-muted">{t('releasedText')}</p>
            <ul className="sgs-issues">
              {result.released_locks.map((item) => <li key={item.case_id}><strong>{item.case_id}</strong><span>{t.maybe(`reason_${item.reason}`, t.maybe(`breach_${item.reason}`, item.reason))}</span></li>)}
            </ul>
          </>
        )}
      </section>
      <section className="ops-card sgs-panel">
        <h2>{t('inputCheck')}</h2>
        {!check ? <p className="sgs-muted">{t('statusChecking')}</p> : (
          <>
            {!check.errors.length && <p className="sgs-state is-good"><CheckCircle2 size={16} />{t('inputFine')}</p>}
            {check.errors.length > 0 && <><h3 className="is-bad">{t('errorsTitle')}</h3><IssueList issues={check.errors} t={t} /></>}
            {check.warnings.length > 0 && <><h3>{t('warningsTitle')}</h3><IssueList issues={check.warnings} t={t} /></>}
          </>
        )}
      </section>
      <section className="ops-card sgs-panel is-wide">
        <h2>{t('rulesInForce')}</h2>
        <p className="sgs-muted">{t('rulesInForceHint')}</p>
        <div className="sgs-table-scroll">
          <table className="sgs-table">
            <thead><tr><th>{t('colRule')}</th><th>{t('colHolds')}</th><th>{t('colInPlan')}</th></tr></thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.name}>
                  <td><strong>{t(rule.name)}</strong></td>
                  <td className="sgs-rule-value">{rule.value}</td>
                  <td>
                    {rule.broken === null ? <span className="sgs-muted">–</span>
                      : rule.broken > 0 ? <span className="ops-pill sgs-pill is-bad">{t('ruleBroken', t.n(rule.broken))}</span>
                        : <span className="sgs-rule-ok"><CheckCircle2 size={13} />{t('ruleKept')}</span>}
                    {rule.near && <span className="sgs-rule-near">{rule.near}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {cost && (
        <section className="ops-card sgs-panel is-wide">
          <h2>{t('costTitle')}</h2>
          <p className="sgs-muted">{t('costHint')}</p>
          <div className="sgs-table-scroll">
            <table className="sgs-table">
              <thead><tr><th>{t('colCostPart')}</th><th className="is-number">{t('colPoints')}</th><th>{t('colShare')}</th></tr></thead>
              <tbody>
                {COSTS.map(([key, text]) => (
                  <tr key={key}>
                    <td>{t(text)}</td>
                    <td className="is-number">{t.n(cost[key])}</td>
                    <td><span className="sgs-share"><i style={{ width: `${cost.total > 0 ? (100 * cost[key]) / cost.total : 0}%` }} /></span></td>
                  </tr>
                ))}
                <tr className="sgs-total-row"><td><strong>{t('costTotal')}</strong></td><td className="is-number"><strong>{t.n(cost.total)}</strong></td><td /></tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
