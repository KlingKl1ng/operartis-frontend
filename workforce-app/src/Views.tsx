// The four views of a roster: Roster, Coverage, Fairness and Rules.
import { Fragment, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, CalendarX2, CheckCircle2, ExternalLink, Lock, Search } from 'lucide-react';
import type { TextKey, Translator } from './i18n';
import {
  absentDays, clock, coverageRows, coverageTone, fairnessRows, gapIndex, movedCells, personName, planningDates, rosterOf, shiftColour, shiftTimes,
  targetMinutes, weekday, wishState, type FairnessKey,
} from './model';
import type { Finding, Issue, Result, RuleSet, Scenario, Validation, Wish } from './types';

const hours = (minutes: number, t: Translator) => t.n(minutes / 60, minutes % 60 ? 1 : 0);

function DayHead({ date, holidays, t }: { date: string; holidays: Set<string>; t: Translator }) {
  const day = weekday(date);
  return (
    <th className={`wfs-day ${day >= 5 ? 'is-weekend' : ''} ${holidays.has(date) ? 'is-holiday' : ''}`} title={holidays.has(date) ? t('holiday') : undefined}>
      <small>{t.day(date, { weekday: 'short' })}</small>
      <span>{t.day(date, { day: 'numeric' })}</span>
    </th>
  );
}

// ---------------- Roster ----------------

