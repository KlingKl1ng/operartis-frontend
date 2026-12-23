// A small invented hospital for the tests: one room, two surgeons, one week and four cases, with a plan, a waiting list
// and a roster. The figures are chosen so that a night, a session and a surgeon's day each stand right at a limit.
import type { DeskState } from '../data/useDesk';
import type { PlanState } from '../data/usePlan';
import { BALANCED } from '../domain/goals';
import type { Case, Change, Checked, Finding, MoveOption, PlannedCase, RosterLink, SavedInput, SavedRoster, SavedVersion, Scenario, SessionLoad, TheatreDemand } from '../domain/types';
import { rowsOf } from '../domain/plan';
import { translator } from '../i18n';

export const t = translator('en');
const nothing = () => undefined;

export const one = (id: string, more: Partial<Case> = {}): Case => ({
  id, surgeon_id: 'S1', specialty_id: 'ORT', procedure: 'HIP', minutes: 90, minutes_sd: 10, urgency_id: '2', due_date: '2027-03-20', ready_date: null,
  icu_nights: 0, ward_nights: 2, needs: [], allowed_room_ids: null, planned: null, locked: false, ...more,
});

export const scenario: Scenario = {
  schema_version: '1.0', name: 'Lakeside theatres', description: null, start_date: '2027-03-01', days: 7, holidays: [],
  specialties: [{ id: 'ORT', name: 'Orthopaedics' }],
  urgency_classes: [{ id: '1', name: 'Urgent', weight: 25 }, { id: '2', name: 'Soon', weight: 5 }, { id: '3', name: 'Routine', weight: 1 }],
  rooms: [{ id: 'R1', name: 'Theatre 1', specialty_ids: [], equipment: [] }],
  sessions: [{ dates: null, weekdays: [0, 1, 2, 3, 4], room_id: 'R1', session_id: 'DAY', start: 480, end: 960, max_overtime: 30, specialty_ids: null, include_holidays: false }],
  closures: [],
  surgeons: [{ id: 'S1', name: 'Dr. One', max_minutes_per_day: 360, weekdays: [0, 1, 2], unavailable: ['2027-03-02'] }, { id: 'S2', name: null, max_minutes_per_day: 480, weekdays: null, unavailable: [] }],
  surgeon_days: [{ surgeon_id: 'S1', date: '2027-03-04', minutes: 120 }],
  beds: [], team_limits: [], roster: null,
  cases: [
    one('C1', { planned: { date: '2027-03-01', room_id: 'R1', session_id: 'DAY' }, locked: true }),
    one('C2', { urgency_id: '1', due_date: '2027-03-05', planned: { date: '2027-03-09', room_id: 'R1', session_id: 'DAY' } }),
    one('C3', { urgency_id: null, due_date: null }),
    one('C4', { urgency_id: '1', due_date: '2027-03-03' }),
  ],
  planning: { turnover_minutes: 30, safety_level: 0.5, ward_target: 0.8, freeze_days: 2 },
  goals: { ...BALANCED },
  solver: { seed: 1, time_limit_seconds: 20 },
};

