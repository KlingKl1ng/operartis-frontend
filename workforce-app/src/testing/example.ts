// A small invented hospital for the tests: two wards, four people, one week, with one of everything a roster can hold.
import type { DeskState } from '../data/useDesk';
import type { RosterState, Solved } from '../data/useRoster';
import { planningDates, signature } from '../domain/roster';
import type { Assignment, CellAnswer, CoverageLine, Finding, Result, RuleSet, SavedInput, SavedVersion, Scenario, StaffMember, StaffSummary } from '../domain/types';
import { translator } from '../i18n';

export const t = translator('en');
const nothing = () => undefined;

const person = (id: string, name: string | null, ward: string, others: string[] = []): StaffMember => ({
  id, name, skills: [{ skill_id: 'nurse', valid_until: null }], home_ward_id: ward, other_ward_ids: others,
  contract: { weekly_minutes: 2400 }, limits: {}, extended_duty_consent: false, night_worker: null, balances: {},
});
const every = { dates: null, weekdays: null, include_holidays: true };

export const scenario: Scenario = {
  schema_version: '1.0', name: 'Lakeside clinic', description: null, start_date: '2027-03-01', days: 7, timezone: 'Europe/Berlin', holidays: ['2027-03-03'],
  rules: { rule_set: 'DE', overrides: [], forbidden_sequences: [['N', 'E']] },
  skills: [{ id: 'nurse', name: 'Nurse', covers: [] }, { id: 'doctor', name: 'Doctor', covers: [] }],
  wards: [{ id: 'A', name: 'Surgery' }, { id: 'B', name: 'Intensive care' }],
  shifts: [
    { id: 'E', name: 'Early', kind: 'work', segments: [{ start: 360, end: 840 }], breaks: [{ minutes: 30, earliest_start: 120, latest_start: 300, counts_as_work: false }], ward_ids: null },
    { id: 'N', name: 'Night', kind: 'work', segments: [{ start: 1320, end: 1800 }], breaks: [], ward_ids: null },
    { id: 'SB', name: 'Standby', kind: 'standby', segments: [{ start: 960, end: 1860 }], breaks: [], ward_ids: ['A'] },
  ],
  staff: [person('P1', 'Ada Arndt', 'A', ['B']), person('P2', 'Bo Berg', 'A'), person('P3', 'Cem Celik', 'B'), person('P4', null, 'B')],
  demand: [{ ...every, ward_id: 'A', shift_id: 'E', skill_id: 'nurse', minimum: 1, preferred: 2 }, { ...every, ward_id: 'B', shift_id: 'N', skill_id: 'nurse', minimum: 1, preferred: null }],
  time_demand: [], care_levels: [], patients: [], staffing_ratios: [],
  absences: [{ staff_id: 'P4', start: '2027-03-05', end: '2027-03-06', counts_towards_hours: true }],
  wishes: [{ staff_id: 'P1', date: '2027-03-02', kind: 'want', shift_id: 'E', weight: 1 }, { staff_id: 'P2', date: '2027-03-02', kind: 'avoid', shift_id: null, weight: 1 }],
  fixed: [{ staff_id: 'P1', date: '2027-03-01', shift_id: 'E', ward_id: 'A', skill_id: 'nurse' }, { staff_id: 'P3', date: '2027-03-07', shift_id: null, ward_id: null, skill_id: null }],
  previous: [], previous_start: null,
  rotations: [{ id: 'R1', name: 'Intensive care nurses', ward_id: 'B', skill_id: 'nurse', staff_ids: ['P3', 'P4'], shift_ids: null, cycle_start: null, work_days: null, days_off: null, shift_runs: null }],
  goals: { minimum_staffing: 1000, preferred_staffing: 50, extra_staffing: 30, target_hours: 20, ergonomics: 16, wishes: 10, rotation: 20, fairness: 10 },
  solver: { time_limit_seconds: 30, seed: 17 },
};
export const dates = planningDates(scenario);

