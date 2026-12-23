// One day of one ward: who works when, breaks, and how many people are at work against how many are needed.
import { addDays, weekday } from './roster';
import type { Assignment, BreakGap, CoverageLine, Scenario, Segment, Shift, StaffMember, TimeDemand } from './types';

export const DAY = 1440;
/** The day view is the calendar day; a night shift from the day before is shown from midnight. */
export const WINDOW: Segment = { start: 0, end: DAY };
export const STEP = 5;

export interface DayBar {
  person: StaffMember;
  assignment: Assignment;
  shift: Shift;
  /** Working parts and breaks in minutes from midnight of the shown day, cut to the window. */
  segments: Segment[];
  breaks: Segment[];
  /** Standby at home: shown, but not counted as at work. */
  standby: boolean;
  /** The shift began the day before. */
  fromYesterday: boolean;
}

const clip = (part: Segment, window: Segment): Segment | null => {
  const start = Math.max(part.start, window.start);
  const end = Math.min(part.end, window.end);
  return end > start ? { start, end } : null;
};

/** Where the breaks of an assignment lie, from the start of its shift; missing starts are left out. */
export function breakTimes(shift: Shift, assignment: Assignment): Segment[] {
  const starts = assignment.break_starts ?? [];
  const begin = shift.segments[0]?.start ?? 0;
  return shift.breaks.flatMap((pause, index) => (starts[index] === undefined || starts[index] === null
    ? [] : [{ start: begin + starts[index], end: begin + starts[index] + pause.minutes }]));
}

export function dayBars(scenario: Scenario, assignments: Assignment[], date: string, wardId: string, skillId: string): DayBar[] {
  const shifts = new Map(scenario.shifts.map((shift) => [shift.id, shift]));
  const people = new Map(scenario.staff.map((person) => [person.id, person]));
  const yesterday = addDays(date, -1);
  const bars: DayBar[] = [];
  for (const assignment of assignments) {
    if (assignment.ward_id !== wardId || (skillId && assignment.skill_id !== skillId)) continue;
    const offset = assignment.date === date ? 0 : assignment.date === yesterday ? -DAY : null;
    const shift = shifts.get(assignment.shift_id);
    const person = people.get(assignment.staff_id);
    if (offset === null || !shift || !person) continue;
    const move = (part: Segment) => clip({ start: part.start + offset, end: part.end + offset }, WINDOW);
    const segments = shift.segments.map(move).filter((part): part is Segment => part !== null);
    if (!segments.length) continue;
    const breaks = breakTimes(shift, assignment).map(move).filter((part): part is Segment => part !== null);
    bars.push({ person, assignment, shift, segments, breaks, standby: shift.kind === 'standby', fromYesterday: offset < 0 });
  }
  return bars.sort((a, b) => a.segments[0].start - b.segments[0].start || a.shift.id.localeCompare(b.shift.id)
    || (a.person.name ?? a.person.id).localeCompare(b.person.name ?? b.person.id));
}

const slots = () => Math.ceil((WINDOW.end - WINDOW.start) / STEP);
const fill = (line: number[], part: Segment, value: number, combine: (old: number, value: number) => number) => {
  const first = Math.max(0, Math.floor((part.start - WINDOW.start) / STEP));
  const last = Math.min(line.length, Math.ceil((part.end - WINDOW.start) / STEP));
  for (let slot = first; slot < last; slot += 1) line[slot] = combine(line[slot], value);
};

/** People at work and not on break, per five minutes of the window. */
export function presence(bars: DayBar[]): number[] {
  const line = new Array<number>(slots()).fill(0);
  for (const bar of bars) {
    if (bar.standby) continue;
    for (const part of bar.segments) fill(line, part, 1, (old, value) => old + value);
    for (const pause of bar.breaks) fill(line, pause, -1, (old, value) => old + value);
  }
  return line;
}

/** People on break, per five minutes of the window. */
export function onBreak(bars: DayBar[]): number[] {
  const line = new Array<number>(slots()).fill(0);
  for (const bar of bars) for (const pause of bar.breaks) fill(line, pause, 1, (old, value) => old + value);
  return line;
}

/** 0: does not apply; 1: through the weekday; 2: through the exact date (exact dates win). */
function applies(row: TimeDemand, date: string, holidays: Set<string>): number {
  if (row.dates?.length) return row.dates.includes(date) ? 2 : 0;
  if (!row.weekdays?.includes(weekday(date))) return 0;
  return row.include_holidays || !holidays.has(date) ? 1 : 0;
}

/**
 * People needed per five minutes. A ward and skill given by time of day uses that curve; one given by
 * shift uses the minimum of every shift that is on at the time, from the coverage of the result.
 */
export function needed(scenario: Scenario, coverage: CoverageLine[], date: string, wardId: string, skillId: string): number[] {
  const line = new Array<number>(slots()).fill(0);
  const holidays = new Set(scenario.holidays);
  const timed = (scenario.time_demand ?? []).filter((row) => row.ward_id === wardId && (!skillId || row.skill_id === skillId));
  const curveSkills = new Set(timed.map((row) => row.skill_id));
  for (const skill of curveSkills) {
    const own = new Array<number>(slots()).fill(0);
    for (const [day, offset] of [[addDays(date, -1), -DAY], [date, 0]] as const) {
      const ranked = timed.filter((row) => row.skill_id === skill).map((row) => [applies(row, day, holidays), row] as const);
      const best = Math.max(0, ...ranked.map(([rank]) => rank));
      for (const [rank, row] of ranked) {
        if (rank && rank === best) fill(own, { start: row.start + offset, end: row.end + offset }, row.people, Math.max);
      }
    }
    own.forEach((value, slot) => { line[slot] += value; });
  }
  const shifts = new Map(scenario.shifts.map((shift) => [shift.id, shift]));
  const yesterday = addDays(date, -1);
  for (const row of coverage) {
    if (row.ward_id !== wardId || (skillId && row.skill_id !== skillId) || curveSkills.has(row.skill_id) || !row.minimum) continue;
    const offset = row.date === date ? 0 : row.date === yesterday ? -DAY : null;
    const shift = shifts.get(row.shift_id);
    if (offset === null || !shift || shift.kind === 'standby') continue;
    for (const part of shift.segments) fill(line, { start: part.start + offset, end: part.end + offset }, row.minimum, (old, value) => old + value);
  }
  return line;
}

/** Break gaps of the day and the night before, in minutes from midnight of the shown day. */
export function dayBreakGaps(gaps: BreakGap[], date: string, wardId: string, skillId: string): BreakGap[] {
  const yesterday = addDays(date, -1);
  return gaps.flatMap((gap) => {
    if (gap.ward_id !== wardId || (skillId && gap.skill_id !== skillId)) return [];
    const offset = gap.date === date ? 0 : gap.date === yesterday ? -DAY : null;
    if (offset === null) return [];
    const part = clip({ start: gap.start + offset, end: gap.end + offset }, WINDOW);
    return part ? [{ ...gap, ...part }] : [];
  });
}

/** Runs of equal values, for drawing a step line: [first slot, slot after the last, value]. */
export function steps(line: number[]): Array<[number, number, number]> {
  const runs: Array<[number, number, number]> = [];
  line.forEach((value, slot) => {
    const last = runs[runs.length - 1];
    if (last && last[2] === value) last[1] = slot + 1;
    else runs.push([slot, slot + 1, value]);
  });
  return runs;
}
