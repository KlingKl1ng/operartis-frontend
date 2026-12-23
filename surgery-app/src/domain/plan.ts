// What the page works out from the input and a checked plan. No drawing here, so it can be tested alone.
import type {
  BedDay, Case, Checked, Closure, Finding, MoveOption, Placement, PlannedCase, RosterLink, Row, SavedRoster, Scenario, SessionLoad, SurgeonLoad, TheatreDemand, WaitingCase,
} from './types';

const DAY = 86_400_000;
const parse = (iso: string) => { const [year, month, day] = iso.split('-').map(Number); return Date.UTC(year, month - 1, day); };
export const addDays = (iso: string, days: number) => new Date(parse(iso) + days * DAY).toISOString().slice(0, 10);
/** 0 is Monday, as in the input format. */
export const weekday = (iso: string) => (new Date(parse(iso)).getUTCDay() + 6) % 7;
export const planningDates = (scenario: Scenario) => Array.from({ length: scenario.days }, (_, index) => addDays(scenario.start_date, index));
export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export const signature = (scenario: Scenario) => JSON.stringify(scenario);
export const nameOf = (item: { id: string; name: string | null } | undefined, id: string) => item?.name || id;

/** The part of a person's name that fits a small block: the family name of "Meyer, Anna", the last word of "Dr. Anna Meyer". */
export function shortName(name: string): string {
  const [family, given] = name.split(',');
  const last = given === undefined ? name.trim().split(/\s+/).at(-1)! : family.trim();
  return last.length > 2 ? last : name;
}

/** The dates patients already know, inside the planning period: the plan as it stands before a run. */
export function published(scenario: Scenario): Row[] {
  const last = addDays(scenario.start_date, scenario.days - 1);
  return scenario.cases
    .filter((item) => item.planned && item.planned.date >= scenario.start_date && item.planned.date <= last)
    .map((item) => ({ case_id: item.id, ...item.planned! }));
}

// ---- The plan on the page, and changes to it by hand ----

/** The input without the dates already given and the locks: what a plan was made for. Marking dates as given or locking a case does not make a plan out of date. */
export const settingsSignature = (scenario: Scenario) =>
  JSON.stringify({ ...scenario, cases: scenario.cases.map(({ planned: _planned, locked: _locked, ...rest }) => rest) });
export const rowsOf = (assignments: Row[]): Row[] => assignments.map(({ case_id, date, room_id, session_id }) => ({ case_id, date, room_id, session_id }));
/** One text per plan, whatever the order of its rows: tells whether the plan on the page is the one kept in the library. */
export const planKey = (rows: Row[]) =>
  JSON.stringify(rowsOf(rows).sort((a, b) => a.case_id.localeCompare(b.case_id)).map((row) => [row.case_id, row.date, row.room_id, row.session_id]));
/** The plan with one case somewhere else; ``null`` takes it off the plan. */
export function moveRow(rows: Row[], caseId: string, place: Placement | null): Row[] {
  const others = rows.filter((row) => row.case_id !== caseId);
  return place ? [...others, { case_id: caseId, date: place.date, room_id: place.room_id, session_id: place.session_id }] : others;
}
/** Locks a case at ``place``, which becomes its given date, or takes the lock off (the given date stays). */
export function lockCase(scenario: Scenario, caseId: string, place: Placement | null): Scenario {
  return { ...scenario, cases: scenario.cases.map((item) => (item.id !== caseId ? item
    : place ? { ...item, planned: { date: place.date, room_id: place.room_id, session_id: place.session_id }, locked: true } : { ...item, locked: false })) };
}
/** The sessions open for a case besides its own, the one that costs the plan least first. */
export const openOptions = (options: MoveOption[]): MoveOption[] =>
  options.filter((item) => !item.current && !item.blockers.length).sort((a, b) => a.cost_change - b.cost_change || a.date.localeCompare(b.date));
/** The planned cases a broken rule points at: by name, by their surgeon's day, or by their session. Bed and team breaches belong to a day, not to one case. */
function casesOf(finding: Finding, checked: Checked): string[] {
  if (finding.case_id) return [finding.case_id];
  return checked.assignments.filter((item) => item.date === finding.date
    && (finding.surgeon_id ? item.surgeon_id === finding.surgeon_id : finding.room_id === item.room_id && finding.session_id === item.session_id)).map((item) => item.case_id);
}
export const breachCases = (checked: Checked | null): Set<string> => new Set(checked?.verification.findings.flatMap((finding) => casesOf(finding, checked)));
/** What is wrong with the place of one case. */
export const findingsFor = (checked: Checked | null, caseId: string): Finding[] => checked?.verification.findings.filter((finding) => casesOf(finding, checked).includes(caseId)) ?? [];