export const load = (date: string, more: Partial<SessionLoad> = {}): SessionLoad => ({
  date, room_id: 'R1', session_id: 'DAY', start: 480, end: 960, cases: 0, case_minutes: 0, load_minutes: 0, capacity: 480, overtime_minutes: 0, ...more,
});
export const placed = (caseId: string, date: string, more: Partial<PlannedCase> = {}): PlannedCase => ({
  case_id: caseId, date, room_id: 'R1', session_id: 'DAY', surgeon_id: 'S1', specialty_id: 'ORT', procedure: 'HIP', minutes: 90, urgency_id: '2', late: false, moved: null, kept: false, ...more,
});
export const checked: Checked = {
  changes: [], released_locks: [],
  assignments: [placed('C1', '2027-03-01', { kept: true }), placed('C2', '2027-03-03')],
  verification: {
    valid: true, verifier_version: '1', findings: [],
    summary: { cases: 4, scheduled: 2, waiting: 2, missed_due_dates: 0, missed_due_dates_most_urgent: 0, room_use_percent: 10, planned_overtime_minutes: 12, planned_cases_moved: 1, planned_cases_dropped: 0 },
    cost: { waiting: 1, late: 0, unscheduled: 2, overtime: 3, ward_over_target: 0, moved: 4, total: 10 },
    sessions: [load('2027-03-03', { cases: 1, load_minutes: 492, overtime_minutes: 12 }), load('2027-03-01', { cases: 1, load_minutes: 95 }), load('2027-03-02')],
    beds: [
      { date: '2027-03-01', icu_used: 2, icu_free: 2, ward_used: 8, ward_free: 10 },
      { date: '2027-03-02', icu_used: 0, icu_free: 2, ward_used: 9, ward_free: 10 },
      { date: '2027-03-03', icu_used: 1, icu_free: null, ward_used: 30, ward_free: null },
    ],
    surgeons: [
      { surgeon_id: 'S1', date: '2027-03-01', minutes: 360, limit: 360, two_rooms_at_once: false },
      { surgeon_id: 'S1', date: '2027-03-03', minutes: 90, limit: 360, two_rooms_at_once: true },
    ],
    waiting: [
      { case_id: 'C3', urgency_id: '3', blocked_by: { icu_beds: 2, room_time: 5 }, sessions_possible: 5, sessions_free: 0 },
      { case_id: 'C4', urgency_id: '1', blocked_by: {}, sessions_possible: 0, sessions_free: 0 },
    ],
  },
};

// ---- The Workforce roster ----

export const link: RosterLink = {
  input_id: 'I1', version_id: 'V1', roster_id: 'R1', name: 'Theatres', version_number: 1, saved_at: '2027-02-20T10:00:00Z', ward_id: 'OP', ward_name: 'Theatres',
  team: [{ skill_id: 'an', per_room: 1, name: 'Anaesthetist' }, { skill_id: 'tn', per_room: 2, name: 'Theatre nurse' }],
  period_start: '2027-03-01', period_days: 7, first_day: '2027-03-01', last_day: '2027-03-07', matched: ['S1'], unmatched: ['S2'],
  replaced_surgeon_days: [{ surgeon_id: 'S1', date: '2027-03-04', minutes: 120 }], replaced_team_limits: [{ dates: null, weekdays: [0], start: 480, end: 960, rooms: 2 }],
};
export const linked: Scenario = {
  ...scenario, roster: link, surgeon_days: [{ surgeon_id: 'S1', date: '2027-03-01', minutes: 300 }, { surgeon_id: 'S1', date: '2027-03-04', minutes: 0 }],
  team_limits: [{ dates: ['2027-03-01'], weekdays: null, start: 450, end: 990, rooms: 4 }],
};
export const savedRoster = (rosterId: string, savedAt: string, inputId = 'I1'): SavedRoster => ({
  roster_id: rosterId, saved_at: savedAt, input_id: inputId, name: 'Theatres', version_id: `V-${rosterId}`, version_number: 2, start_date: '2027-03-01', end_date: '2027-03-28',
  staff: 27, ward_ids: null, legal: true, missing_staff: 0, edited: false, repaired: false,
});
export const demand: TheatreDemand = {
  input_id: 'I1', version_id: 'V1', name: 'Theatres', ward_id: 'OP', ward_name: 'Theatres', team: link.team, first_day: '2027-03-01', last_day: '2027-03-03',
  days: [
    { date: '2027-03-01', rooms: 3, windows: [{ start: 480, end: 720, rooms: 3 }, { start: 720, end: 960, rooms: 2 }] },
    { date: '2027-03-02', rooms: 0, windows: [] },
    { date: '2027-03-03', rooms: 1, windows: [{ start: 480, end: 900, rooms: 1 }] },
  ],
  time_demand: [
    { ward_id: 'OP', skill_id: 'an', dates: ['2027-03-01'], start: 480, end: 720, people: 3 },
    { ward_id: 'OP', skill_id: 'an', dates: ['2027-03-02'], start: 0, end: 1440, people: 0 },
    { ward_id: 'OP', skill_id: 'tn', dates: ['2027-03-01', '2027-03-03'], start: 480, end: 720, people: 6 },
  ],
};

