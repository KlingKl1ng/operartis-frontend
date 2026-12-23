import { describe, expect, it } from 'vitest';
import { DAY, STEP, WINDOW, breakTimes, dayBars, dayBreakGaps, needed, presence, steps } from './day';
import type { Assignment, CoverageLine, Scenario, StaffMember } from './types';

const person = (id: string): StaffMember => ({
  id, name: id, skills: [{ skill_id: 'nurse', valid_until: null }], home_ward_id: 'A', other_ward_ids: [],
  contract: { weekly_minutes: 2400 }, limits: {}, extended_duty_consent: false, night_worker: null, balances: {},
});
const pause = { minutes: 30, earliest_start: 120, latest_start: 300, counts_as_work: false };

const scenario: Scenario = {
  schema_version: '1.0', name: 'Day', description: null, start_date: '2027-03-01', days: 7, timezone: 'UTC', holidays: [],
  rules: { rule_set: 'DE', overrides: [], forbidden_sequences: [] },
  skills: [{ id: 'nurse', name: 'Nurse', covers: [] }, { id: 'aide', name: 'Aide', covers: [] }],
  wards: [{ id: 'A', name: 'Ward A' }],
  shifts: [
    { id: 'E', name: 'Early', kind: 'work', segments: [{ start: 360, end: 840 }], breaks: [pause], ward_ids: null },
    { id: 'N', name: 'Night', kind: 'work', segments: [{ start: 1320, end: 1800 }], breaks: [pause], ward_ids: null },
    { id: 'SB', name: 'Standby', kind: 'standby', segments: [{ start: 960, end: 1860 }], breaks: [], ward_ids: null },
  ],
  staff: [person('P1'), person('P2'), person('P3'), person('P4')],
  demand: [], time_demand: [], care_levels: [], patients: [], staffing_ratios: [], absences: [], wishes: [], fixed: [],
  previous: [], previous_start: null, rotations: [],
  goals: { minimum_staffing: 1000, preferred_staffing: 50, extra_staffing: 30, target_hours: 20, ergonomics: 15, wishes: 10, rotation: 20, fairness: 10 },
  solver: { time_limit_seconds: 30, seed: 17 },
};
const work = (staff_id: string, date: string, shift_id: string, starts: number[] | null = null, skill_id = 'nurse'): Assignment => ({
  staff_id, date, shift_id, ward_id: 'A', skill_id, break_starts: starts,
});
const slot = (minutes: number) => (minutes - WINDOW.start) / STEP;

describe('day view', () => {
  const assignments = [
    work('P1', '2027-03-02', 'E', [180]), work('P2', '2027-03-02', 'E', [240]),
    work('P3', '2027-03-01', 'N', [200]), work('P4', '2027-03-02', 'SB'), work('P4', '2027-03-05', 'E', [180]),
  ];
  const bars = dayBars(scenario, assignments, '2027-03-02', 'A', '');

  it('places breaks from the start of the shift', () => {
    expect(breakTimes(scenario.shifts[0], assignments[0])).toEqual([{ start: 540, end: 570 }]);
    expect(breakTimes(scenario.shifts[0], work('P1', '2027-03-02', 'E'))).toEqual([]);
  });

  it('shows the night from the day before, cut at midnight, and leaves other days out', () => {
    expect(bars.map((bar) => bar.person.id)).toEqual(['P3', 'P1', 'P2', 'P4']);
    expect(bars[0]).toMatchObject({ fromYesterday: true, segments: [{ start: 0, end: 360 }], breaks: [{ start: 80, end: 110 }] });
    expect(bars[3].standby).toBe(true);
  });

  it('counts people at work without those on break or on standby', () => {
    const have = presence(bars);
    expect(have).toHaveLength((WINDOW.end - WINDOW.start) / STEP);
    expect(have[slot(60)]).toBe(1);
    expect(have[slot(90)]).toBe(0);
    expect(have[slot(400)]).toBe(2);
    expect(have[slot(545)]).toBe(1);
    expect(have[slot(605)]).toBe(1);
    expect(have[slot(1000)]).toBe(0);
  });

  it('needs the minimum of each shift that is on, or the staffing by time', () => {
    const coverage: CoverageLine[] = [
      { date: '2027-03-01', ward_id: 'A', shift_id: 'N', skill_id: 'nurse', minimum: 1, preferred: 1, planned: 1 },
      { date: '2027-03-02', ward_id: 'A', shift_id: 'E', skill_id: 'nurse', minimum: 2, preferred: 2, planned: 2 },
      { date: '2027-03-02', ward_id: 'A', shift_id: 'E', skill_id: 'aide', minimum: 1, preferred: 1, planned: 1 },
    ];
    const line = needed(scenario, coverage, '2027-03-02', 'A', 'nurse');
    expect([line[slot(60)], line[slot(400)], line[slot(900)]]).toEqual([1, 2, 0]);
    expect(needed(scenario, coverage, '2027-03-02', 'A', '')[slot(400)]).toBe(3);
    const timed: Scenario = { ...scenario, time_demand: [
      { ward_id: 'A', skill_id: 'nurse', weekdays: [0, 1, 2, 3, 4, 5, 6], dates: null, include_holidays: true, start: 420, end: 600, people: 3 },
      { ward_id: 'A', skill_id: 'nurse', weekdays: null, dates: ['2027-03-02'], include_holidays: true, start: 480, end: 540, people: 4 },
    ] };
    const curve = needed(timed, coverage, '2027-03-02', 'A', 'nurse');
    // The exact date wins over the weekdays; the shift minimum is not added for a skill given by time.
    expect([curve[slot(400)], curve[slot(450)], curve[slot(500)]]).toEqual([0, 0, 4]);
  });

  it('moves break gaps of the night before into the shown day', () => {
    const gaps = dayBreakGaps([
      { date: '2027-03-01', ward_id: 'A', shift_id: 'N', skill_id: 'nurse', start: 1500, end: 1530, required: 1, present: 0 },
      { date: '2027-03-02', ward_id: 'A', shift_id: 'E', skill_id: 'nurse', start: 540, end: 560, required: 1, present: 0 },
      { date: '2027-03-02', ward_id: 'A', shift_id: 'E', skill_id: 'aide', start: 540, end: 560, required: 1, present: 0 },
    ], '2027-03-02', 'A', 'nurse');
    expect(gaps.map((gap) => [gap.start, gap.end])).toEqual([[60, 90], [540, 560]]);
    expect(DAY).toBe(1440);
  });

  it('turns a line into runs for a step line', () => {
    expect(steps([0, 0, 2, 2, 2, 1])).toEqual([[0, 2, 0], [2, 5, 2], [5, 6, 1]]);
  });
});