// ---- Reported changes: a surgeon away, a room closed ----

export interface Absence { surgeon_id: string; start: string; end: string }
/** Days a surgeon is away inside the planning period, runs of days as one row. */
export function absences(scenario: Scenario): Absence[] {
  const last = addDays(scenario.start_date, scenario.days - 1);
  const rows: Absence[] = [];
  for (const surgeon of scenario.surgeons) {
    let open: Absence | null = null;
    for (const date of [...new Set(surgeon.unavailable)].filter((day) => day >= scenario.start_date && day <= last).sort()) {
      if (open && addDays(open.end, 1) === date) open.end = date;
      else rows.push(open = { surgeon_id: surgeon.id, start: date, end: date });
    }
  }
  return rows;
}
/** Marks a surgeon away from ``start`` to ``end``, or back. A row of exact minutes for such a day would win over the absence, so it goes. */
export function setAway(scenario: Scenario, surgeonId: string, start: string, end: string, away: boolean): Scenario {
  const days = new Set<string>();
  for (let date = start; date <= end; date = addDays(date, 1)) days.add(date);
  return {
    ...scenario,
    surgeons: scenario.surgeons.map((item) => (item.id !== surgeonId ? item
      : { ...item, unavailable: away ? [...new Set([...item.unavailable, ...days])].sort() : item.unavailable.filter((day) => !days.has(day)) })),
    surgeon_days: away ? scenario.surgeon_days.filter((item) => item.surgeon_id !== surgeonId || !days.has(item.date)) : scenario.surgeon_days,
    // The same for the rows a Workforce roster stands in for, so the absence still holds once the roster is taken off.
    roster: away && scenario.roster
      ? { ...scenario.roster, replaced_surgeon_days: scenario.roster.replaced_surgeon_days.filter((item) => item.surgeon_id !== surgeonId || !days.has(item.date)) }
      : scenario.roster,
  };
}
/** Closures that touch the planning period, with their place in the input so one can be taken out. */
export function closuresInPeriod(scenario: Scenario): Array<Closure & { index: number }> {
  const last = addDays(scenario.start_date, scenario.days - 1);
  return scenario.closures.map((item, index) => ({ ...item, index })).filter((item) => item.end >= scenario.start_date && item.start <= last);
}

// ---- The link to Workforce Scheduling ----

/** The input as it was before a roster was read: its own surgeon days and team limits. The server's ``unlink``. */
export function unlinkRoster(scenario: Scenario): Scenario {
  const link = scenario.roster;
  return link ? { ...scenario, surgeon_days: link.replaced_surgeon_days, team_limits: link.replaced_team_limits, roster: null } : scenario;
}
/** What the rows read from a roster depend on besides the roster: the period, and each surgeon's own limit and absences. A change means reading again. */
export const rosterBasis = (scenario: Scenario) =>
  JSON.stringify([scenario.start_date, scenario.days, scenario.surgeons.map((item) => [item.id, item.max_minutes_per_day, [...item.unavailable].sort()])]);
/** A roster of the same Workforce input saved after the one in use, if there is one: the newest. */
export function newerRoster(rosters: SavedRoster[], link: RosterLink | null): SavedRoster | null {
  if (!link) return null;
  const newest = rosters.filter((item) => item.input_id === link.input_id).reduce<SavedRoster | null>((best, item) => (!best || item.saved_at > best.saved_at ? item : best), null);
  return newest && newest.roster_id !== link.roster_id && newest.saved_at > link.saved_at ? newest : null;
}
export interface DemandLine { date: string; start: number; end: number; rooms: number; people: number[] }
/** The theatre staff a plan needs as one line per day and time, with the people of each team role in the team's order. A day without a case has one line with nobody. */
export function demandLines(demand: TheatreDemand): DemandLine[] {
  return demand.days.flatMap((day) => (day.windows.length
    ? day.windows.map((window) => ({ date: day.date, ...window, people: demand.team.map((role) => window.rooms * role.per_room) }))
    : [{ date: day.date, start: 0, end: 0, rooms: 0, people: demand.team.map(() => 0) }]));
}
interface DemandRow { ward_id: string; skill_id: string; dates?: string[] | null; [key: string]: unknown }
/**
 * A Workforce input with the staffing times of a plan. Lines the theatre team already has for exact dates of the plan
 * make way, so saving twice does not count twice; lines for weekdays stay, since an exact date wins over them.
 * ``lines``: how many were added; days outside the Workforce input's own period are left out.
 */
