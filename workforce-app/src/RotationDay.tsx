// The Rotation view (repeating weekly patterns) and the Day view (one day of one ward, with breaks).
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import type { Translator } from './i18n';
import { DAY, STEP, WINDOW, dayBars, dayBreakGaps, needed, onBreak, presence, steps } from './day';
import { addDays, clock, personName, planningDates, shiftColour } from './model';
import type { Result, RotationOutcome, Scenario } from './types';

const OFF = '-';
const WEEK = [0, 1, 2, 3, 4, 5, 6];
// Any Monday, for the names of the weekdays.
const MONDAY = '2024-01-01';

// ---------------- Rotation ----------------

function RotationCard({ scenario, outcome, dark, t }: { scenario: Scenario; outcome: RotationOutcome; dark: boolean; t: Translator }) {
  const people = new Map(scenario.staff.map((person) => [person.id, person]));
  const ward = scenario.wards.find((item) => item.id === outcome.ward_id)?.name ?? outcome.ward_id;
  const skill = scenario.skills.find((item) => item.id === outcome.skill_id)?.name ?? outcome.skill_id;
  const firstWeek = new Map(outcome.people.map((row) => [row.first_line, row]));
  const followed = outcome.people.reduce((sum, row) => sum + row.followed_days, 0);
  const days = outcome.people.reduce((sum, row) => sum + row.days, 0);
  const share = days ? (100 * followed) / days : 0;
  const runs = outcome.shift_ids.map((id, index) => [id, outcome.shift_runs[index]] as const);
  const forbidden = outcome.forbidden.map((sequence) => sequence.map((item) => (item === OFF ? '–' : item)).join('→')).join(', ');

  return (
    <section className="ops-card wfs-list">
      <header>
        <h2><Repeat size={14} />{outcome.name}</h2>
        <span className="wfs-meta">{ward} · {skill} · {t('rotationPeople', t.n(outcome.people.length), t.n(outcome.lines.length))}</span>
        {outcome.keeps_rules
          ? <span className="ops-pill is-good"><CheckCircle2 size={11} />{t('rotationKeeps')}</span>
          : <span className="ops-pill is-bad"><AlertTriangle size={11} />{t('rotationBreaks', t.n(outcome.problems.length))}</span>}
      </header>
      <div className="wfs-rotation-facts">
        <span>{t('rotationCycle', t.n(outcome.lines.length), t.day(outcome.cycle_start, { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
        <span>{t('rotationRules', outcome.work_days[0], outcome.work_days[1], outcome.days_off[0], outcome.days_off[1])}</span>
        {runs.map(([id, [low, high]]) => <span key={id}>{t('rotationShiftRun', id, low, high)}</span>)}
        {forbidden && <span>{t('rotationForbidden', forbidden)}</span>}
        <strong>{t('rotationFollowed', t.n(share))}</strong>
      </div>
      {!outcome.keeps_rules && <ul className="wfs-rotation-problems">{outcome.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      <div className="wfs-table-scroll ops-scroller">
        <table className="wfs-rotation">
          <thead>
            <tr>
              <th className="wfs-rotation-line">{t('line')}</th>
              {WEEK.map((day) => <th key={day} className={day >= 5 ? 'is-weekend' : ''}>{t.day(addDays(MONDAY, day), { weekday: 'short' })}</th>)}
              <th className="wfs-rotation-person">{t('firstWeek')}</th>
              <th className="is-number">{t('followed')}</th>
            </tr>
          </thead>
          <tbody>
            {outcome.lines.map((line, index) => {
              const holder = firstWeek.get(index);
              const person = holder ? people.get(holder.staff_id) : undefined;
              const name = person ? personName(person) : holder?.staff_id;
              return (
                // eslint-disable-next-line react/no-array-index-key -- lines have no id of their own
                <tr key={index} title={name ? t('rotationLineTitle', name) : undefined}>
                  <th className="wfs-rotation-line">{index + 1}</th>
                  {line.map((cell, day) => (
                    <td key={day} className={`wfs-cell ${day >= 5 ? 'is-weekend' : ''}`}>
                      {cell !== OFF && <span className="wfs-chip" style={{ background: shiftColour(scenario, cell, dark) }}>{cell}</span>}
                    </td>
                  ))}
                  <td className="wfs-rotation-person">{name ?? '–'}</td>
                  <td className="is-number">{holder && holder.days ? `${t.n((100 * holder.followed_days) / holder.days)} %` : '–'}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            {outcome.shift_ids.map((id, row) => (
              <tr key={id}>
                <th className="wfs-rotation-line">{row === 0 ? t('perDay') : ''} <b>{id}</b></th>
                {outcome.requirement[row].map((count, day) => <td key={day} className={day >= 5 ? 'is-weekend' : ''}>{count}</td>)}
                <td colSpan={2} />
              </tr>
            ))}
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export function RotationView({ scenario, result, dark, t }: { scenario: Scenario; result: Result | null; dark: boolean; t: Translator }) {
  const groups = scenario.rotations ?? [];
  const outcomes = result?.rotations ?? [];
  if (!groups.length && !outcomes.length) return <section className="ops-card wfs-empty-view"><p>{t('rotationNone')}</p></section>;
  if (!result) {
    return (
      <section className="ops-card wfs-list">
        <p className="wfs-note">{t('rotationBeforeRun')}</p>
        <ul className="wfs-rotation-groups">
          {groups.map((group) => (
            <li key={group.id}><Repeat size={13} /><strong>{group.name}</strong>
              <span>{scenario.wards.find((item) => item.id === group.ward_id)?.name ?? group.ward_id} · {scenario.skills.find((item) => item.id === group.skill_id)?.name ?? group.skill_id} · {t('rotationPeople', t.n(group.staff_ids.length), t.n(group.staff_ids.length))}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return <>{outcomes.map((outcome) => <RotationCard key={outcome.group_id} scenario={scenario} outcome={outcome} dark={dark} t={t} />)}</>;
}

// ---------------- Day ----------------

const HOURS = Array.from({ length: Math.floor((WINDOW.end - WINDOW.start) / 120) + 1 }, (_, index) => WINDOW.start + index * 120);
const at = (minutes: number) => `${(100 * (minutes - WINDOW.start)) / (WINDOW.end - WINDOW.start)}%`;
const width = (start: number, end: number) => `${(100 * (end - start)) / (WINDOW.end - WINDOW.start)}%`;

function PresenceChart({ have, need, pausing, gaps, t }: { have: number[]; need: number[]; pausing: number[]; gaps: Array<{ start: number; end: number }>; t: Translator }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<SVGSVGElement>(null);
  const W = 1000;
  const H = 150;
  const top = Math.max(1, ...have, ...need) + 1;
  const x = (slot: number) => (slot * W) / have.length;
  const y = (value: number) => H - (value * H) / top;
  const path = (line: number[]) => steps(line).map(([first, last, value], index) => `${index ? 'L' : 'M'}${x(first)},${y(value)} L${x(last)},${y(value)}`).join(' ');
  const ticks = Array.from({ length: top + 1 }, (_, value) => value).filter((value) => top <= 8 || value % Math.ceil(top / 6) === 0);
  const move = (event: ReactPointerEvent<SVGSVGElement>) => {
    const frame = box.current?.getBoundingClientRect();
    if (!frame) return;
    const slot = Math.floor(((event.clientX - frame.left) / frame.width) * have.length);
    setHover(slot >= 0 && slot < have.length ? slot : null);
  };
  const minutes = hover === null ? 0 : WINDOW.start + hover * STEP;
  const short = hover !== null && have[hover] < need[hover];

  return (
    <div className="wfs-tl-chart">
      <div className="wfs-tl-axis" aria-hidden>{ticks.map((value) => <span key={value} style={{ bottom: `${(100 * value) / top}%` }}>{value}</span>)}</div>
      <div className="wfs-tl-plot">
        <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={t('presenceChart')} onPointerMove={move} onPointerLeave={() => setHover(null)}>
          {ticks.map((value) => <line key={value} className="wfs-tl-grid" x1={0} x2={W} y1={y(value)} y2={y(value)} />)}
          {gaps.map((gap) => <rect key={`${gap.start}-${gap.end}`} className="wfs-tl-gap" x={(W * (gap.start - WINDOW.start)) / (WINDOW.end - WINDOW.start)} width={(W * (gap.end - gap.start)) / (WINDOW.end - WINDOW.start)} y={0} height={H} />)}
          <path className="wfs-tl-need" d={path(need)} />
          <path className="wfs-tl-have" d={path(have)} />
          {hover !== null && <line className="wfs-tl-cross" x1={x(hover + 0.5)} x2={x(hover + 0.5)} y1={0} y2={H} />}
        </svg>
        {hover !== null && (
          <div className="wfs-tl-tip" style={{ left: `${(100 * (hover + 0.5)) / have.length}%` }}>
            <strong>{clock(minutes % DAY)}{minutes >= DAY ? ' +1' : ''}</strong>
            <span><i className="is-have" />{t('present')}: {have[hover]}</span>
            <span><i className="is-need" />{t('required')}: {need[hover]}</span>
            {pausing[hover] > 0 && <span><i className="is-break" />{t('onBreakNow', pausing[hover])}</span>}
            {short && !pausing[hover] && <span className="is-bad"><AlertTriangle size={11} />{have[hover] - need[hover]}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export function DayView({ scenario, result, dark, t }: { scenario: Scenario; result: Result | null; dark: boolean; t: Translator }) {
  const dates = useMemo(() => planningDates(scenario), [scenario]);
  const [date, setDate] = useState(dates[0]);
  const [ward, setWard] = useState(scenario.wards[0]?.id ?? '');
  const [skill, setSkill] = useState('');
  const shown = dates.includes(date) ? date : dates[0];
  const wardId = scenario.wards.some((item) => item.id === ward) ? ward : scenario.wards[0]?.id ?? '';
  const assignments = useMemo(() => result?.assignments ?? [], [result]);
  const skills = useMemo(() => {
    const used = new Set(assignments.filter((item) => item.ward_id === wardId).map((item) => item.skill_id));
    return scenario.skills.filter((item) => used.has(item.id));
  }, [scenario, assignments, wardId]);
  const skillId = skills.some((item) => item.id === skill) ? skill : '';
  const bars = useMemo(() => dayBars(scenario, assignments, shown, wardId, skillId), [scenario, assignments, shown, wardId, skillId]);
  const have = useMemo(() => presence(bars), [bars]);
  const pausing = useMemo(() => onBreak(bars), [bars]);
  const need = useMemo(() => needed(scenario, result?.verification.coverage ?? [], shown, wardId, skillId), [scenario, result, shown, wardId, skillId]);
  const gaps = useMemo(() => dayBreakGaps(result?.verification.break_gaps ?? [], shown, wardId, skillId), [result, shown, wardId, skillId]);
  const skillNames = new Map(scenario.skills.map((item) => [item.id, item.name]));
  const selection = (result?.shift_selection ?? []).filter((item) => item.ward_id === wardId && (!skillId || item.skill_id === skillId));
  const timeline = useRef<HTMLDivElement>(null);
  // On a phone the day is wider than the screen: start at the first shift of the day instead of at an empty night.
  useEffect(() => {
    const box = timeline.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const marks = [...box.querySelectorAll<HTMLElement>('.wfs-tl-bar')];
    if (!marks.length) return;
    const edge = box.getBoundingClientRect().left - box.scrollLeft;
    const first = Math.min(...marks.map((mark) => mark.getBoundingClientRect().left - edge));
    const names = box.querySelector<HTMLElement>('.wfs-tl-name')?.offsetWidth ?? 0;
    box.scrollLeft = Math.max(0, first - names - 16);
  }, [bars]);
  if (!result) return <section className="ops-card wfs-empty-view"><p>{t('dayBeforeRun')}</p></section>;
  const index = dates.indexOf(shown);

  return (
    <section className="ops-card wfs-list">
      <header>
        <div className="wfs-tl-pick">
          <button type="button" className="ops-icon-button" disabled={index <= 0} onClick={() => setDate(dates[index - 1])} aria-label={t('previousDay')} title={t('previousDay')}><ChevronLeft size={16} /></button>
          <select className="ops-select wfs-filter" value={shown} onChange={(event) => setDate(event.target.value)} aria-label={t('date')}>
            {dates.map((item) => <option key={item} value={item}>{t.day(item, { weekday: 'short', day: 'numeric', month: 'short' })}</option>)}
          </select>
          <button type="button" className="ops-icon-button" disabled={index >= dates.length - 1} onClick={() => setDate(dates[index + 1])} aria-label={t('nextDay')} title={t('nextDay')}><ChevronRight size={16} /></button>
        </div>
        <select className="ops-select wfs-filter" value={wardId} onChange={(event) => setWard(event.target.value)} aria-label={t('ward')}>
          {scenario.wards.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select className="ops-select wfs-filter" value={skillId} onChange={(event) => setSkill(event.target.value)} aria-label={t('skill')}>
          <option value="">{t('allSkillsShort')}</option>
          {skills.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <div className="wfs-legend">
          <span><i className="wfs-tl-key is-break" />{t('breakLegend')}</span>
          <span><i className="wfs-tl-key is-standby" />{t('standbyLegend')}</span>
          <span><i className="wfs-tl-key is-have" />{t('present')}</span>
          <span><i className="wfs-tl-key is-need" />{t('required')}</span>
          <span><i className="wfs-tl-key is-gap" />{t('gapLegend')}</span>
        </div>
      </header>
      {selection.length > 0 && (
        <p className="wfs-note">{t('shiftsChosen', t.n(selection.reduce((sum, item) => sum + item.short_minutes, 0) / 60), t.n(selection.reduce((sum, item) => sum + item.extra_minutes, 0) / 60))}</p>
      )}
      {!bars.length ? <p className="wfs-none">{t('dayNobody')}</p> : (
        <div className="wfs-tl" ref={timeline}>
          <div className="wfs-tl-row wfs-tl-hours" aria-hidden>
            <span />
            <div>{HOURS.map((minutes) => <small key={minutes} style={{ left: at(minutes) }}>{clock(minutes % DAY)}</small>)}</div>
          </div>
          {bars.map((bar) => {
            const pauses = bar.breaks.map((pause) => t('onBreak', clock(pause.start % DAY), clock(pause.end % DAY)));
            const title = [`${personName(bar.person)} · ${bar.shift.name}`, ...(bar.fromYesterday ? [t('fromYesterday')] : []),
              t('asSkill', skillNames.get(bar.assignment.skill_id) ?? bar.assignment.skill_id), ...pauses].join('\n');
            return (
              <div key={`${bar.person.id}|${bar.assignment.date}|${bar.shift.id}`} className="wfs-tl-row" title={title}>
                <span className="wfs-tl-name"><strong>{personName(bar.person)}</strong><small>{skillNames.get(bar.assignment.skill_id) ?? bar.assignment.skill_id}</small></span>
                <div className="wfs-tl-track">
                  {HOURS.map((minutes) => <i key={minutes} className="wfs-tl-tick" style={{ left: at(minutes) }} />)}
                  {bar.segments.map((part) => (
                    <span key={part.start} className={`wfs-tl-bar ${bar.standby ? 'is-standby' : ''}`} style={{ left: at(part.start), width: width(part.start, part.end), background: bar.standby ? undefined : shiftColour(scenario, bar.shift.id, dark) }}>
                      {part === bar.segments[0] && <b>{bar.shift.id}</b>}
                    </span>
                  ))}
                  {bar.breaks.map((pause) => <span key={pause.start} className="wfs-tl-break" style={{ left: at(pause.start), width: width(pause.start, pause.end) }} />)}
                </div>
              </div>
            );
          })}
          <div className="wfs-tl-row wfs-tl-chart-row">
            <span className="wfs-tl-name"><strong>{t('presenceChart')}</strong></span>
            <PresenceChart have={have} need={need} pausing={pausing} gaps={gaps} t={t} />
          </div>
        </div>
      )}
    </section>
  );
}
