import { describe, expect, it } from 'vitest';
import { absentDays, addDays, clock, coverageRows, coverageTone, fairnessRows, kpis, movedCells, planningDates, setCell, targetMinutes, weekday, wishState, withLock, withWards } from './roster';
import type { Result, Scenario, StaffMember } from './types';

const person = (id: string, ward: string, weekly = 2400): StaffMember => ({
  id, name: `Person ${id}`, skills: [{ skill_id: 'nurse', valid_until: null }], home_ward_id: ward, other_ward_ids: ward === 'A' ? ['B'] : [],
  contract: { weekly_minutes: weekly }, limits: {}, extended_duty_consent: false, night_worker: null, balances: {},
});

const scenario: Scenario = {
  schema_version: '1.0', name: 'Test', description: null, start_date: '2027-03-01', days: 14, timezone: 'UTC', holidays: [],
  rules: { rule_set: 'DE', overrides: [], forbidden_sequences: [] },
  skills: [{ id: 'nurse', name: 'Nurse', covers: [] }],
  wards: [{ id: 'A', name: 'Ward A' }, { id: 'B', name: 'Ward B' }],
  shifts: [{ id: 'E', name: 'Early', kind: 'work', segments: [{ start: 360, end: 840 }], breaks: [], ward_ids: ['A', 'B'] }],
  staff: [person('P1', 'A'), person('P2', 'B')],
  demand: [
    { dates: null, weekdays: null, include_holidays: true, ward_id: 'A', shift_id: 'E', skill_id: 'nurse', minimum: 1, preferred: null },
    { dates: null, weekdays: null, include_holidays: true, ward_id: 'B', shift_id: 'E', skill_id: 'nurse', minimum: 1, preferred: null },
  ],
  care_levels: [], patients: [], staffing_ratios: [],
  absences: [{ staff_id: 'P1', start: '2027-02-27', end: '2027-03-02', counts_towards_hours: true }, { staff_id: 'P2', start: '2027-03-14', end: '2027-03-20', counts_towards_hours: false }],
  wishes: [{ staff_id: 'P2', date: '2027-03-03', kind: 'avoid', shift_id: null, weight: 1 }],
  fixed: [], previous: [], previous_start: null, time_demand: [], rotations: [],
  goals: { minimum_staffing: 1000, preferred_staffing: 50, extra_staffing: 30, target_hours: 20, ergonomics: 15, wishes: 10, rotation: 20, changes: 60, fairness: 10 },
  solver: { time_limit_seconds: 30, seed: 17 },
};

describe('dates', () => {
  it('counts days across a month end without time zone drift', () => {
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29');
    expect(weekday('2027-03-01')).toBe(0);
    expect(weekday('2027-03-07')).toBe(6);
    expect(planningDates(scenario)).toHaveLength(14);
    expect(planningDates(scenario).at(-1)).toBe('2027-03-14');
    expect(clock(1320)).toBe('22:00');
    expect(clock(1440 + 90)).toBe('01:30');
  });
});

describe('absences and targets', () => {
  it('keeps only days inside the period, and only unpaid time off lowers the target', () => {
    const absent = absentDays(scenario);
    expect(absent.has('P1|2027-02-28')).toBe(false);
    expect(absent.has('P1|2027-03-02')).toBe(true);
    expect(absent.has('P2|2027-03-14')).toBe(true);
    expect(absent.has('P2|2027-03-15')).toBe(false);
    const unpaid = absentDays(scenario, true);
    expect(targetMinutes(scenario, scenario.staff[0], unpaid)).toBe(4800);
    expect(targetMinutes(scenario, scenario.staff[1], unpaid)).toBeCloseTo((2400 * 13) / 7);
  });
});

describe('wards', () => {
  it('drops a ward with its people, demand and their rows', () => {
    const only = withWards(scenario, ['B']);
    expect(only.wards.map((ward) => ward.id)).toEqual(['B']);
    expect(only.staff.map((one) => one.id)).toEqual(['P2']);
    expect(only.demand).toHaveLength(1);
    expect(only.absences.map((row) => row.staff_id)).toEqual(['P2']);
    expect(only.shifts[0].ward_ids).toEqual(['B']);
    expect(withWards(scenario, ['A', 'B'])).toBe(scenario);
    expect(withWards(scenario, ['A']).staff[0].other_ward_ids).toEqual([]);
  });
});

describe('wishes', () => {
  it('tells granted from missed wishes', () => {
    const shift = { staff_id: 'P2', date: '2027-03-03', shift_id: 'E', ward_id: 'B', skill_id: 'nurse' };
    expect(wishState({ kind: 'avoid', shift_id: null }, undefined)).toBe(true);
    expect(wishState({ kind: 'avoid', shift_id: null }, shift)).toBe(false);
    expect(wishState({ kind: 'avoid', shift_id: 'N' }, shift)).toBe(true);
    expect(wishState({ kind: 'want', shift_id: 'E' }, shift)).toBe(true);
    expect(wishState({ kind: 'want', shift_id: null }, undefined)).toBe(false);
  });
});

