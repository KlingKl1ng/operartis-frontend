// What the page works out from the input and the roster: dates, the grid of people and days, staffing, fairness and the
// large figures.
import type { Assignment, CoverageLine, FixedDay, Gap, Placement, Result, Scenario, Shift, StaffMember, StaffSummary, Wish } from './types';

const DAY_MS = 86_400_000;

/** A date string (YYYY-MM-DD) moved by a number of days, without time zones getting in the way. */
export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 for Monday … 6 for Sunday. */
export function weekday(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

export function planningDates(scenario: Pick<Scenario, 'start_date' | 'days'>): string[] {
  return Array.from({ length: scenario.days }, (_, offset) => addDays(scenario.start_date, offset));
}

/** Clock time from minutes after midnight; times past midnight wrap round. */
export function clock(minutes: number): string {
  const inDay = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(inDay / 60)).padStart(2, '0')}:${String(inDay % 60).padStart(2, '0')}`;
}

export function shiftTimes(shift: Shift): string {
  return shift.segments.map((segment) => `${clock(segment.start)}–${clock(segment.end)}`).join(', ');
}

export const personName = (person: StaffMember) => person.name || person.id;

/** Keys "person|date" for every day of absence inside the planning period; ``unpaidOnly`` for time off that lowers the hours. */
export function absentDays(scenario: Scenario, unpaidOnly = false): Set<string> {
  const days = new Set<string>();
  const last = addDays(scenario.start_date, scenario.days - 1);
  for (const absence of scenario.absences) {
    if (unpaidOnly && absence.counts_towards_hours) continue;
    for (let date = absence.start < scenario.start_date ? scenario.start_date : absence.start; date <= absence.end && date <= last; date = addDays(date, 1)) {
      days.add(`${absence.staff_id}|${date}`);
    }
  }
  return days;
}

/** Each person's assignment per planning day; a missing day is a day off. */
export function rosterOf(scenario: Scenario, assignments: Assignment[]): Map<string, Map<string, Assignment>> {
  const grid = new Map<string, Map<string, Assignment>>(scenario.staff.map((person) => [person.id, new Map()]));
  for (const item of assignments) grid.get(item.staff_id)?.set(item.date, item);
  return grid;
}

/** Wishes keyed "person|date", and whether the roster grants them. */
export function wishState(wish: { kind: 'want' | 'avoid'; shift_id: string | null }, assignment: Assignment | undefined): boolean {
  if (wish.kind === 'want') return wish.shift_id ? assignment?.shift_id === wish.shift_id : Boolean(assignment);
  return wish.shift_id ? assignment?.shift_id !== wish.shift_id : !assignment;
}

/**
 * Only the chosen wards: their demand and patients, the people whose home ward it is,
 * and everything that names those people. Other wards drop out of the shifts and people.
 */
export function withWards(scenario: Scenario, wardIds: string[]): Scenario {
  const keep = new Set(wardIds);
  if (scenario.wards.every((ward) => keep.has(ward.id))) return scenario;
  const staff = scenario.staff
    .filter((person) => keep.has(person.home_ward_id))
    .map((person) => ({ ...person, other_ward_ids: person.other_ward_ids.filter((id) => keep.has(id)) }));
  const people = new Set(staff.map((person) => person.id));
  const named = <T extends { staff_id: string }>(rows: T[]) => rows.filter((row) => people.has(row.staff_id));
  return {
    ...scenario,
    wards: scenario.wards.filter((ward) => keep.has(ward.id)),
    shifts: scenario.shifts.map((shift) => ({ ...shift, ward_ids: shift.ward_ids && shift.ward_ids.filter((id) => keep.has(id)) })),
    staff,
    demand: scenario.demand.filter((row) => keep.has(row.ward_id)),
    patients: scenario.patients.filter((row) => keep.has(row.ward_id)),
    staffing_ratios: scenario.staffing_ratios.filter((row) => row.ward_id === null || keep.has(row.ward_id)),
    absences: named(scenario.absences),
    wishes: named(scenario.wishes),
    fixed: named(scenario.fixed).filter((row) => row.ward_id === null || keep.has(row.ward_id)),
    previous: named(scenario.previous).filter((row) => keep.has(row.ward_id)),
    time_demand: (scenario.time_demand ?? []).filter((row) => keep.has(row.ward_id)),
    rotations: (scenario.rotations ?? []).filter((group) => keep.has(group.ward_id))
      .map((group) => ({ ...group, staff_ids: group.staff_ids.filter((id) => people.has(id)) }))
      .filter((group) => group.staff_ids.length >= 2),
  };
}

/** The input as one string, to tell whether a result still belongs to it. */
export const signature = (scenario: Scenario) => JSON.stringify(scenario);

// ---- Coverage ----

export interface CoverageRow { key: string; ward_id: string; shift_id: string; skill_id: string; days: Map<string, CoverageLine>; short: number; belowPreferred: number }

/** One row per ward, shift and skill, with the most missing staff first. */
export function coverageRows(lines: CoverageLine[]): CoverageRow[] {
  const rows = new Map<string, CoverageRow>();
  for (const line of lines) {
    const key = `${line.ward_id}|${line.shift_id}|${line.skill_id}`;
    let row = rows.get(key);
    if (!row) {
      row = { key, ward_id: line.ward_id, shift_id: line.shift_id, skill_id: line.skill_id, days: new Map(), short: 0, belowPreferred: 0 };
      rows.set(key, row);
    }
    row.days.set(line.date, line);
    row.short += Math.max(0, line.minimum - line.planned);
    row.belowPreferred += Math.max(0, line.preferred - Math.max(line.planned, line.minimum));
  }
  return [...rows.values()].sort((a, b) => b.short - a.short || b.belowPreferred - a.belowPreferred || a.key.localeCompare(b.key));
}

export type CellTone = 'short' | 'below' | 'met' | 'extra' | 'none';
export function coverageTone(line: CoverageLine | undefined): CellTone {
  if (!line || (line.minimum === 0 && line.preferred === 0 && line.planned === 0)) return 'none';
  if (line.planned < line.minimum) return 'short';
  if (line.planned < line.preferred) return 'below';
  if (line.planned > line.preferred) return 'extra';
  return 'met';
}

/** Gaps by key "date|ward|shift|skill", for the reasons shown next to a short cell. */
export const gapIndex = (gaps: Gap[]) => new Map(gaps.map((gap) => [`${gap.date}|${gap.ward_id}|${gap.shift_id}|${gap.skill_id}`, gap]));

// ---- Fairness and KPIs ----

export interface Spread { min: number; max: number }
export function spread(values: number[]): Spread | null {
  return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
}

/** The share of the minimum staffing as it is shown: 100 % only when nobody is missing. */
export const coverShown = (percent: number, missing: number) => (missing ? Math.min(99.9, Math.round(percent * 10) / 10) : 100);

export interface Kpis {
  coverPercent: number;
  required: number;
  missing: number;
  belowPreferred: number;
  breaches: number;
  openPoints: number;
  overtimeHours: number;
  peopleOver: number;
  wishesMet: number;
  wishesTotal: number;
  weekends: Spread | null;
  nights: Spread | null;
}

export function kpis(result: Result): Kpis {
  const { coverage, staff, breaches, open_points, missing_staff } = result.verification;
  const required = coverage.reduce((sum, line) => sum + line.minimum, 0);
  const belowPreferred = coverage.reduce((sum, line) => sum + Math.max(0, line.preferred - Math.max(line.planned, line.minimum)), 0);
  const over = staff.map((row) => Math.max(0, row.worked_minutes - row.target_minutes));
  const nightWorkers = staff.filter((row) => row.nights > 0);
  return {
    coverPercent: required ? (100 * (required - missing_staff)) / required : 100,
    required,
    missing: missing_staff,
    belowPreferred,
    breaches: breaches.length,
    openPoints: open_points.length,
    overtimeHours: over.reduce((sum, value) => sum + value, 0) / 60,
    peopleOver: over.filter((value) => value > 0).length,
    wishesMet: staff.reduce((sum, row) => sum + row.wishes_met, 0),
    wishesTotal: staff.reduce((sum, row) => sum + row.wishes_total, 0),
    weekends: spread(staff.filter((row) => row.shifts > 0).map((row) => row.weekends)),
    nights: spread(nightWorkers.map((row) => row.nights)),
  };
}

export type FairnessKey = 'name' | 'ward' | 'hours' | 'difference' | 'shifts' | 'nights' | 'weekends' | 'holidays' | 'wishes';
export interface FairnessRow { person: StaffMember; summary: StaffSummary; difference: number }

export function fairnessRows(scenario: Scenario, staff: StaffSummary[], key: FairnessKey, descending: boolean): FairnessRow[] {
  const people = new Map(scenario.staff.map((person) => [person.id, person]));
  const rows = staff
    .filter((summary) => people.has(summary.staff_id))
    .map((summary) => ({ person: people.get(summary.staff_id)!, summary, difference: summary.worked_minutes - summary.target_minutes }));
  const value = (row: FairnessRow): number | string => {
    switch (key) {
      case 'name': return personName(row.person).toLowerCase();
      case 'ward': return row.person.home_ward_id;
      case 'hours': return row.summary.worked_minutes;
      case 'difference': return row.difference;
      case 'shifts': return row.summary.shifts;
      case 'nights': return row.summary.nights;
      case 'weekends': return row.summary.weekends;
      case 'holidays': return row.summary.holidays;
      case 'wishes': return row.summary.wishes_total ? row.summary.wishes_met / row.summary.wishes_total : 2;
    }
  };
  return rows.sort((a, b) => {
    const left = value(a);
    const right = value(b);
    const order = typeof left === 'string' ? left.localeCompare(String(right)) : left - (right as number);
    return (descending ? -order : order) || a.person.id.localeCompare(b.person.id);
  });
}

/** Before a run: the contract hours of the period. Leave counts as worked; unpaid time off does not. */
export function targetMinutes(scenario: Scenario, person: StaffMember, unpaid: Set<string>): number {
  const present = planningDates(scenario).filter((date) => !unpaid.has(`${person.id}|${date}`)).length;
  return (person.contract.weekly_minutes * present) / 7;
}

// ---------------- Edits by hand ----------------

/** The roster with one person's day replaced: by a shift, or by a day off (``null``). */
export function setCell(assignments: Assignment[], staffId: string, date: string, choice: Placement | null): Assignment[] {
  const others = assignments.filter((item) => !(item.staff_id === staffId && item.date === date));
  return choice ? [...others, { staff_id: staffId, date, shift_id: choice.shift_id, ward_id: choice.ward_id, skill_id: choice.skill_id }] : others;
}

/** Locked days with one day locked to what it holds now (a shift, or a day off), or unlocked. */
export function withLock(fixed: FixedDay[], staffId: string, date: string, holds: Placement | null, lock: boolean): FixedDay[] {
  const others = fixed.filter((day) => !(day.staff_id === staffId && day.date === date));
  if (!lock) return others;
  return [...others, holds
    ? { staff_id: staffId, date, shift_id: holds.shift_id, ward_id: holds.ward_id, skill_id: holds.skill_id }
    : { staff_id: staffId, date, shift_id: null, ward_id: null, skill_id: null }];
}

/** "person|date" of each day a repair moved, not counting what the absence itself took away. */
export function movedCells(result: Result | null): Set<string> {
  return new Set((result?.repair?.changes ?? []).filter((change) => !change.absent || change.after.length > 0)
    .map((change) => `${change.staff_id}|${change.date}`));
}

// ---------------- The staffing of a ward, day by day ----------------

/** One ward on one day: how many are needed and planned, how many are missing and how many below the preferred number. */
export interface WardDay { minimum: number; covered: number; missing: number; below: number }

/** The staffing of every ward per day, by "ward|date". A shift with more people than needed does not make up for another. */
export function wardDays(lines: CoverageLine[]): Map<string, WardDay> {
  const days = new Map<string, WardDay>();
  for (const line of lines) {
    if (!line.minimum && !line.preferred) continue;
    const key = `${line.ward_id}|${line.date}`;
    const day = days.get(key) ?? { minimum: 0, covered: 0, missing: 0, below: 0 };
    day.minimum += line.minimum;
    day.covered += Math.min(line.planned, line.minimum);
    day.missing += Math.max(0, line.minimum - line.planned);
    day.below += Math.max(0, line.preferred - Math.max(line.planned, line.minimum));
    days.set(key, day);
  }
  return days;
}

/** What the marks on one day of one person stand for. */
export interface CellState { assignment?: Assignment; absent: boolean; wish: Wish | null; granted: boolean | null; lock: FixedDay | null; moved: boolean; broken: boolean; away: boolean }

/** Everything the roster shows, looked up by "person|date". */
export interface Grid { cell: (person: StaffMember, date: string) => CellState; summary: Map<string, StaffSummary>; lent: boolean; moved: boolean; broken: boolean }

export function gridOf(scenario: Scenario, result: Result | null): Grid {
  const roster = rosterOf(scenario, result?.assignments ?? []);
  const absent = absentDays(scenario);
  const wishes = new Map(scenario.wishes.map((wish) => [`${wish.staff_id}|${wish.date}`, wish]));
  const locks = new Map(scenario.fixed.map((day) => [`${day.staff_id}|${day.date}`, day]));
  const moved = movedCells(result);
  const broken = new Set((result?.verification.breaches ?? []).filter((item) => item.staff_id && item.date).map((item) => `${item.staff_id}|${item.date}`));
  const home = new Map(scenario.staff.map((person) => [person.id, person.home_ward_id]));
  return {
    summary: new Map(result?.verification.staff.map((row) => [row.staff_id, row])),
    lent: (result?.assignments ?? []).some((item) => item.ward_id !== home.get(item.staff_id)),
    moved: moved.size > 0,
    broken: broken.size > 0,
    cell: (person, date) => {
      const key = `${person.id}|${date}`;
      const assignment = roster.get(person.id)?.get(date);
      const wish = wishes.get(key) ?? null;
      return {
        assignment, wish, absent: absent.has(key), granted: wish && result ? wishState(wish, assignment) : null, lock: locks.get(key) ?? null,
        moved: moved.has(key), broken: broken.has(key), away: assignment !== undefined && assignment.ward_id !== person.home_ward_id,
      };
    },
  };
}

/** The people a search and the chosen ward and role leave: whoever may work on the ward and has the role. */
export function peopleShown(scenario: Scenario, ward: string, skill: string, words: string): StaffMember[] {
  const wanted = words.trim().toLowerCase();
  return scenario.staff.filter((person) => (!ward || person.home_ward_id === ward || person.other_ward_ids.includes(ward))
    && (!skill || person.skills.some((held) => held.skill_id === skill))
    && (!wanted || `${person.id} ${person.name ?? ''}`.toLowerCase().includes(wanted)));
}

/** How many people share each value, for a row of dots: [value, people], from the smallest to the largest. */
export function shared<T>(rows: T[], value: (row: T) => number): Array<[number, T[]]> {
  const found = new Map<number, T[]>();
  for (const row of rows) { const at = value(row); found.set(at, [...(found.get(at) ?? []), row]); }
  return [...found].sort((a, b) => a[0] - b[0]);
}
