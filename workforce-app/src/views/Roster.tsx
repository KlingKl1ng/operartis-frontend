import { Fragment, memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Lock } from 'lucide-react';
import type { DeskState } from '../data/useDesk';
import { shiftColor } from '../domain/colors';
import { absentDays, coverageRows, coverageTone, gapIndex, gridOf, peopleShown, personName, shiftTimes, targetMinutes, wardDays, weekday, type CellState, type CoverageRow, type Grid } from '../domain/roster';
import type { Gap, Result, Scenario, StaffMember, Wish } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { showInside } from './showInside';

const DAY_WIDTH = 36;
/** What stays in place while the roster scrolls under it. */
const COVERED = { top: 'thead, .grid-ward', left: 'thead th' };
/** Hours above or below the contract that are worth a colour: one shift. */
const ONE_SHIFT = 480;
export const REASONS = ['absent', 'not_allowed', 'already_working', 'rest_or_hours', 'could_work'] as const;

/** Why nobody else could take a shift, one line per reason. */
export const reasonsOf = (t: Translator, gap: Gap) => REASONS.filter((reason) => gap.people[reason]).map((reason) => t(`reason.${reason}`, { count: t.number(gap.people[reason]) }));

const wishText = (t: Translator, wish: Wish, granted: boolean | null) => {
  const what = t(`wish.${wish.kind}${wish.shift_id ? '_shift' : ''}` as TextKey, { shift: wish.shift_id ?? '' });
  return granted === null ? what : `${what}: ${t(granted ? 'wish.met' : 'wish.missed')}`;
};

/** What a day of a person says when it is pointed at, one fact per line. */
export function cellLines(t: Translator, scenario: Scenario, person: StaffMember, date: string, state: CellState, planned: boolean): string[] {
  const { assignment, wish, lock } = state;
  const shift = assignment && scenario.shifts.find((item) => item.id === assignment.shift_id);
  const nameOf = (rows: Array<{ id: string; name: string }>, id: string) => rows.find((item) => item.id === id)?.name ?? id;
  return [
    assignment ? `${shift?.name ?? assignment.shift_id}${shift ? ` ${shiftTimes(shift)}` : ''}` : state.absent ? t('cell.absent') : planned ? t('cell.off') : '',
    assignment && (state.away || person.other_ward_ids.length > 0) ? nameOf(scenario.wards, assignment.ward_id) : '',
    assignment ? nameOf(scenario.skills, assignment.skill_id) : '',
    scenario.holidays.includes(date) ? t('cell.holiday') : '',
    wish ? wishText(t, wish, state.granted) : '',
    lock ? t(lock.shift_id ? 'cell.locked' : 'cell.locked_off') : '',
    state.moved ? t('cell.moved') : '',
    state.broken ? t('cell.broken') : '',
  ].filter(Boolean);
}

interface Tip { left: number; top: number; above: boolean; title: string; lines: string[] }