const result: Result = {
  status: 'short_staffed',
  assignments: [],
  gaps: [],
  score: { total: 0, goals: {}, ergonomics: {} },
  verification: {
    verifier_version: '1', legal: true, breaches: [], open_points: [], missing_staff: 1,
    coverage: [
      { date: '2027-03-01', ward_id: 'A', shift_id: 'E', skill_id: 'nurse', minimum: 2, preferred: 3, planned: 1 },
      { date: '2027-03-02', ward_id: 'A', shift_id: 'E', skill_id: 'nurse', minimum: 2, preferred: 3, planned: 2 },
      { date: '2027-03-01', ward_id: 'B', shift_id: 'E', skill_id: 'nurse', minimum: 1, preferred: 1, planned: 2 },
    ],
    staff: [
      { staff_id: 'P1', shifts: 10, worked_minutes: 5400, target_minutes: 4800, nights: 2, weekends: 1, holidays: 0, wishes_met: 0, wishes_total: 0 },
      { staff_id: 'P2', shifts: 8, worked_minutes: 4200, target_minutes: 4457, nights: 0, weekends: 2, holidays: 0, wishes_met: 1, wishes_total: 1 },
    ],
  },
  metadata: { engine: 'x', engine_version: '1', seed: 1, steps: 1, seconds: 1, stopped_by: 'steps', steps_per_second: null, repeatable: true },
};

describe('coverage', () => {
  it('puts rows with missing staff first and colours each day', () => {
    const rows = coverageRows(result.verification.coverage);
    expect(rows.map((row) => row.ward_id)).toEqual(['A', 'B']);
    expect(rows[0].short).toBe(1);
    expect(rows[0].belowPreferred).toBe(2);
    expect(coverageTone(rows[0].days.get('2027-03-01'))).toBe('short');
    expect(coverageTone(rows[0].days.get('2027-03-02'))).toBe('below');
    expect(coverageTone(rows[1].days.get('2027-03-01'))).toBe('extra');
    expect(coverageTone(undefined)).toBe('none');
  });
});

describe('figures', () => {
  it('sums cover, overtime and wishes', () => {
    const figures = kpis(result);
    expect(figures.required).toBe(5);
    expect(figures.coverPercent).toBe(80);
    expect(figures.overtimeHours).toBe(10);
    expect(figures.peopleOver).toBe(1);
    expect(figures.wishesMet).toBe(1);
    expect(figures.weekends).toEqual({ min: 1, max: 2 });
    expect(figures.nights).toEqual({ min: 2, max: 2 });
  });

  it('sorts the fairness table by any column', () => {
    expect(fairnessRows(scenario, result.verification.staff, 'difference', true).map((row) => row.person.id)).toEqual(['P1', 'P2']);
    expect(fairnessRows(scenario, result.verification.staff, 'weekends', true).map((row) => row.person.id)).toEqual(['P2', 'P1']);
    expect(fairnessRows(scenario, result.verification.staff, 'name', false).map((row) => row.person.id)).toEqual(['P1', 'P2']);
  });
});

describe('edits by hand', () => {
  const roster = [
    { staff_id: 'P1', date: '2027-03-03', shift_id: 'E', ward_id: 'A', skill_id: 'nurse', break_starts: [180] },
    { staff_id: 'P2', date: '2027-03-03', shift_id: 'E', ward_id: 'B', skill_id: 'nurse' },
  ];
  it('replaces one cell and leaves the others alone', () => {
    const moved = setCell(roster, 'P1', '2027-03-03', { shift_id: 'E', ward_id: 'B', skill_id: 'nurse' });
    expect(moved).toHaveLength(2);
    expect(moved.find((item) => item.staff_id === 'P1')).toEqual({ staff_id: 'P1', date: '2027-03-03', shift_id: 'E', ward_id: 'B', skill_id: 'nurse' });
    expect(setCell(roster, 'P1', '2027-03-03', null).map((item) => item.staff_id)).toEqual(['P2']);
  });
  it('locks a day to what it holds and unlocks it again', () => {
    const locked = withLock([], 'P1', '2027-03-04', null, true);
    expect(locked).toEqual([{ staff_id: 'P1', date: '2027-03-04', shift_id: null, ward_id: null, skill_id: null }]);
    const relocked = withLock(locked, 'P1', '2027-03-04', { shift_id: 'E', ward_id: 'A', skill_id: 'nurse' }, true);
    expect(relocked).toHaveLength(1);
    expect(relocked[0].shift_id).toBe('E');
    expect(withLock(relocked, 'P1', '2027-03-04', null, false)).toEqual([]);
  });
  it('marks the days a repair moved, not the days the absence emptied', () => {
    const shift = { shift_id: 'E', ward_id: 'A', skill_id: 'nurse' };
    const result = { repair: { from_date: '2027-03-03', changed_days: 1, people_changed: 1, seconds: 1, changes: [
      { staff_id: 'P1', date: '2027-03-03', absent: true, before: [shift], after: [] },
      { staff_id: 'P2', date: '2027-03-03', absent: false, before: [], after: [shift] },
    ] } } as unknown as Result;
    expect([...movedCells(result)]).toEqual(['P2|2027-03-03']);
    expect(movedCells(null).size).toBe(0);
  });
});