export function RosterView({ scenario, result, dark, onCell, onAbsence, t }: {
  scenario: Scenario;
  result: Result | null;
  dark: boolean;
  /** Set when cells may be changed: a planned roster that matches the input. */
  onCell?: (staffId: string, date: string) => void;
  onAbsence?: () => void;
  t: Translator;
}) {
  const [query, setQuery] = useState('');
  const [ward, setWard] = useState('');
  const [skill, setSkill] = useState('');
  const dates = useMemo(() => planningDates(scenario), [scenario]);
  const holidays = useMemo(() => new Set(scenario.holidays), [scenario]);
  const absent = useMemo(() => absentDays(scenario), [scenario]);
  const unpaid = useMemo(() => absentDays(scenario, true), [scenario]);
  const grid = useMemo(() => rosterOf(scenario, result?.assignments ?? []), [scenario, result]);
  const wishes = useMemo(() => new Map(scenario.wishes.map((wish) => [`${wish.staff_id}|${wish.date}`, wish])), [scenario]);
  const locked = useMemo(() => new Map(scenario.fixed.map((day) => [`${day.staff_id}|${day.date}`, day])), [scenario]);
  const summaries = useMemo(() => new Map(result?.verification.staff.map((row) => [row.staff_id, row])), [result]);
  const shifts = useMemo(() => new Map(scenario.shifts.map((shift) => [shift.id, shift])), [scenario]);
  const wardNames = useMemo(() => new Map(scenario.wards.map((item) => [item.id, item.name])), [scenario]);
  const skillNames = useMemo(() => new Map(scenario.skills.map((item) => [item.id, item.name])), [scenario]);
  const moved = useMemo(() => movedCells(result), [result]);
  // Shifts on another ward than the person's home ward get a dashed outline; the legend names it only when the roster has one
  const lent = useMemo(() => {
    if (!result) return false;
    const home = new Map(scenario.staff.map((person) => [person.id, person.home_ward_id]));
    return result.assignments.some((assignment) => assignment.ward_id !== home.get(assignment.staff_id));
  }, [result, scenario.staff]);
  const breached = useMemo(() => new Set((result?.verification.breaches ?? []).filter((item) => item.staff_id && item.date).map((item) => `${item.staff_id}|${item.date}`)), [result]);

  const words = query.trim().toLowerCase();
  const people = scenario.staff.filter((person) => (!ward || person.home_ward_id === ward || person.other_ward_ids.includes(ward))
    && (!skill || person.skills.some((held) => held.skill_id === skill))
    && (!words || `${person.id} ${person.name ?? ''}`.toLowerCase().includes(words)));
  const wards = scenario.wards.filter((item) => people.some((person) => person.home_ward_id === item.id));

  const wishText = (wish: Wish, granted: boolean | null) => {
    const base = wish.kind === 'want' ? (wish.shift_id ? t('wishWantShift', wish.shift_id) : t('wishWant')) : (wish.shift_id ? t('wishAvoidShift', wish.shift_id) : t('wishAvoid'));
    return granted === null ? base : `${base} (${t(granted ? 'wishMet' : 'wishMissed')})`;
  };

  return (
    <section className="ops-card wfs-list">
      <header>
        <label className="wfs-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('search')} aria-label={t('search')} /></label>
        <select className="ops-select wfs-filter" value={ward} onChange={(event) => setWard(event.target.value)} aria-label={t('ward')}>
          <option value="">{t('allWards')}</option>
          {scenario.wards.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select className="ops-select wfs-filter" value={skill} onChange={(event) => setSkill(event.target.value)} aria-label={t('skill')}>
          <option value="">{t('allSkills')}</option>
          {scenario.skills.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <div className="wfs-legend" aria-label={t('legend')}>
          {scenario.shifts.map((shift) => <span key={shift.id} title={shiftTimes(shift)}><i style={{ background: shiftColour(scenario, shift.id, dark) }} />{shift.id} {shift.name}</span>)}
          <span><i className="is-absent" />{t('absent')}</span>
          <span><i className="is-wish" />{t('wishMark')}</span>
          {lent && <span title={t('legendOtherWardHint')}><i className="is-other-ward" />{t('legendOtherWard')}</span>}
          <span><Lock size={10} />{t('locked')}</span>
          {moved.size > 0 && <span><i className="is-moved" />{t('legendMoved')}</span>}
        </div>
        {onAbsence && <button type="button" className="wfs-button" onClick={onAbsence}><CalendarX2 size={15} />{t('absenceButton')}</button>}
      </header>
      {!result && <p className="wfs-note">{t('rosterBeforeRun')}</p>}
      {result && onCell && <p className="wfs-note">{t('rosterEditHint')}</p>}
      {!people.length ? <p className="wfs-none">{t('noPeople')}</p> : (
        <div className="wfs-grid-scroll ops-scroller">
          <table className="wfs-roster">
            <thead>
              <tr>
                <th className="wfs-person-head">{t('person')}</th>
                <th className="wfs-hours-head">{t('hours')}</th>
                {dates.map((date) => <DayHead key={date} date={date} holidays={holidays} t={t} />)}
              </tr>
            </thead>
            <tbody>
              {wards.map((item) => (
                <Fragment key={item.id}>
                  <tr className="wfs-group"><th colSpan={2}>{item.name}</th><td colSpan={dates.length} /></tr>
                  {people.filter((person) => person.home_ward_id === item.id).map((person) => {
                    const row = grid.get(person.id);
                    const summary = summaries.get(person.id);
                    const target = summary?.target_minutes ?? targetMinutes(scenario, person, unpaid);
                    const worked = summary?.worked_minutes;
                    const off = worked !== undefined ? worked - target : 0;
                    return (
                      <tr key={person.id}>
                        <th className="wfs-person">
                          <strong>{personName(person)}</strong>
                          <small>{person.skills.map((held) => skillNames.get(held.skill_id) ?? held.skill_id).join(', ')}</small>
                        </th>
                        <td className={`wfs-hours ${worked === undefined || Math.abs(off) < 60 * 8 ? '' : off > 0 ? 'is-over' : 'is-under'}`} title={`${t('colHours')} / ${t('colTarget')}`}>
                          {worked !== undefined ? <><b>{hours(worked, t)}</b>/{hours(target, t)}</> : hours(target, t)}
                        </td>
                        {dates.map((date) => {
                          const key = `${person.id}|${date}`;
                          const assignment = row?.get(date);
                          const wish = wishes.get(key);
                          const lock = locked.get(key);
                          const away = absent.has(key);
                          const granted = wish && result ? wishState(wish, assignment) : null;
                          const shift = assignment ? shifts.get(assignment.shift_id) : undefined;
                          const lines = [`${personName(person)} · ${t.day(date, { weekday: 'short', day: 'numeric', month: 'short' })}`];
                          if (assignment && shift) {
                            lines.push(`${shift.name} ${shiftTimes(shift)}`);
                            if (assignment.ward_id !== person.home_ward_id) lines.push(t('onWard', wardNames.get(assignment.ward_id) ?? assignment.ward_id));
                            lines.push(t('asSkill', skillNames.get(assignment.skill_id) ?? assignment.skill_id));
                          } else if (away) lines.push(t('absent'));
                          else if (result) lines.push(t('dayOff'));
                          if (holidays.has(date)) lines.push(t('holiday'));
                          if (wish) lines.push(wishText(wish, granted));
                          if (lock) lines.push(lock.shift_id ? t('locked') : t('lockedOff'));
                          if (moved.has(key)) lines.push(t('legendMoved'));
                          if (breached.has(key)) lines.push(t('cellBreach'));
                          const classes = ['wfs-cell', weekday(date) >= 5 ? 'is-weekend' : '', away ? 'is-absent' : '', assignment && assignment.ward_id !== person.home_ward_id ? 'is-away' : '',
                            moved.has(key) ? 'is-moved' : '', breached.has(key) ? 'is-breach' : '', onCell ? 'is-editable' : ''];
                          const open = onCell ? () => onCell(person.id, date) : undefined;
                          return (
                            <td key={date} className={classes.join(' ')} title={lines.join('\n')} onClick={open} tabIndex={onCell ? 0 : undefined}
                              role={onCell ? 'button' : undefined} aria-label={onCell ? lines.join(', ') : undefined}
                              onKeyDown={open ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } } : undefined}>
                              {assignment ? <span className="wfs-chip" style={{ background: shiftColour(scenario, assignment.shift_id, dark) }}>{assignment.shift_id}</span>
                                : away ? <span className="wfs-away">{t('absentShort')}</span> : null}
                              {wish && <i className={`wfs-wish ${granted === null ? '' : granted ? 'is-met' : 'is-missed'}`} />}
                              {lock && <Lock size={9} className="wfs-lock" />}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------- Coverage ----------------

export function CoverageView({ scenario, result, t }: { scenario: Scenario; result: Result | null; t: Translator }) {
  const dates = useMemo(() => planningDates(scenario), [scenario]);
  const holidays = useMemo(() => new Set(scenario.holidays), [scenario]);
  const rows = useMemo(() => coverageRows(result?.verification.coverage ?? []), [result]);
  const gaps = useMemo(() => gapIndex(result?.gaps ?? []), [result]);
  const name = useMemo(() => ({
    ward: new Map(scenario.wards.map((item) => [item.id, item.name])),
    shift: new Map(scenario.shifts.map((item) => [item.id, item.name])),
    skill: new Map(scenario.skills.map((item) => [item.id, item.name])),
  }), [scenario]);
  if (!result) return <section className="ops-card wfs-empty-view"><p>{t('coverageBeforeRun')}</p></section>;
  const tones: Array<[string, TextKey]> = [['short', 'toneShort'], ['below', 'toneBelow'], ['met', 'toneMet'], ['extra', 'toneExtra']];
  const reasons = ['absent', 'not_allowed', 'already_working', 'rest_or_hours', 'could_work'] as const;
  const openGaps = [...result.gaps].sort((a, b) => a.date.localeCompare(b.date) || b.missing - a.missing);

  return (
    <>
      <section className="ops-card wfs-list">
        <header>
          <h2>{t('coverageGrid')}</h2>
          <div className="wfs-legend">{tones.map(([tone, text]) => <span key={tone}><i className={`wfs-tone is-${tone}`} />{t(text)}</span>)}</div>
        </header>
        <div className="wfs-grid-scroll ops-scroller">
          <table className="wfs-roster wfs-coverage">
            <thead>
              <tr>
                <th className="wfs-person-head">{`${t('shift')} · ${t('skill')}`}</th>
                <th className="wfs-hours-head">{t('missing')}</th>
                {dates.map((date) => <DayHead key={date} date={date} holidays={holidays} t={t} />)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th className="wfs-person">
                    <strong title={`${name.shift.get(row.shift_id) ?? row.shift_id} · ${name.skill.get(row.skill_id) ?? row.skill_id}`}>{name.shift.get(row.shift_id) ?? row.shift_id} · {name.skill.get(row.skill_id) ?? row.skill_id}</strong>
                    <small>{name.ward.get(row.ward_id) ?? row.ward_id}</small>
                  </th>
                  <td className={`wfs-hours ${row.short ? 'is-bad' : ''}`}>{row.short ? t.n(row.short) : '–'}</td>
                  {dates.map((date) => {
                    const line = row.days.get(date);
                    const tone = coverageTone(line);
                    const gap = gaps.get(`${date}|${row.key}`);
                    const lines = line ? [t('coverageCell', line.planned, line.minimum, line.preferred)] : [];
                    if (gap) lines.push(...reasons.filter((reason) => gap.people[reason]).map((reason) => t(`reason_${reason}` as TextKey, gap.people[reason])));
                    return (
                      <td key={date} className={`wfs-cell ${weekday(date) >= 5 ? 'is-weekend' : ''}`} title={lines.join('\n') || undefined}>
                        {tone !== 'none' && line && <span className={`wfs-count is-${tone}`}>{line.planned}<small>/{line.minimum}</small></span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <BreakCover scenario={scenario} result={result} t={t} />
      <section className="ops-card wfs-list">
        <header><h2>{t('openShifts')}</h2></header>
        {!openGaps.length ? <p className="wfs-none is-good"><CheckCircle2 size={15} />{t('noOpenShifts')}</p> : (
          <div className="wfs-table-scroll">
            <table className="wfs-table">
              <thead><tr><th>{t('date')}</th><th>{t('ward')}</th><th>{t('shift')}</th><th>{t('skill')}</th><th className="is-number">{t('missing')}</th><th>{t('whyNobody')}</th></tr></thead>
              <tbody>
                {openGaps.map((gap) => (
                  <tr key={`${gap.date}|${gap.ward_id}|${gap.shift_id}|${gap.skill_id}`}>
                    <td>{t.day(gap.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                    <td>{name.ward.get(gap.ward_id) ?? gap.ward_id}</td>
                    <td>{name.shift.get(gap.shift_id) ?? gap.shift_id}</td>
                    <td>{name.skill.get(gap.skill_id) ?? gap.skill_id}</td>
                    <td className="is-number"><span className="ops-pill is-bad">{t('missingN', gap.missing)}</span></td>
                    <td className="wfs-reasons">{reasons.filter((reason) => gap.people[reason]).map((reason) => <span key={reason}>{t(`reason_${reason}` as TextKey, gap.people[reason])}</span>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function BreakCover({ scenario, result, t }: { scenario: Scenario; result: Result; t: Translator }) {
  const gaps = [...(result.verification.break_gaps ?? [])].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const name = (rows: Array<{ id: string; name: string }>, id: string) => rows.find((item) => item.id === id)?.name ?? id;
  const time = (minutes: number) => `${clock(minutes % 1440)}${minutes >= 1440 ? ' +1' : ''}`;
  return (
    <section className="ops-card wfs-list">
      <header><h2>{t('breakCover')}</h2>{gaps.length > 0 && <span className="ops-pill is-bad">{t('breakGapCount', t.n(gaps.length))}</span>}</header>
      <p className="wfs-note">{t('breakCoverHint')}</p>
      {!gaps.length ? <p className="wfs-none is-good"><CheckCircle2 size={15} />{t('breaksCovered')}</p> : (
        <div className="wfs-table-scroll">
          <table className="wfs-table">
            <thead><tr><th>{t('date')}</th><th>{t('time')}</th><th>{t('ward')}</th><th>{t('skill')}</th><th className="is-number">{t('present')}</th><th className="is-number">{t('required')}</th></tr></thead>
            <tbody>
              {gaps.map((gap) => (
                <tr key={`${gap.date}|${gap.ward_id}|${gap.skill_id}|${gap.shift_id}|${gap.start}`}>
                  <td>{t.day(gap.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                  <td>{time(gap.start)}–{time(gap.end)}</td>
                  <td>{name(scenario.wards, gap.ward_id)}</td>
                  <td>{name(scenario.skills, gap.skill_id)}</td>
                  <td className="is-number"><span className="ops-pill is-bad">{gap.present}</span></td>
                  <td className="is-number">{gap.required}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------- Fairness ----------------

export function FairnessView({ scenario, result, t }: { scenario: Scenario; result: Result | null; t: Translator }) {
  const [sort, setSort] = useState<{ key: FairnessKey; descending: boolean }>({ key: 'difference', descending: true });
  const unpaid = useMemo(() => absentDays(scenario, true), [scenario]);
  const wardNames = useMemo(() => new Map(scenario.wards.map((item) => [item.id, item.name])), [scenario]);
  const staff = useMemo(() => result?.verification.staff ?? scenario.staff.map((person) => ({
    staff_id: person.id, shifts: 0, worked_minutes: 0, target_minutes: targetMinutes(scenario, person, unpaid), nights: 0, weekends: 0, holidays: 0, wishes_met: 0, wishes_total: 0,
  })), [result, scenario, unpaid]);
  const rows = useMemo(() => fairnessRows(scenario, staff, sort.key, sort.descending), [scenario, staff, sort]);
  const widest = Math.max(1, ...rows.map((row) => Math.abs(row.difference)));
  const columns: Array<[FairnessKey, TextKey, boolean]> = [
    ['name', 'person', false], ['ward', 'ward', false], ['hours', 'colHours', true], ['difference', 'colDifference', true],
    ['shifts', 'colShifts', true], ['nights', 'colNights', true], ['weekends', 'colWeekends', true], ['holidays', 'colHolidays', true], ['wishes', 'colWishes', true],
  ];
  const head = (key: FairnessKey, text: TextKey, number: boolean) => {
    const active = sort.key === key;
    return (
      <th key={key} className={number ? 'is-number' : ''} aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : 'none'}>
        <button type="button" className={`wfs-sort ${active ? 'is-active' : ''}`} title={t('sortBy', t(text))} onClick={() => setSort({ key, descending: active ? !sort.descending : number })}>
          {t(text)}{active && (sort.descending ? <ArrowDown size={11} /> : <ArrowUp size={11} />)}
        </button>
      </th>
    );
  };
  return (
    <section className="ops-card wfs-list">
      {!result && <p className="wfs-note">{t('fairnessBeforeRun')}</p>}
      <div className="wfs-table-scroll">
        <table className="wfs-table wfs-fairness">
          <thead><tr>{columns.map(([key, text, number]) => head(key, text, number))}<th className="is-number">{t('colTarget')}</th></tr></thead>
          <tbody>
            {rows.map(({ person, summary, difference }) => (
              <tr key={person.id}>
                <td><strong>{personName(person)}</strong></td>
                <td>{wardNames.get(person.home_ward_id) ?? person.home_ward_id}</td>
                <td className="is-number">{result ? t('hoursN', hours(summary.worked_minutes, t)) : '–'}</td>
                <td className="is-number">
                  {result ? (
                    <span className="wfs-diff">
                      <span className={`wfs-diff-bar ${difference > 0 ? 'is-over' : 'is-under'}`}><i style={{ width: `${(50 * Math.abs(difference)) / widest}%` }} /></span>
                      <b className={Math.abs(difference) >= 480 ? (difference > 0 ? 'is-bad' : 'is-warn') : ''}>{difference > 0 ? '+' : difference < 0 ? '−' : ''}{hours(Math.abs(difference), t)}</b>
                    </span>
                  ) : '–'}
                </td>
                <td className="is-number">{result ? t.n(summary.shifts) : '–'}</td>
                <td className="is-number">{result ? t.n(summary.nights) : '–'}</td>
                <td className="is-number">{result ? t.n(summary.weekends) : '–'}</td>
                <td className="is-number">{result ? t.n(summary.holidays) : '–'}</td>
                <td className="is-number">{result && summary.wishes_total ? `${summary.wishes_met}/${summary.wishes_total}` : '–'}</td>
                <td className="is-number">{t('hoursN', hours(summary.target_minutes, t))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------------- Rules ----------------

function FindingList({ findings, scenario, t }: { findings: Finding[]; scenario: Scenario; t: Translator }) {
  const people = new Map(scenario.staff.map((person) => [person.id, personName(person)]));
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) groups.set(finding.code, [...(groups.get(finding.code) ?? []), finding]);
  return (
    <ul className="wfs-findings">
      {[...groups].map(([code, items]) => (
        <li key={code}>
          <strong>{t.maybe(`breach_${code}`, code)} <em>{items.length}</em></strong>
          <ul>
            {items.slice(0, 20).map((item, index) => (
              <li key={index} title={item.message}>
                {[item.staff_id && (people.get(item.staff_id) ?? item.staff_id), item.date && t.day(item.date, { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}
                {item.actual !== null && item.limit !== null && <span> — {t('findingLimit', t.n(item.actual), t.n(item.limit))}</span>}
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
    <ul className="wfs-issues">
      {issues.map((issue, index) => (
        <li key={index}><strong>{t.maybe(`issue_${issue.code}`, issue.code)}</strong><span>{issue.message}</span></li>
      ))}
    </ul>
  );
}

function ruleValue(name: string, value: unknown, t: Translator): string {
  if (value === null || value === undefined) return t('noLimit');
  if (typeof value === 'boolean') return t(value ? 'yes' : 'no');
  if (Array.isArray(value)) {
    return value.map((tier: { from_minutes: number; break_minutes: number }) => t('breakTier', t('hoursN', hours(tier.from_minutes, t)), t('minutesShort', tier.break_minutes))).join(' · ');
  }
  if (typeof value !== 'number') return String(value);
  if (name === 'night_start' || name === 'night_end') return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  if (name.endsWith('_minutes')) return value >= 120 ? t('hoursN', hours(value, t)) : t('minutesShort', value);
  if (name.endsWith('_days') && !name.startsWith('max_consecutive') && !name.startsWith('min_consecutive') && !name.startsWith('rest_days') && !name.includes('_per_')) return t('daysN', t.n(value));
  return t.n(value);
}

export function RulesView({ scenario, result, check, ruleSets, t }: { scenario: Scenario; result: Result | null; check: Validation | null; ruleSets: RuleSet[]; t: Translator }) {
  const ruleSet = ruleSets.find((item) => item.id === scenario.rules.rule_set);
  const overrides = new Map(scenario.rules.overrides.map((item) => [item.rule, item]));
  const verification = result?.verification;
  return (
    <div className="wfs-rules">
      <section className="ops-card wfs-panel">
        <h2>{t('checkTitle')}</h2>
        {!verification ? <p className="wfs-muted">{t('checkBeforeRun')}</p>
          : verification.legal ? <p className="wfs-state is-good"><CheckCircle2 size={16} />{t('checkLegal')}</p>
            : <><p className="wfs-state is-bad"><AlertTriangle size={16} />{t('checkBroken', verification.breaches.length)}</p><FindingList findings={verification.breaches} scenario={scenario} t={t} /></>}
        {verification && verification.open_points.length > 0 && (
          <>
            <h3>{t('openPoints')}</h3>
            <p className="wfs-muted">{t('openPointsText')}</p>
            <FindingList findings={verification.open_points} scenario={scenario} t={t} />
          </>
        )}
      </section>
      <section className="ops-card wfs-panel">
        <h2>{t('inputCheck')}</h2>
        {!check ? <p className="wfs-muted">{t('statusChecking')}</p> : (
          <>
            {!check.errors.length && <p className="wfs-state is-good"><CheckCircle2 size={16} />{t('inputFine')}</p>}
            {check.errors.length > 0 && <><h3 className="is-bad">{t('errorsTitle')}</h3><IssueList issues={check.errors} t={t} /></>}
            {check.warnings.length > 0 && <><h3>{t('warningsTitle')}</h3><IssueList issues={check.warnings} t={t} /></>}
          </>
        )}
      </section>
      <section className="ops-card wfs-panel is-wide">
        <h2>{t('rulesInForce')}</h2>
        <p className="wfs-muted">{t('rulesInForceHint', t(`ruleSet${scenario.rules.rule_set}` as TextKey))}</p>
        {ruleSet && (
          <div className="wfs-table-scroll">
            <table className="wfs-table">
              <thead><tr><th>{t('colRule')}</th><th>{t('colValue')}</th><th>{t('colSource')}</th></tr></thead>
              <tbody>
                {Object.entries(ruleSet.values).map(([name, value]) => {
                  const own = overrides.get(name);
                  const source = ruleSet.sources[name];
                  return (
                    <tr key={name}>
                      <td>{t.maybe(`rule_${name}`, name)}</td>
                      <td className="wfs-rule-value">
                        {ruleValue(name, own ? own.value : value, t)}
                        {own && <span className="ops-pill is-gold" title={own.reason ?? undefined}>{t('changedHere')}</span>}
                      </td>
                      <td>
                        {source && (
                          <span className="wfs-rule-source">
                            <span className={`ops-pill wfs-basis is-${source.basis}`}>{t(`basis_${source.basis}` as TextKey)}</span>
                            {source.url
                              ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.reference}<ExternalLink size={11} /></a>
                              : <span>{source.reference}</span>}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {scenario.rules.forbidden_sequences.length > 0 && (
                  <tr>
                    <td>{t('forbiddenSequences')}</td>
                    <td className="wfs-rule-value" colSpan={2}>{scenario.rules.forbidden_sequences.map(([first, second]) => `${first} → ${second}`).join(' · ')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