/** The roster: people and days, and above the people of each ward how its shifts are staffed, in the same columns. */
export function Roster({ t, scenario, result, dark, desk, cell, onCell }: {
  t: Translator; scenario: Scenario; result: Result | null; dark: boolean; desk: DeskState;
  /** The day of a person that is open beside the roster. */
  cell: { staffId: string; date: string } | null;
  /** Set when days may be changed: a roster that belongs to the input, and no run under way. */
  onCell?: (staffId: string, date: string, byKeyboard: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const [tip, setTip] = useState<Tip | null>(null);
  const { dates, ward, skill, words, person: marked, showDay } = desk;
  const grid = useMemo(() => gridOf(scenario, result), [scenario, result]);
  const holidays = useMemo(() => new Set(scenario.holidays), [scenario]);
  const unpaid = useMemo(() => absentDays(scenario, true), [scenario]);
  const people = useMemo(() => peopleShown(scenario, ward, skill, words), [scenario, ward, skill, words]);
  const wards = scenario.wards.filter((item) => people.some((person) => person.home_ward_id === item.id));
  const staffing = useMemo(() => wardDays((result?.verification.coverage ?? []).filter((line) => !skill || line.skill_id === skill)), [result, skill]);
  const rows = useMemo(() => coverageRows(result?.verification.coverage ?? []).filter((row) => !skill || row.skill_id === skill), [result, skill]);
  const gaps = useMemo(() => gapIndex(result?.gaps ?? []), [result]);
  const skills = useMemo(() => new Map(scenario.skills.map((item) => [item.id, item.name])), [scenario]);
  const shifts = useMemo(() => new Map(scenario.shifts.map((item) => [item.id, item.name])), [scenario]);

  // One day of the roster can be reached with Tab, the others from there with the arrow keys.
  useEffect(() => {
    const table = box.current?.querySelector('table');
    if (table && !table.querySelector('td[data-p][tabindex="0"]')) table.querySelector('td[data-p]')?.setAttribute('tabindex', '0');
  }, [people, dates]);
  const enter = (to: Element | null | undefined) => {
    if (!(to instanceof HTMLElement) || !box.current) return;
    box.current.querySelector('td[data-p][tabindex="0"]')?.setAttribute('tabindex', '-1');
    to.setAttribute('tabindex', '0');
    to.focus({ preventScroll: true });
    showInside(box.current, to, COVERED);
  };

  useEffect(() => {
    if (!cell || !box.current) return;
    const open = box.current.querySelector(`td[data-p="${CSS.escape(cell.staffId)}"][data-d="${cell.date}"]`);
    if (open) showInside(box.current, open, COVERED);
  }, [cell?.staffId, cell?.date]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!marked.at || !marked.id || !box.current) return;
    box.current.scrollIntoView({ block: 'nearest' });
    const row = box.current.querySelector(`tr[data-person="${CSS.escape(marked.id)}"]`);
    if (row) showInside(box.current, row.children[0], { top: COVERED.top });
  }, [marked.at]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The day a click, a key or the pointer is on. */
  const target = (event: { target: EventTarget }) => {
    const td = (event.target as Element).closest?.<HTMLElement>('td[data-p]');
    const person = td && scenario.staff.find((item) => item.id === td.dataset.p);
    return td && person ? { td, person, date: td.dataset.d! } : null;
  };
  const say = (element: Element, title: string, lines: string[]) => {
    const at = element.getBoundingClientRect();
    const above = at.top > 230;
    setTip({ left: Math.min(window.innerWidth - 165, Math.max(165, at.left + at.width / 2)), top: above ? at.top - 7 : at.bottom + 7, above, title, lines });
  };
  const pointAt = (event: { target: EventTarget }) => {
    const day = target(event);
    if (day) { say(day.td, `${personName(day.person)}, ${t.day(day.date)}`, cellLines(t, scenario, day.person, day.date, grid.cell(day.person, day.date), result !== null)); return; }
    const count = (event.target as Element).closest?.<HTMLElement>('[data-tip]');
    if (count) { const [title, ...lines] = count.dataset.tip!.split('\n'); say(count, title, lines); } else setTip(null);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const day = target(event);
    if (!day) return;
    const row = day.td.parentElement!;
    const at = [...row.children].indexOf(day.td);
    const beside = (by: 1 | -1) => {
      const all = [...box.current!.querySelectorAll<HTMLElement>('tr[data-person]')];
      return all[all.indexOf(row as HTMLElement) + by]?.children[at];
    };
    const first = row.querySelector('td[data-p]');
    const to = { ArrowRight: () => day.td.nextElementSibling, ArrowLeft: () => (day.td === first ? null : day.td.previousElementSibling), ArrowDown: () => beside(1), ArrowUp: () => beside(-1), Home: () => first, End: () => row.lastElementChild }[event.key];
    if (to) { event.preventDefault(); enter(to()); } else if (onCell && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onCell(day.person.id, day.date, true); }
  };
  const onClick = (event: MouseEvent) => { const day = target(event); if (day) { enter(day.td); onCell?.(day.person.id, day.date, false); } };

  return (
    <div className="grid-scroll" ref={box} onScroll={() => tip && setTip(null)}>
      {!people.length ? <p className="none">{t('desk.nobody')}</p> : (
        <table
          role="grid" className={`grid ${onCell ? 'is-live' : ''}`} aria-label={t('desk.title')} aria-rowcount={people.length + 1} style={{ minWidth: `calc(var(--name) + ${dates.length * DAY_WIDTH}px)` }}
          onClick={onClick} onKeyDown={onKeyDown} onMouseOver={pointAt} onMouseLeave={() => setTip(null)} onFocus={(event) => { if ((event.target as Element).matches?.(':focus-visible')) pointAt(event); }} onBlur={() => setTip(null)}
        >
          <colgroup><col className="col-name" />{dates.map((date) => <col key={date} />)}</colgroup>
          <thead>
            <tr>
              <th scope="col" className="grid-name"><Name end={t(result ? 'desk.hours' : 'desk.contract')}>{t('desk.person')}</Name></th>
              {dates.map((date, index) => (
                <th key={date} scope="col" className={dayClass(date, holidays)}>
                  <button type="button" aria-pressed={desk.day.open && desk.day.date === date} aria-label={`${t.day(date, 'long')}${holidays.has(date) ? `, ${t('cell.holiday')}` : ''}: ${t('desk.open_day')}`} title={`${t('desk.open_day')}${holidays.has(date) ? ` (${t('cell.holiday')})` : ''}`} onClick={() => showDay(date)}>
                    {(index === 0 || date.endsWith('-01')) && <i>{t.day(date, 'month')}</i>}
                    <small>{t.day(date, 'weekday')}</small><b>{Number(date.slice(8))}</b>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {wards.map((item) => {
              const own = people.filter((person) => person.home_ward_id === item.id);
              const lines = rows.filter((row) => row.ward_id === item.id);
              const open = unfolded.includes(item.id);
              return (
                <Fragment key={item.id}>
                  <tr className="grid-ward">
                    <th scope="row" className="grid-name">
                      {lines.length ? (
                        <button type="button" aria-expanded={open} title={t(open ? 'desk.fold' : 'desk.unfold')} onClick={() => setUnfolded(open ? unfolded.filter((id) => id !== item.id) : [...unfolded, item.id])}>
                          {open ? <ChevronDown size={17} aria-hidden="true" /> : <ChevronRight size={17} aria-hidden="true" />}<b>{item.name}</b><small>{t.count('person', own.length)}</small>
                        </button>
                      ) : <span><b>{item.name}</b><small>{t.count('person', own.length)}</small></span>}
                    </th>
                    {dates.map((date) => {
                      const day = staffing.get(`${item.id}|${date}`);
                      const title = `${item.name}, ${t.day(date)}`;
                      const facts = !day ? [] : [t('desk.covered', { have: t.number(day.covered), need: t.number(day.minimum) }), ...(day.missing ? [t('desk.missing', { count: t.number(day.missing) })] : []), ...(day.below ? [t('desk.below', { count: t.number(day.below) })] : [])];
                      return (
                        <td key={date} className={dayClass(date, holidays)} data-tip={day && [title, ...facts].join('\n')} aria-label={facts.join(', ') || undefined}>
                          {day && (day.missing ? <button type="button" className="count is-short" tabIndex={-1} onClick={() => showDay(date, { ward: item.id, skill })}>−{t.number(day.missing)}</button> : <i className={day.below ? 'count is-below' : 'count is-met'} aria-hidden="true" />)}
                        </td>
                      );
                    })}
                  </tr>
                  {open && lines.map((row) => <Staffing key={row.key} t={t} row={row} dates={dates} holidays={holidays} gaps={gaps} name={shifts.get(row.shift_id) ?? row.shift_id} role={skills.get(row.skill_id) ?? row.skill_id} onDay={showDay} />)}
                  {own.map((person) => (
                    <Person
                      key={person.id} t={t} scenario={scenario} grid={grid} person={person} dates={dates} holidays={holidays} dark={dark} planned={result !== null}
                      roles={person.skills.map((held) => skills.get(held.skill_id) ?? held.skill_id).join(', ')} target={grid.summary.get(person.id)?.target_minutes ?? targetMinutes(scenario, person, unpaid)}
                      marked={marked.id === person.id} open={cell?.staffId === person.id ? cell.date : null}
                    />
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      {tip && <div className="day-tip" data-above={tip.above || undefined} style={{ left: tip.left, top: tip.top }} role="tooltip"><strong>{tip.title}</strong>{tip.lines.map((line) => <p key={line}>{line}</p>)}</div>}
    </div>
  );
}

const dayClass = (date: string, holidays: Set<string>) => [weekday(date) >= 5 ? 'is-weekend' : '', holidays.has(date) ? 'is-holiday' : ''].filter(Boolean).join(' ') || undefined;

/** The first cell of a row: a name, a note under it, and a figure at its end. */
const Name = ({ children, note, end, tone = '' }: { children: ReactNode; note?: string; end?: ReactNode; tone?: string }) => <span className="who"><b>{children}</b>{note && <small>{note}</small>}<i className={tone}>{end}</i></span>;

/** One shift and role of a ward: planned against the minimum, day by day. */
function Staffing({ t, row, dates, holidays, gaps, name, role, onDay }: { t: Translator; row: CoverageRow; dates: string[]; holidays: Set<string>; gaps: Map<string, Gap>; name: string; role: string; onDay: DeskState['showDay'] }) {
  return (
    <tr className="grid-staffing">
      <th scope="row" className="grid-name"><Name note={role} end={row.short ? t('desk.missing_short', { count: t.number(row.short) }) : ''} tone="is-wrong">{name}</Name></th>
      {dates.map((date) => {
        const line = row.days.get(date);
        const tone = coverageTone(line);
        const gap = gaps.get(`${date}|${row.key}`);
        if (!line || tone === 'none') return <td key={date} className={dayClass(date, holidays)} />;
        const facts = [t('desk.planned', { have: t.number(line.planned), need: t.number(line.minimum), wish: t.number(line.preferred) }), ...(gap ? reasonsOf(t, gap) : [])];
        return (
          <td key={date} className={dayClass(date, holidays)} data-tip={[`${name}, ${role}, ${t.day(date)}`, ...facts].join('\n')} onClick={() => onDay(date, { ward: row.ward_id, skill: row.skill_id })}>
            <span className={`staffed is-${tone}`}>{line.planned}/{line.minimum}</span>
          </td>
        );
      })}
    </tr>
  );
}

const Person = memo(function Person({ t, scenario, grid, person, dates, holidays, dark, planned, roles, target, marked, open }: {
  t: Translator; scenario: Scenario; grid: Grid; person: StaffMember; dates: string[]; holidays: Set<string>; dark: boolean; planned: boolean; roles: string; target: number;
  marked: boolean;
  /** The day of this person that is open beside the roster. */
  open: string | null;
}) {
  const worked = grid.summary.get(person.id)?.worked_minutes;
  const off = worked === undefined ? 0 : worked - target;
  const hours = worked === undefined ? <span>{t.hoursOnly(target)}</span> : <><b>{t.hoursOnly(worked)}</b><span> / {t.hoursOnly(target)}</span></>;
  return (
    <tr data-person={person.id} className={marked ? 'is-open' : undefined}>
      <th scope="row" className="grid-name"><Name note={roles} end={hours} tone={Math.abs(off) < ONE_SHIFT ? '' : off > 0 ? 'is-wrong' : 'is-goldt'}>{personName(person)}</Name></th>
      {dates.map((date) => {
        const state = grid.cell(person, date);
        const { assignment, wish, granted, lock } = state;
        const classes = [dayClass(date, holidays), state.absent ? 'is-absent' : '', state.away ? 'is-away' : '', state.moved ? 'is-moved' : '', state.broken ? 'is-broken' : ''].filter(Boolean).join(' ');
        return (
          <td key={date} data-p={person.id} data-d={date} tabIndex={-1} className={classes || undefined} aria-selected={open === date} aria-label={cellLines(t, scenario, person, date, state, planned).join(', ') || undefined}>
            {assignment ? <span className="shift" style={{ '--c': shiftColor(scenario, assignment.shift_id, dark) } as CSSProperties}>{assignment.shift_id}</span> : state.absent ? <span className="away">{t('cell.absent_letter')}</span> : null}
            {wish && <i className={`wish ${granted === null ? '' : granted ? 'is-met' : 'is-missed'}`} />}
            {lock && <Lock size={10} className="lock" aria-hidden="true" />}
          </td>
        );
      })}
    </tr>
  );
});