export function withDemand<T extends { start_date: string; days: number; time_demand?: DemandRow[] }>(input: T, demand: TheatreDemand): { scenario: T; lines: number } {
  const last = addDays(input.start_date, input.days - 1);
  const roles = new Set(demand.team.map((role) => role.skill_id));
  const kept = (input.time_demand ?? []).flatMap((row) => {
    if (row.ward_id !== demand.ward_id || !roles.has(row.skill_id) || !row.dates?.length) return [row];
    const dates = row.dates.filter((date) => date < demand.first_day || date > demand.last_day);
    return dates.length ? [{ ...row, dates }] : [];
  });
  const added = demand.time_demand.flatMap((row) => {
    const dates = row.dates.filter((date) => date >= input.start_date && date <= last);
    return dates.length ? [{ ...row, dates }] : [];
  });
  return { scenario: { ...input, time_demand: [...kept, ...added] }, lines: added.length };
}

// ---- Urgency ----

/** The place of each urgency class in the input's order; a case without a known class counts as the last. */
export function urgencyRanks(scenario: Scenario): (id: string | null) => number {
  const ranks = new Map(scenario.urgency_classes.map((item, index) => [item.id, index]));
  const last = scenario.urgency_classes.length - 1;
  return (id) => (id !== null && ranks.has(id) ? ranks.get(id)! : last);
}

// ---- Schedule ----

export interface SessionBlock { load: SessionLoad; cases: PlannedCase[] }
export interface Schedule {
  /** Sessions of a room on a day, by "date|room", in order of their start. */
  cells: Map<string, SessionBlock[]>;
  /** Days on which at least one room is open. */
  openDays: Set<string>;
}

export function scheduleOf(checked: Checked): Schedule {
  const blocks = new Map<string, SessionBlock>();
  const cells = new Map<string, SessionBlock[]>();
  const openDays = new Set<string>();
  for (const load of [...checked.verification.sessions].sort((a, b) => a.start - b.start)) {
    const block = { load, cases: [] as PlannedCase[] };
    blocks.set(`${load.date}|${load.room_id}|${load.session_id}`, block);
    const key = `${load.date}|${load.room_id}`;
    cells.set(key, [...(cells.get(key) ?? []), block]);
    openDays.add(load.date);
  }
  // A published date in a session that is not open has no place in the grid; the input check names it.
  for (const item of checked.assignments) blocks.get(`${item.date}|${item.room_id}|${item.session_id}`)?.cases.push(item);
  return { cells, openDays };
}

/** The times of a room when all its sessions in the plan have the same, so that they need not stand in every session. */
export function usualHours(schedule: Schedule, dates: string[], roomId: string): { start: number; end: number } | null {
  let usual: { start: number; end: number } | null = null;
  for (const date of dates) {
    const blocks = schedule.cells.get(`${date}|${roomId}`) ?? [];
    for (const { load: { start, end } } of blocks) {
      if (usual && (usual.start !== start || usual.end !== end)) return null;
      usual = { start, end };
    }
  }
  return usual;
}

/** What is asked for when only some cases are to stand out. */
export interface CaseFilter { words: string; specialty: string; surgeon: string }
/** Whether a case is one of those looked for, or `null` when nothing is looked for. */
export function caseFilter(scenario: Scenario, { words, specialty, surgeon }: CaseFilter): ((item: Pick<Case, 'surgeon_id' | 'specialty_id' | 'procedure'>, id: string) => boolean) | null {
  const asked = words.trim().toLowerCase();
  if (!asked && !specialty && !surgeon) return null;
  const names = new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)]));
  return (item, id) => (!specialty || item.specialty_id === specialty) && (!surgeon || item.surgeon_id === surgeon)
    && (!asked || `${id} ${item.procedure ?? ''} ${names.get(item.surgeon_id) ?? ''}`.toLowerCase().includes(asked));
}