const work = (staff_id: string, date: string, shift_id: string, ward_id = 'A', starts: number[] | null = null): Assignment => ({ staff_id, date, shift_id, ward_id, skill_id: 'nurse', break_starts: starts });
const line = (date: string, ward_id: string, shift_id: string, planned: number, preferred: number): CoverageLine => ({ date, ward_id, shift_id, skill_id: 'nurse', minimum: 1, preferred, planned });
const share = (staff_id: string, worked_minutes: number, nights: number, weekends: number): StaffSummary => ({ staff_id, shifts: worked_minutes / 480, worked_minutes, target_minutes: 2400, nights, weekends, holidays: 0, wishes_met: staff_id === 'P1' ? 1 : 0, wishes_total: staff_id === 'P1' || staff_id === 'P2' ? 1 : 0 });
const finding = (code: string, more: Partial<Finding> = {}): Finding => ({ code, message: 'Said by the server.', staff_id: 'P3', date: '2027-03-04', rule: null, actual: null, limit: null, ...more });

export const result: Result = {
  status: 'short_staffed',
  assignments: [
    work('P1', '2027-03-01', 'E', 'A', [180]), work('P2', '2027-03-01', 'E', 'A', [240]), work('P1', '2027-03-02', 'E', 'A', [180]), work('P2', '2027-03-02', 'E', 'A', [240]),
    work('P3', '2027-03-01', 'N', 'B'), work('P4', '2027-03-02', 'N', 'B'), work('P1', '2027-03-03', 'N', 'B'), work('P2', '2027-03-06', 'SB'),
  ],
  gaps: [{ date: '2027-03-04', ward_id: 'A', shift_id: 'E', skill_id: 'nurse', minimum: 1, planned: 0, missing: 1, people: { absent: 0, not_allowed: 2, already_working: 1, rest_or_hours: 1, could_work: 0 } }],
  score: { total: 0, goals: {}, ergonomics: {} },
  verification: {
    verifier_version: '1', legal: false, breaches: [finding('rest_too_short', { rule: 'min_rest_minutes', actual: 8, limit: 11 })], open_points: [finding('sunday_not_replaced', { staff_id: null, date: null })],
    coverage: dates.flatMap((date, index) => [line(date, 'A', 'E', index === 3 ? 0 : index === 2 ? 1 : 2, 2), line(date, 'B', 'N', index === 5 ? 2 : 1, 1)]),
    missing_staff: 1, staff: [share('P1', 1440, 1, 0), share('P2', 2880, 0, 1), share('P3', 480, 1, 0), share('P4', 2400, 1, 0)],
    break_gaps: [{ date: '2027-03-01', ward_id: 'A', shift_id: 'E', skill_id: 'nurse', start: 540, end: 570, required: 1, present: 0 }],
  },
  rotations: [{
    group_id: 'R1', name: 'Intensive care nurses', ward_id: 'B', skill_id: 'nurse', cycle_start: '2027-03-01', shift_ids: ['N'], requirement: [[1, 1, 1, 1, 1, 1, 1]], work_days: [2, 5], days_off: [2, 4], shift_runs: [[2, 4]], forbidden: [['N', 'E']],
    lines: [['N', 'N', 'N', '-', '-', 'N', 'N'], ['-', '-', '-', 'N', 'N', '-', '-']], keeps_rules: false, problems: ['A run of shift N lasts 5 days, allowed 2 to 4.'], seconds: 0.4,
    people: [{ staff_id: 'P3', first_line: 0, followed_days: 5, days: 7 }, { staff_id: 'P4', first_line: 1, followed_days: 7, days: 7 }],
  }],
  shift_selection: [{ ward_id: 'A', skill_id: 'nurse', short_minutes: 60, extra_minutes: 90 }],
  metadata: { engine: 'test', engine_version: '1', seed: 17, steps: 1000, seconds: 3, stopped_by: 'time', steps_per_second: null, repeatable: true },
  repair: {
    from_date: '2027-03-02', changed_days: 1, people_changed: 1, seconds: 1.4,
    changes: [
      { staff_id: 'P4', date: '2027-03-05', absent: true, before: [{ shift_id: 'N', ward_id: 'B', skill_id: 'nurse' }], after: [] },
      { staff_id: 'P1', date: '2027-03-03', absent: false, before: [], after: [{ shift_id: 'N', ward_id: 'B', skill_id: 'nurse' }] },
    ],
  },
};

