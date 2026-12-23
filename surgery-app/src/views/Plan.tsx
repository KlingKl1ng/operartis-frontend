import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { ArrowLeftRight, Lock, Star, TriangleAlert } from 'lucide-react';
import type { OpenCase } from '../data/usePlan';
import { urgencyColor } from '../domain/colors';
import { addDays, clock, nameOf, shortName, usualHours, weekday, type Schedule, type SessionBlock } from '../domain/plan';
import type { MoveOption, PlannedCase, Room, Scenario } from '../domain/types';
import type { Translator } from '../i18n';
import { showInside } from './showInside';
import { ruleName, shortRule, signed } from './words';

const DAY_WIDTH = 64;
/** A minute of a session in pixels, and the least height of a block one can still read and hit. */
const MINUTE = 0.36;
const LEAST = 19;
/** A block this high has room for a second line. */
const TWO_LINES = 35;
/** What stays in place while the plan scrolls under it. */
const COVERED = { top: 'thead', left: 'thead th' };
/** What the keyboard goes through: the cases, or while one is moved the sessions open for it. */
const STOP = '[data-go]';

export const placeKey = (item: { date: string; room_id: string; session_id: string }) => `${item.date}|${item.room_id}|${item.session_id}`;

/** What a case says when it is pointed at, one fact per line. */
export function caseLines(t: Translator, scenario: Scenario, item: PlannedCase, broken: boolean): string[] {
  const urgency = scenario.urgency_classes.find((entry) => entry.id === item.urgency_id);
  return [
    item.procedure ?? '',
    nameOf(scenario.surgeons.find((entry) => entry.id === item.surgeon_id), item.surgeon_id),
    [t('unit.minutes', { count: t.number(item.minutes) }), nameOf(urgency, item.urgency_id)].join(' · '),
    broken ? t('desk.broken') : '', item.late ? t('desk.late') : '', item.kept ? t('desk.kept') : '', item.moved ? t('desk.moved') : '',
  ].filter(Boolean);
}

interface Tip { left: number; top: number; above: boolean; title: string; lines: string[] }

