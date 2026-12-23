import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { DeskState } from '../data/useDesk';
import { shiftColor } from '../domain/colors';
import { DAY, STEP, WINDOW, dayBars, dayBreakGaps, needed, onBreak, presence, steps, type DayBar } from '../domain/day';
import { clock, personName } from '../domain/roster';
import type { Result, Scenario, Segment } from '../domain/types';
import type { Translator } from '../i18n';

const LENGTH = WINDOW.end - WINDOW.start;
const HOURS = Array.from({ length: LENGTH / 120 + 1 }, (_, index) => WINDOW.start + index * 120);
const place = (part: Segment): CSSProperties => ({ left: `${(100 * (part.start - WINDOW.start)) / LENGTH}%`, width: `${(100 * (part.end - part.start)) / LENGTH}%` });

/** One day of one ward: who works when, with breaks, and how many are at work against how many are needed. */
export function Day({ t, scenario, result, dark, desk }: { t: Translator; scenario: Scenario; result: Result; dark: boolean; desk: DeskState }) {
  const { dates, day, changeDay } = desk;
  const { date, ward } = day;
  const skills = useMemo(() => {
    const used = new Set(result.assignments.filter((item) => item.ward_id === ward).map((item) => item.skill_id));
    return scenario.skills.filter((item) => used.has(item.id));
  }, [scenario, result.assignments, ward]);
  const skill = skills.some((item) => item.id === day.skill) ? day.skill : '';
  const bars = useMemo(() => dayBars(scenario, result.assignments, date, ward, skill), [scenario, result.assignments, date, ward, skill]);
  const at = dates.indexOf(date);
  const chosen = (result.shift_selection ?? []).filter((item) => item.ward_id === ward && (!skill || item.skill_id === skill));
  const hours = (of: 'short_minutes' | 'extra_minutes') => t.number(chosen.reduce((sum, item) => sum + item[of], 0) / 60);
  const section = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  // Asked for in the roster, the day comes into view: it lies below a roster as high as the screen.
  const gone = useRef(0);
  useEffect(() => {
    if (!day.asked || day.asked === gone.current) return;
    gone.current = day.asked;
    section.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    section.current?.focus({ preventScroll: true });
  }, [day.asked]);
  // Where the day is wider than the screen, it starts at its first shift instead of at an empty night.
  useEffect(() => {
    const box = scroll.current;
    if (!box || !bars.length || box.scrollWidth <= box.clientWidth) return;
    const name = box.querySelector<HTMLElement>('.day-name')?.offsetWidth ?? 0;
    const first = Math.min(...bars.map((bar) => bar.segments[0].start));
    box.scrollLeft = Math.max(0, ((box.scrollWidth - name) * (first - WINDOW.start)) / LENGTH - 16);
  }, [bars, day.open]);

  return (
    <section ref={section} tabIndex={-1} className={`desk-day ${day.open ? '' : 'is-hidden'}`} aria-label={t('day.title')}>
      <header>
        <h3>{t('day.title')}</h3>
        {day.open && (
          <>
            <span className="day-pick">
              <button type="button" className="square" disabled={at <= 0} aria-label={t('day.before')} title={t('day.before')} onClick={() => changeDay({ date: dates[at - 1] })}><ChevronLeft size={20} /></button>
              <select aria-label={t('day.date')} value={date} onChange={(event) => changeDay({ date: event.target.value })}>{dates.map((item) => <option key={item} value={item}>{t.day(item)}</option>)}</select>
              <button type="button" className="square" disabled={at >= dates.length - 1} aria-label={t('day.after')} title={t('day.after')} onClick={() => changeDay({ date: dates[at + 1] })}><ChevronRight size={20} /></button>
            </span>
            {scenario.wards.length > 1 && <select aria-label={t('desk.ward')} value={ward} onChange={(event) => changeDay({ ward: event.target.value })}>{scenario.wards.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
            {skills.length > 1 && <select aria-label={t('desk.role')} value={skill} onChange={(event) => changeDay({ skill: event.target.value })}><option value="">{t('desk.every_role')}</option>{skills.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
            <ul className="keys">
              <li><i className="key is-break" />{t('day.break')}</li>
              {bars.some((bar) => bar.standby) && <li><i className="key is-standby" />{t('day.standby')}</li>}
            </ul>
          </>
        )}
        <button type="button" className="plain day-fold" aria-expanded={day.open} onClick={() => changeDay({ open: !day.open })}>{t(day.open ? 'day.hide' : 'day.show')}{day.open ? <ChevronUp size={17} aria-hidden="true" /> : <ChevronDown size={17} aria-hidden="true" />}</button>
      </header>
      {day.open && (
        <>
          {chosen.length > 0 && <p className="note">{t('day.chosen', { short: hours('short_minutes'), extra: hours('extra_minutes') })}</p>}
          {!bars.length ? <p className="none">{t('day.nobody')}</p> : (
            <div className="day-scroll" ref={scroll} tabIndex={0} role="region" aria-label={`${t('day.title')}: ${t.day(date, 'long')}`}>
              <div className="day-body">
                <div className="day-axis" aria-hidden="true"><span className="day-name" /><div>{HOURS.map((minutes) => <time key={minutes} style={{ left: `${(100 * (minutes - WINDOW.start)) / LENGTH}%` }}>{clock(minutes % DAY)}</time>)}</div></div>
                <ul>{bars.map((bar) => <Line key={`${bar.person.id}|${bar.assignment.date}|${bar.shift.id}`} t={t} scenario={scenario} bar={bar} dark={dark} />)}</ul>
                <Presence t={t} scenario={scenario} result={result} bars={bars} date={date} ward={ward} skill={skill} />
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Line({ t, scenario, bar, dark }: { t: Translator; scenario: Scenario; bar: DayBar; dark: boolean }) {
  const role = scenario.skills.find((item) => item.id === bar.assignment.skill_id)?.name ?? bar.assignment.skill_id;
  const span = (part: Segment) => `${clock(part.start % DAY)}–${clock(part.end % DAY)}`;
  const facts = [`${bar.shift.name}, ${bar.segments.map(span).join(' + ')}`, bar.fromYesterday && t('day.from_yesterday'), bar.standby && t('day.standby'), ...bar.breaks.map((pause) => t('day.break_at', { time: span(pause) }))].filter(Boolean) as string[];
  return (
    <li className="day-row" title={[personName(bar.person), ...facts].join('\n')}>
      <span className="day-name"><span><b>{personName(bar.person)}</b><small>{role}</small></span></span>
      <span className="day-track" role="img" aria-label={facts.join('. ')}>
        {bar.segments.map((part, index) => <i key={part.start} className={`day-bar ${bar.standby ? 'is-standby' : ''}`} style={{ ...place(part), '--c': shiftColor(scenario, bar.shift.id, dark) } as CSSProperties}>{index === 0 && <b>{bar.shift.id}</b>}</i>)}
        {bar.breaks.map((pause) => <i key={`break-${pause.start}`} className="day-break" style={place(pause)} />)}
      </span>
    </li>
  );
}

const HEIGHT = 150;
/** People at work and people needed, every five minutes of the day. Red is where people are missing. */
function Presence({ t, scenario, result, bars, date, ward, skill }: { t: Translator; scenario: Scenario; result: Result; bars: DayBar[]; date: string; ward: string; skill: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const have = useMemo(() => presence(bars), [bars]);
  const pausing = useMemo(() => onBreak(bars), [bars]);
  const need = useMemo(() => needed(scenario, result.verification.coverage, date, ward, skill), [scenario, result, date, ward, skill]);
  const gaps = useMemo(() => dayBreakGaps(result.verification.break_gaps ?? [], date, ward, skill), [result, date, ward, skill]);
  const top = Math.max(1, ...have, ...need) + 1;
  const y = (value: number) => HEIGHT - (value * HEIGHT) / top;
  const path = (line: number[]) => steps(line).map(([first, last, value], index) => `${index ? 'L' : 'M'}${first} ${y(value)}L${last} ${y(value)}`).join('');
  // Whoever is on a break is on duty all the same; too many breaks at once are marked on their own.
  const missing = have.map((value, slot) => Math.max(0, need[slot] - value - pausing[slot]));
  const ticks = Array.from({ length: top + 1 }, (_, value) => value).filter((value) => value % Math.ceil(top / 6) === 0);
  const point = (event: PointerEvent<SVGSVGElement>) => {
    const frame = event.currentTarget.getBoundingClientRect();
    const slot = Math.floor(((event.clientX - frame.left) / frame.width) * have.length);
    setHover(slot >= 0 && slot < have.length ? slot : null);
  };
  const short = missing.some((value) => value > 0);
  return (
    <div className="day-row is-chart">
      <div className="day-name"><span><b>{t('day.presence')}</b>
        <ul className="keys"><li><i className="key is-have" />{t('day.at_work')}</li><li><i className="key is-need" />{t('day.needed')}</li>{short && <li><i className="key is-miss" />{t('day.missing')}</li>}{gaps.length > 0 && <li><i className="key is-gap" />{t('day.gap')}</li>}</ul>
      </span></div>
      <div className="day-track">
        <svg viewBox={`0 0 ${have.length} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={t('day.presence')} onPointerMove={point} onPointerLeave={() => setHover(null)}>
          {ticks.map((value) => <line key={value} className="day-grid" x1={0} x2={have.length} y1={y(value)} y2={y(value)} />)}
          <path className="day-have" d={`${path(have)}L${have.length} ${HEIGHT}L0 ${HEIGHT}Z`} />
          {steps(missing).map(([first, last, value]) => value > 0 && <path key={first} className="day-miss" d={steps(need.slice(first, last)).map(([from, to, wanted]) => `M${first + from} ${y(wanted)}H${first + to}V${y(wanted - value)}H${first + from}Z`).join('')} />)}
          <path className="day-need" d={path(need)} />
          {gaps.map((gap) => <rect key={`${gap.start}|${gap.skill_id}`} className="day-gap" x={(gap.start - WINDOW.start) / STEP} width={(gap.end - gap.start) / STEP} y={0} height={5} />)}
          {hover !== null && <line className="day-cross" x1={hover + 0.5} x2={hover + 0.5} y1={0} y2={HEIGHT} />}
        </svg>
        <div className="day-scale" aria-hidden="true">{ticks.map((value) => <span key={value} style={{ bottom: `${(100 * value) / top}%` }}>{t.number(value)}</span>)}</div>
        {hover !== null && (
          <div className={`plot-tip ${hover > have.length / 2 ? 'is-left' : ''}`} style={{ left: `${(100 * (hover + 0.5)) / have.length}%` }}>
            <strong>{clock(WINDOW.start + hover * STEP)}</strong>
            <ul>
              <li><i className="key is-have" /><span>{t('day.at_work')}</span><b>{t.number(have[hover])}</b></li>
              <li><i className="key is-need" /><span>{t('day.needed')}</span><b>{t.number(need[hover])}</b></li>
              {pausing[hover] > 0 && <li><i className="key is-break" /><span>{t('day.on_break')}</span><b>{t.number(pausing[hover])}</b></li>}
              {missing[hover] > 0 && <li><i className="key is-miss" /><span>{t('day.missing')}</span><b>{t.number(missing[hover])}</b></li>}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