export const ruleSets: RuleSet[] = [{
  id: 'DE', name: 'Germany',
  values: { min_rest_minutes: 660, max_consecutive_days: 6, break_tiers: [{ from_minutes: 360, break_minutes: 30 }], allow_extended_duty: false, max_weekly_minutes: null, night_start: 1380, sunday_replacement_days: 14 },
  sources: { min_rest_minutes: { basis: 'law', reference: 'ArbZG § 5', url: 'https://www.gesetze-im-internet.de/arbzg/__5.html', checked_on: null, note: null }, max_consecutive_days: { basis: 'default', reference: 'Operartis starting value', url: null, checked_on: null, note: null } },
}];

export const answer: CellAnswer = {
  staff_id: 'P1', date: '2027-03-02', current: [work('P1', '2027-03-02', 'E')], locked: false, absent: false, off: { allowed: true, breaks: [], current: false },
  choices: [
    { shift_id: 'E', ward_id: 'A', skill_id: 'nurse', current: true, allowed: true, breaks: [], minimum: 1, preferred: 2, planned: 1 },
    { shift_id: 'N', ward_id: 'B', skill_id: 'nurse', current: false, allowed: true, breaks: [], minimum: 1, preferred: 1, planned: 0 },
    { shift_id: 'E', ward_id: 'B', skill_id: 'nurse', current: false, allowed: false, breaks: [{ code: 'rest_too_short', message: 'The rest between two shifts is too short.', date: '2027-03-02', rule: 'min_rest_minutes', actual: 8, limit: 11 }], minimum: 0, preferred: 0, planned: 0 },
  ],
};

export const version = (more: Partial<SavedVersion> = {}): SavedVersion => ({
  id: 'V2', version_number: 2, created_at: '2026-12-23T08:00:00Z', byte_size: 1000, roster_count: 1,
  latest_roster: { id: 'S1', job_id: 'J1', ward_ids: ['A'], created_at: '2026-12-23T08:00:00Z', summary: { legal: true, breaches: 0, missing_staff: 1, cover_percent: 99.97, assignments: 8, edited: true, repaired: false, changed_days: null, wards: 1 } },
  summary: { staff: 4, wards: 2, shifts: 3, days: 7, start_date: '2027-03-01', end_date: '2027-03-07', rule_set: 'DE', absences: 1, locked_days: 2 },
  ...more,
});
export const input: SavedInput = { id: 'I1', name: 'Lakeside clinic', source_filename: null, versions: [version()], latest_version: version(), updated_at: '2026-12-23T08:00:00Z' } as unknown as SavedInput;

export const solved = (more: Partial<Solved> = {}): Solved => ({ jobId: 'J1', result, scenario, signature: signature(scenario), wards: null, ...more });

/** The page with this input and, unless told otherwise, its roster. */
export function state(patch: Partial<RosterState> = {}, planned = true): RosterState {
  const actions = Object.fromEntries(['setNotice', 'setShowChanges', 'useFile', 'useTemplate', 'openSaved', 'startOver', 'change', 'setGoal', 'toggleWard', 'start', 'stop', 'exportRoster', 'openCell', 'closeCell', 'chooseCell', 'lockCell', 'reportAbsence', 'save', 'renamed', 'deleted'].map((name) => [name, nothing]));
  return {
    ...actions, explain: String,
    scenario, wardIds: ['A', 'B'], effective: scenario, check: { valid: true, schema_version: '1.0', errors: [], warnings: [], counts: {} }, ruleSets, filename: null, shown: 1,
    roster: planned ? solved() : null, outdated: false, run: null, busy: false, stopped: false, unavailable: false, saved: null, dirty: false, rosterUnsaved: planned, saving: false, opening: false, exporting: null,
    cell: null, checking: false, showChanges: true, notice: null, question: null,
    ...patch,
  } as unknown as RosterState;
}

export function desk(patch: Partial<DeskState> = {}): DeskState {
  return {
    ward: '', skill: '', words: '', dates, person: { id: null, at: 0 }, section: 'open', day: { open: true, date: '2027-03-01', ward: 'A', skill: '', asked: 0 },
    setWard: nothing, setSkill: nothing, setWords: nothing, setSection: nothing, showDay: nothing, changeDay: nothing, showPerson: nothing, markPerson: nothing, ...patch,
  } as DeskState;
}