/** The plan: rooms and days, in each session its cases, as high as they are long. */
export function Plan({ t, scenario, dates, schedule, breaches, lit, open, dark, asked, live, onCase, onPlace }: {
  t: Translator; scenario: Scenario; dates: string[]; schedule: Schedule; breaches: Set<string>; dark: boolean;
  /** The cases that stand out, or `null` for all. */
  lit: Set<string> | null;
  open: OpenCase | null;
  /** The case a list asked to show. */
  asked: { id: string | null; at: number };
  live: boolean;
  onCase: (id: string, byKeyboard: boolean) => void; onPlace: (option: MoveOption) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const moving = open?.moving ? open : null;
  const options = useMemo(() => (moving ? new Map((moving.options?.options ?? []).map((item) => [placeKey(item), item])) : null), [moving?.options, moving !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = useMemo(() => [...(options?.values() ?? [])].filter((item) => !item.current && !item.blockers.length).reduce<MoveOption | null>((least, item) => (!least || item.cost_change < least.cost_change ? item : least), null), [options]);
  const holidays = useMemo(() => new Set(scenario.holidays), [scenario.holidays]);
  const specialties = useMemo(() => new Map(scenario.specialties.map((item) => [item.id, nameOf(item, item.id)])), [scenario.specialties]);
  const frozenEnd = addDays(scenario.start_date, scenario.planning.freeze_days);
  const cases = useMemo(() => new Map([...schedule.cells.values()].flat().flatMap((block) => block.cases).map((item) => [item.case_id, item])), [schedule]);

  // One case can be reached with Tab, the others from there with the arrow keys.
  useEffect(() => {
    const table = box.current?.querySelector('table');
    if (table && !table.querySelector(`${STOP}[tabindex="0"]`)) table.querySelector(STOP)?.setAttribute('tabindex', '0');
  });
  const enter = (to: HTMLElement | null | undefined) => {
    if (!to || !box.current) return;
    for (const other of box.current.querySelectorAll(`${STOP}[tabindex="0"]`)) other.setAttribute('tabindex', '-1');
    to.setAttribute('tabindex', '0');
    to.focus({ preventScroll: true });
    showInside(box.current, to, COVERED);
  };
  const show = (id: string | null | undefined) => {
    const block = id && box.current?.querySelector(`[data-case="${CSS.escape(id)}"]`);
    if (block) showInside(box.current!, block, COVERED);
  };
  useEffect(() => { show(open?.id); }, [open?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (asked.at) show(asked.id); }, [asked.at]); // eslint-disable-line react-hooks/exhaustive-deps

  const pointAt = (event: { target: EventTarget }) => {
    const on = (event.target as Element).closest?.<HTMLElement>('[data-case],[data-tip]');
    if (!on) { setTip(null); return; }
    const item = on.dataset.case ? cases.get(on.dataset.case) : undefined;
    const [title, ...lines] = item ? [t('case.title', { id: item.case_id }), ...caseLines(t, scenario, item, breaches.has(item.case_id))] : (on.dataset.tip ?? '').split('\n');
    const at = on.getBoundingClientRect();
    const above = at.top > 230;
    setTip({ left: Math.min(window.innerWidth - 165, Math.max(165, at.left + at.width / 2)), top: above ? at.top - 7 : at.bottom + 7, above, title, lines });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const on = (event.target as Element).closest<HTMLElement>(STOP);
    const cell = on?.closest('td');
    if (!on || !cell) return;
    const row = cell.parentElement!;
    const stops = (element: Element) => [...element.querySelectorAll<HTMLElement>(STOP)];
    const beside = (by: 1 | -1) => {
      const column = [...row.parentElement!.children].flatMap((item) => stops(item.children[cell.cellIndex]));
      return column[column.indexOf(on) + by];
    };
    const along = (by: 1 | -1) => {
      const middle = (element: Element) => { const at = element.getBoundingClientRect(); return at.top + at.height / 2; };
      for (let index = cell.cellIndex + by; index > 0 && index < row.children.length; index += by) {
        const there = stops(row.children[index]);
        if (there.length) return there.reduce((near, item) => (Math.abs(middle(item) - middle(on)) < Math.abs(middle(near) - middle(on)) ? item : near));
      }
      return null;
    };
    const to = { ArrowRight: () => along(1), ArrowLeft: () => along(-1), ArrowDown: () => beside(1), ArrowUp: () => beside(-1), Home: () => stops(row)[0], End: () => stops(row).at(-1) }[event.key];
    if (to) { event.preventDefault(); enter(to()); }
  };
  const onClick = (event: MouseEvent) => {
    const on = (event.target as Element).closest<HTMLElement>(STOP);
    if (!on || !live) return;
    setTip(null);
    const option = on.dataset.place ? options?.get(on.dataset.place) : undefined;
    if (option) onPlace(option);
    // A key press on a button is a click without a pointer.
    else if (on.dataset.case && !moving) { enter(on); onCase(on.dataset.case, event.detail === 0); }
  };

  return (
    <div className="grid-scroll" ref={box as RefObject<HTMLDivElement>} onScroll={() => tip && setTip(null)}>
      <table className={`plan ${moving ? 'is-moving' : ''}`} aria-label={t('desk.title')} style={{ minWidth: `calc(var(--name) + ${dates.length * DAY_WIDTH}px)` }}
        onClick={onClick} onKeyDown={onKeyDown} onMouseOver={pointAt} onMouseLeave={() => setTip(null)} onFocus={(event) => { if ((event.target as Element).matches?.(':focus-visible')) pointAt(event); }} onBlur={() => setTip(null)}>
        <colgroup><col className="col-name" />{dates.map((date) => <col key={date} />)}</colgroup>
        <thead>
          <tr>
            <th scope="col" className="plan-room">{t('desk.room')}</th>
            {dates.map((date, index) => {
              const frozen = date < frozenEnd;
              const notes = [holidays.has(date) && t('desk.holiday'), frozen && t('desk.frozen_day')].filter(Boolean).join('. ');
              return (
                <th key={date} scope="col" className={[dayClass(date, holidays), frozen ? 'is-frozen' : '', schedule.openDays.has(date) ? '' : 'is-shut'].filter(Boolean).join(' ') || undefined} data-tip={notes ? `${t.day(date, 'long')}\n${notes}` : undefined}>
                  {(index === 0 || date.endsWith('-01')) && <i>{t.day(date, 'month')}</i>}
                  <small>{t.day(date, 'weekday')}</small><b>{Number(date.slice(8))}{frozen && <Lock size={11} aria-hidden="true" />}</b>
                  {notes && <span className="sr">{notes}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {scenario.rooms.map((room) => (
            <RoomRow key={room.id} t={t} scenario={scenario} room={room} dates={dates} schedule={schedule} holidays={holidays} breaches={breaches} lit={lit} dark={dark} live={live}
              specialties={room.specialty_ids.length ? room.specialty_ids.map((id) => specialties.get(id) ?? id).join(', ') : t('desk.any_specialty')} chosen={open?.id ?? null} options={options} waiting={moving !== null && moving.options === null} best={best} />
          ))}
        </tbody>
      </table>
      {tip && <div className="day-tip" data-above={tip.above || undefined} style={{ left: tip.left, top: tip.top }} role="tooltip"><strong>{tip.title}</strong>{tip.lines.map((line) => <p key={line}>{line}</p>)}</div>}
    </div>
  );
}

export const dayClass = (date: string, holidays: Set<string>) => [weekday(date) >= 5 ? 'is-weekend' : '', holidays.has(date) ? 'is-holiday' : ''].filter(Boolean).join(' ') || undefined;

interface RowProps {
  t: Translator; scenario: Scenario; room: Room; dates: string[]; schedule: Schedule; holidays: Set<string>; breaches: Set<string>; lit: Set<string> | null; dark: boolean; live: boolean; specialties: string;
  /** The case that is looked at. */
  chosen: string | null;
  /** While a case is moved: what each session says to it. */
  options: Map<string, MoveOption> | null; waiting: boolean; best: MoveOption | null;
}

const RoomRow = memo(function RoomRow(props: RowProps) {
  const { room, dates, schedule, holidays, specialties } = props;
  // The hours stand in the sessions only where a room does not keep the same ones every day.
  const usual = usualHours(schedule, dates, room.id);
  return (
    <tr>
      <th scope="row" className="plan-room"><b>{nameOf(room, room.id)}</b><small>{specialties}</small>{usual && <small>{clock(usual.start)}–{clock(usual.end)}</small>}</th>
      {dates.map((date) => {
        const blocks = schedule.cells.get(`${date}|${room.id}`);
        return <td key={date} className={[dayClass(date, holidays), blocks ? '' : 'is-shut'].filter(Boolean).join(' ') || undefined}>{blocks?.map((block) => <Session key={block.load.session_id} {...props} block={block} timed={!usual} />)}</td>;
      })}
    </tr>
  );
});

function Session({ t, scenario, room, block, timed, breaches, lit, dark, live, chosen, options, waiting, best }: RowProps & { block: SessionBlock; timed: boolean }) {
  const { load, cases } = block;
  const { turnover_minutes: cleaning } = scenario.planning;
  const share = load.capacity ? (100 * load.load_minutes) / load.capacity : 0;
  const over = load.overtime_minutes > 0;
  const cleaned = Math.max(0, cases.length - 1) * cleaning;
  const reserve = Math.max(0, load.load_minutes - load.case_minutes - cleaned);
  const option = options?.get(placeKey(load));
  const facts = [
    `${nameOf(room, room.id)}, ${t.day(load.date)}`, t('desk.session', { from: clock(load.start), to: clock(load.end), name: load.session_id }),
    t('desk.load', { used: t.number(load.load_minutes), all: t.number(load.capacity) }), over ? t('desk.overtime', { count: t.number(load.overtime_minutes) }) : '',
  ].filter(Boolean);
  const blocked = option && !option.current && option.blockers.length > 0;
  return (
    <div className={`session ${over ? 'is-over' : ''} ${option ? (option.current ? 'is-here' : blocked ? 'is-blocked' : 'is-open') : ''}`} style={{ '--gap': `${Math.max(1, Math.round(cleaning * MINUTE))}px`, minHeight: Math.round(load.capacity * MINUTE) } as CSSProperties}>
      <div className="session-head" data-tip={facts.join('\n')} aria-label={facts.slice(1).join(', ')} role="group">{timed && <time>{clock(load.start)}–<wbr />{clock(load.end)}</time>}<b>{t.percent(over ? Math.ceil(share) : share)}</b></div>
      {cases.map((item) => <Block key={item.case_id} t={t} scenario={scenario} item={item} dark={dark} broken={breaches.has(item.case_id)} dim={lit !== null && !lit.has(item.case_id)} chosen={chosen === item.case_id} still={options !== null || waiting || !live} />)}
      {reserve > 0 && cases.length > 0 && <i className="reserve" style={{ height: Math.round(reserve * MINUTE) }} />}
      {over && <i className="session-over" style={{ height: Math.max(3, Math.round(load.overtime_minutes * MINUTE)) }} />}
      {option && (option.current ? <span className="target is-here"><b>{t('move.now')}</b></span>
        : blocked ? <span className="target is-blocked" data-tip={[`${nameOf(room, room.id)}, ${t.day(load.date)}`, ...option.blockers.map((code) => ruleName(t, code))].join('\n')}><b>{shortRule(t, option.blockers[0])}{option.blockers.length > 1 && ` +${t.number(option.blockers.length - 1)}`}</b></span>
          : <button type="button" data-go tabIndex={-1} data-place={placeKey(load)} className={`target is-open ${option === best ? 'is-best' : ''}`} aria-label={[t('move.here'), `${nameOf(room, room.id)}, ${t.day(load.date)}`, clock(load.start), signed(t, option.cost_change), option === best ? t('move.best') : ''].filter(Boolean).join(', ')} data-tip={[t('move.here'), option === best ? t('move.best') : '', t('move.points')].filter(Boolean).join('\n')}><b>{t('move.here')}</b><span>{option === best && <Star size={12} aria-hidden="true" />}{signed(t, option.cost_change)}</span></button>)}
    </div>
  );
}

function Block({ t, scenario, item, dark, broken, dim, chosen, still }: { t: Translator; scenario: Scenario; item: PlannedCase; dark: boolean; broken: boolean; dim: boolean; chosen: boolean; still: boolean }) {
  const rank = scenario.urgency_classes.findIndex((entry) => entry.id === item.urgency_id);
  const height = Math.max(LEAST, Math.round(item.minutes * MINUTE));
  const classes = ['case', broken ? 'is-broken' : item.moved ? 'is-moved' : '', item.late ? 'is-late' : '', dim ? 'is-dim' : '', chosen ? 'is-chosen' : ''].filter(Boolean).join(' ');
  const surgeon = nameOf(scenario.surgeons.find((entry) => entry.id === item.surgeon_id), item.surgeon_id);
  return (
    <button type="button" data-case={item.case_id} data-go={still ? undefined : ''} tabIndex={-1} className={classes} aria-pressed={chosen} aria-disabled={still || undefined}
      aria-label={[t('case.title', { id: item.case_id }), ...caseLines(t, scenario, item, broken)].join(', ')} style={{ ...urgencyColor(rank < 0 ? scenario.urgency_classes.length - 1 : rank, scenario.urgency_classes.length, dark), height }}>
      <span><b>{item.case_id}</b>{broken && <TriangleAlert size={12} aria-hidden="true" />}{item.kept && <Lock size={11} aria-hidden="true" />}{item.moved && <ArrowLeftRight size={12} aria-hidden="true" />}<small>{t.number(item.minutes)}</small></span>
      {height >= TWO_LINES && <em>{shortName(surgeon)}</em>}
    </button>
  );
}