// ---- What the screens are drawn with ----

export const finding = (more: Partial<Finding>): Finding => ({ code: 'surgeon_unavailable', message: 'Said by the server.', case_id: null, room_id: null, session_id: null, surgeon_id: null, date: null, details: null, ...more });
export const option = (date: string, cost: number, more: Partial<MoveOption> = {}): MoveOption => ({ date, room_id: 'R1', session_id: 'DAY', current: false, blockers: [], cost_change: cost, ...more });
export const change = (caseId: string, more: Partial<Change> = {}): Change => ({
  case_id: caseId, kind: 'day', from: { date: '2027-03-01', room_id: 'R1', session_id: 'DAY' }, to: { date: '2027-03-03', room_id: 'R1', session_id: 'DAY' }, days: 2, reason: 'surgeon_unavailable',
  surgeon_id: 'S1', specialty_id: 'ORT', procedure: 'HIP', minutes: 90, urgency_id: '2', ...more,
});
/** The same plan with a rule broken, a date moved, a date lost and a first date. */
export const troubled: Checked = {
  ...checked, released_locks: [{ case_id: 'C1', reason: 'surgeon_unavailable' }],
  changes: [change('C2'), change('C4', { kind: 'dropped', to: null, days: null, reason: null }), change('C1', { kind: 'new', from: null, days: null, reason: null })],
  verification: { ...checked.verification, valid: false, findings: [finding({ surgeon_id: 'S1', date: '2027-03-03' })] },
};

export const version = (more: Partial<SavedVersion> = {}): SavedVersion => ({
  id: 'V2', version_number: 2, created_at: '2026-12-23T08:00:00Z', byte_size: 1000, plan_count: 1,
  latest_plan: { id: 'P1', created_at: '2026-12-23T08:00:00Z', summary: { valid: true, breaches: 0, cases: 4, scheduled: 2, waiting: 2, missed_due_dates: 1, missed_due_dates_most_urgent: 0, room_use_percent: 10 } },
  summary: { cases: 4, rooms: 1, surgeons: 2, days: 7, start_date: '2027-03-01', end_date: '2027-03-07', given_dates: 2, roster: null },
  ...more,
});
export const input: SavedInput = { id: 'I1', name: 'Lakeside theatres', source_filename: null, created_at: '2026-12-23T08:00:00Z', updated_at: '2026-12-23T08:00:00Z', version_count: 1, latest_version: version(), versions: [version()] };

/** The page with this input and, unless told otherwise, its plan. */
export function state(patch: Partial<PlanState> = {}, planned = true): PlanState {
  const actions = Object.fromEntries(['setNotice', 'useFile', 'useTemplate', 'openSaved', 'startOver', 'edit', 'change', 'start', 'stop', 'openCase', 'closeCase', 'startMove', 'stopMove', 'placeCase', 'takeOff', 'lock', 'publish', 'exportAs', 'useRoster', 'useNewer', 'removeRoster', 'save', 'renamed', 'deleted'].map((name) => [name, nothing]));
  return {
    ...actions, explain: String,
    scenario, check: { valid: true, schema_version: '1.0', errors: [], warnings: [], counts: {} }, filename: null, shown: 1, rows: rowsOf(checked.assignments), planned, checked, settled: true, outdated: false,
    seconds: planned ? 3.2 : null, run: null, busy: false, publishing: false, linking: false, stopped: false, unavailable: false, saved: null, dirty: false, planUnsaved: planned, saving: false, opening: false, exporting: null,
    open: null, rosters: { workforce_open: true, rosters: [savedRoster('R1', '2027-02-20T10:00:00Z')] }, rostersFailed: false, newer: null, notice: null, question: null,
    ...patch,
  } as unknown as PlanState;
}

export const desk = (patch: Partial<DeskState> = {}): DeskState => ({
  words: '', specialty: '', surgeon: '', section: 'waiting', asked: { id: null, at: 0 },
  setWords: nothing, setSpecialty: nothing, setSurgeon: nothing, setSection: nothing, showCase: nothing, ...patch,
}) as DeskState;