// ---- Waiting list ----

export interface WaitingRow { case: Case; rank: number; reasons: Array<[string, number]>; possible: number; free: number; known: boolean }

/** Cases without a place, most urgent first, then by due date. ``reasons``: rule codes, the one closing most sessions first. */
export function waitingRows(scenario: Scenario, checked: Checked | null): WaitingRow[] {
  const placed = new Set((checked?.assignments ?? []).map((item) => item.case_id));
  const waiting = new Map<string, WaitingCase>((checked?.verification.waiting ?? []).map((item) => [item.case_id, item]));
  const rank = urgencyRanks(scenario);
  return scenario.cases.filter((item) => !placed.has(item.id)).map((item) => {
    const row = waiting.get(item.id);
    return {
      case: item, rank: rank(item.urgency_id), known: Boolean(row), possible: row?.sessions_possible ?? 0, free: row?.sessions_free ?? 0,
      reasons: Object.entries(row?.blocked_by ?? {}).sort((a, b) => b[1] - a[1]),
    };
  }).sort((a, b) => a.rank - b.rank || (a.case.due_date ?? '9999').localeCompare(b.case.due_date ?? '9999') || a.case.id.localeCompare(b.case.id));
}

// ---- Beds ----

/** The number of ward beds up to which a night counts as comfortable, or ``null`` without a ward limit. */
export const wardTarget = (day: BedDay, scenario: Scenario) => (day.ward_free === null ? null : day.ward_free * scenario.planning.ward_target);

// ---- Surgeons ----

/** Operating minutes a surgeon may work on a day: the same rule as backend/surgery/daily.py. */
export function surgeonLimits(scenario: Scenario): (surgeonId: string, date: string) => number {
  const exact = new Map(scenario.surgeon_days.map((item) => [`${item.surgeon_id}|${item.date}`, item.minutes]));
  const surgeons = new Map(scenario.surgeons.map((item) => [item.id, { ...item, off: new Set(item.unavailable) }]));
  return (surgeonId, date) => {
    const own = exact.get(`${surgeonId}|${date}`);
    if (own !== undefined) return own;
    const surgeon = surgeons.get(surgeonId);
    if (!surgeon || surgeon.off.has(date) || (surgeon.weekdays !== null && !surgeon.weekdays.includes(weekday(date)))) return 0;
    return surgeon.max_minutes_per_day;
  };
}

export interface SurgeonRow { id: string; name: string; days: Map<string, SurgeonLoad>; minutes: number; cases: number; operatingDays: number }

export function surgeonRows(scenario: Scenario, checked: Checked | null): SurgeonRow[] {
  const rows = new Map<string, SurgeonRow>(scenario.surgeons.map((item) => [item.id, { id: item.id, name: nameOf(item, item.id), days: new Map(), minutes: 0, cases: 0, operatingDays: 0 }]));
  for (const load of checked?.verification.surgeons ?? []) {
    const row = rows.get(load.surgeon_id);
    if (!row) continue;
    row.days.set(load.date, load);
    row.minutes += load.minutes;
    row.operatingDays += load.minutes > 0 ? 1 : 0;
  }
  for (const item of checked?.assignments ?? []) { const row = rows.get(item.surgeon_id); if (row) row.cases += 1; }
  return [...rows.values()];
}

// ---- Rules: where the plan stands at a limit ----

export interface AtLimit { sessions: SessionLoad[]; icuNights: BedDay[]; wardNights: BedDay[]; surgeonDays: SurgeonLoad[] }

/** Sessions that run into overtime, nights with every ICU bed taken or the ward above its target, surgeons at their daily limit. */
export function atLimit(scenario: Scenario, checked: Checked): AtLimit {
  const { sessions, beds, surgeons } = checked.verification;
  return {
    sessions: sessions.filter((item) => item.overtime_minutes > 0),
    icuNights: beds.filter((day) => day.icu_free !== null && day.icu_used >= day.icu_free && day.icu_used > 0),
    wardNights: beds.filter((day) => { const target = wardTarget(day, scenario); return target !== null && day.ward_used > target; }),
    surgeonDays: surgeons.filter((item) => item.limit > 0 && item.minutes >= item.limit),
  };
}
