import { describe, expect, it } from 'vitest';
import { ALL_TEXTS } from './i18n';
import {
  absences, addDays, atLimit, BALANCED, bestOption, breachCases, clock, closuresInPeriod, demandLines, lockCase, moveRow, newerRoster, planKey, planningDates, presetGoals, presetOf, published,
  rosterBasis, rowsOf, scheduleOf, setAway, settingsSignature, signature, surgeonLimits, surgeonRows, unlinkRoster, urgencyColour, urgencyRanks, waitingRows, wardTarget, weekday, withDemand,
} from './model';
import type { Case, Checked, Finding, MoveOption, PlannedCase, RosterLink, SavedRoster, Scenario, SessionLoad, TheatreDemand } from './types';

const one = (id: string, more: Partial<Case> = {}): Case => ({
  id, surgeon_id: 'S1', specialty_id: 'ORT', procedure: 'HIP', minutes: 90, minutes_sd: 10, urgency_id: '2', due_date: '2027-03-20', ready_date: null,
  icu_nights: 0, ward_nights: 2, needs: [], allowed_room_ids: null, planned: null, locked: false, ...more,
});

const scenario: Scenario = {
  schema_version: '1.0', name: 'Test', description: null, start_date: '2027-03-01', days: 7, holidays: [],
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

const load = (date: string, more: Partial<SessionLoad> = {}): SessionLoad => ({
  date, room_id: 'R1', session_id: 'DAY', start: 480, end: 960, cases: 0, case_minutes: 0, load_minutes: 0, capacity: 480, overtime_minutes: 0, ...more,
});
const placed = (caseId: string, date: string, more: Partial<PlannedCase> = {}): PlannedCase => ({
  case_id: caseId, date, room_id: 'R1', session_id: 'DAY', surgeon_id: 'S1', specialty_id: 'ORT', procedure: 'HIP', minutes: 90, urgency_id: '2', late: false, moved: null, kept: false, ...more,
});
const checked: Checked = {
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

describe('days and times', () => {
  it('counts days across a month end and names Monday 0', () => {
    expect(addDays('2027-02-27', 3)).toBe('2027-03-02');
    expect(weekday('2027-03-01')).toBe(0);
    expect(weekday('2027-03-07')).toBe(6);
    expect(planningDates(scenario)).toHaveLength(7);
    expect(planningDates(scenario)[6]).toBe('2027-03-07');
    expect(clock(485)).toBe('08:05');
  });
});

describe('the plan kept in the library', () => {
  it('is the same plan whatever the order of its rows, and whatever else a row carries', () => {
    const first = { case_id: 'C1', date: '2027-03-01', room_id: 'R1', session_id: 'DAY' };
    const second = { case_id: 'C2', date: '2027-03-02', room_id: 'R1', session_id: 'DAY' };
    expect(planKey([first, second])).toBe(planKey([{ ...second, kept: true } as typeof second, first]));
    expect(planKey([first, second])).not.toBe(planKey([first, { ...second, date: '2027-03-03' }]));
    expect(planKey([first])).not.toBe(planKey([first, second]));
    expect(planKey([])).toBe('[]');
  });
});

describe('the plan before a run', () => {
  it('holds the given dates inside the period only', () => {
    expect(published(scenario)).toEqual([{ case_id: 'C1', date: '2027-03-01', room_id: 'R1', session_id: 'DAY' }]);
  });
});

describe('changes by hand', () => {
  const rows = published(scenario);
  it('moves a case, takes one off and puts one in', () => {
    const place = { date: '2027-03-03', room_id: 'R1', session_id: 'DAY' };
    expect(moveRow(rows, 'C1', place)).toEqual([{ case_id: 'C1', ...place }]);
    expect(moveRow(rows, 'C1', null)).toEqual([]);
    expect(moveRow(rows, 'C3', { ...place, current: false, blockers: [], cost_change: 4 } as never)).toEqual([rows[0], { case_id: 'C3', ...place }]);
    expect(rows).toHaveLength(1);                                   // the plan before stays as it was
    expect(rowsOf([placed('C2', '2027-03-03')])).toEqual([{ case_id: 'C2', ...place }]);
  });
  it('locks a case at its place in the plan, which becomes its given date', () => {
    const place = { date: '2027-03-04', room_id: 'R1', session_id: 'DAY' };
    const locked = lockCase(scenario, 'C3', place);
    expect(locked.cases[2]).toMatchObject({ planned: place, locked: true });
    expect(locked.cases[0]).toBe(scenario.cases[0]);
    const open = lockCase(scenario, 'C1', null);
    expect(open.cases[0]).toMatchObject({ locked: false, planned: scenario.cases[0].planned });
  });
  it('does not call a plan out of date for a given date or a lock, only for a setting', () => {
    const before = settingsSignature(scenario);
    expect(settingsSignature(lockCase(scenario, 'C3', { date: '2027-03-04', room_id: 'R1', session_id: 'DAY' }))).toBe(before);
    expect(settingsSignature({ ...scenario, planning: { ...scenario.planning, freeze_days: 3 } })).not.toBe(before);
    expect(settingsSignature(setAway(scenario, 'S2', '2027-03-01', '2027-03-01', true))).not.toBe(before);
    expect(signature(lockCase(scenario, 'C1', null))).not.toBe(signature(scenario));
  });
  it('picks the open session that costs least', () => {
    const option = (date: string, cost: number, more: Partial<MoveOption> = {}): MoveOption => ({ date, room_id: 'R1', session_id: 'DAY', current: false, blockers: [], cost_change: cost, ...more });
    const options = [option('2027-03-01', 0, { current: true }), option('2027-03-02', -40, { blockers: ['room_time'] }), option('2027-03-03', 12), option('2027-03-04', -5)];
    expect(bestOption(options)?.date).toBe('2027-03-04');
    expect(bestOption(options.slice(0, 2))).toBeNull();
  });
  it('finds the cases a broken rule points at', () => {
    const finding = (more: Partial<Finding>): Finding => ({ code: 'x', message: '', case_id: null, room_id: null, session_id: null, surgeon_id: null, date: null, details: null, ...more });
    const plan: Checked = {
      ...checked, assignments: [placed('C1', '2027-03-01'), placed('C2', '2027-03-03', { surgeon_id: 'S2' }), placed('C3', '2027-03-03'), placed('C4', '2027-03-02')],
      verification: { ...checked.verification, valid: false, findings: [
        finding({ code: 'surgeon_unavailable', surgeon_id: 'S2', date: '2027-03-03' }),
        finding({ code: 'room_time', room_id: 'R1', session_id: 'DAY', date: '2027-03-01' }),
        finding({ code: 'ward_beds', date: '2027-03-02' }),
        finding({ code: 'session_not_open', case_id: 'C9', date: '2027-03-06' }),
      ] },
    };
    expect([...breachCases(plan)].sort()).toEqual(['C1', 'C2', 'C9']);
    expect(breachCases(checked).size).toBe(0);
    expect(breachCases(null).size).toBe(0);
  });
});

describe('reported changes', () => {
  it('lists absences inside the period as runs of days', () => {
    const more = { ...scenario, surgeons: [{ ...scenario.surgeons[0], unavailable: ['2027-02-28', '2027-03-01', '2027-03-02', '2027-03-04', '2027-03-09'] }, scenario.surgeons[1]] };
    expect(absences(more)).toEqual([{ surgeon_id: 'S1', start: '2027-03-01', end: '2027-03-02' }, { surgeon_id: 'S1', start: '2027-03-04', end: '2027-03-04' }]);
    expect(absences(scenario)).toEqual([{ surgeon_id: 'S1', start: '2027-03-02', end: '2027-03-02' }]);
  });
  it('marks a surgeon away and back', () => {
    const away = setAway(scenario, 'S1', '2027-03-03', '2027-03-05', true);
    expect(away.surgeons[0].unavailable).toEqual(['2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05']);
    expect(away.surgeon_days).toEqual([]);                          // the row of exact minutes on 4 March would win over the absence
    expect(surgeonLimits(away)('S1', '2027-03-04')).toBe(0);
    expect(away.surgeons[1]).toBe(scenario.surgeons[1]);
    expect(absences(away)).toEqual([{ surgeon_id: 'S1', start: '2027-03-02', end: '2027-03-05' }]);
    const back = setAway(away, 'S1', '2027-03-02', '2027-03-05', false);
    expect(back.surgeons[0].unavailable).toEqual([]);
    expect(scenario.surgeons[0].unavailable).toEqual(['2027-03-02']);
  });
  it('lists the closures that touch the period', () => {
    const closed = { ...scenario, closures: [{ room_id: 'R1', start: '2027-02-20', end: '2027-02-28' }, { room_id: null, start: '2027-03-07', end: '2027-03-12' }] };
    expect(closuresInPeriod(closed)).toEqual([{ room_id: null, start: '2027-03-07', end: '2027-03-12', index: 1 }]);
  });
});

describe('urgency', () => {
  it('ranks by the order of the classes, unknown last', () => {
    const rank = urgencyRanks(scenario);
    expect([rank('1'), rank('2'), rank('3'), rank(null), rank('X')]).toEqual([0, 1, 2, 2, 2]);
  });
  it('gives each class its own step, in light and dark', () => {
    for (const dark of [false, true]) {
      const steps = [0, 1, 2].map((rank) => urgencyColour(rank, 3, dark).background);
      expect(new Set(steps).size).toBe(3);
    }
    expect(urgencyColour(0, 1, false)).toEqual(urgencyColour(5, 1, false));
    // Nine classes at most: the ends of the scale differ.
    expect(urgencyColour(0, 9, false).background).not.toBe(urgencyColour(8, 9, false).background);
  });
});

describe('schedule', () => {
  it('puts every case into its session and knows the open days', () => {
    const schedule = scheduleOf(checked);
    expect([...schedule.openDays].sort()).toEqual(['2027-03-01', '2027-03-02', '2027-03-03']);
    expect(schedule.cells.get('2027-03-01|R1')?.[0].cases.map((item) => item.case_id)).toEqual(['C1']);
    expect(schedule.cells.get('2027-03-02|R1')?.[0].cases).toEqual([]);
    expect(schedule.cells.get('2027-03-04|R1')).toBeUndefined();
  });
  it('leaves out a case whose session is not open', () => {
    const schedule = scheduleOf({ ...checked, assignments: [placed('C1', '2027-03-06')] });
    expect([...schedule.cells.values()].flat().every((block) => block.cases.length === 0)).toBe(true);
  });
});

describe('waiting list', () => {
  it('lists the cases without a place, most urgent first, with the rule that closes most sessions first', () => {
    const rows = waitingRows(scenario, checked);
    expect(rows.map((row) => row.case.id)).toEqual(['C4', 'C3']);
    expect(rows[1].reasons).toEqual([['room_time', 5], ['icu_beds', 2]]);
    expect(rows[0].possible).toBe(0);
  });
  it('lists every case before anything is checked, by urgency and then by due date', () => {
    expect(waitingRows(scenario, null).map((row) => row.case.id)).toEqual(['C4', 'C2', 'C1', 'C3']);
  });
});

describe('surgeons', () => {
  it('reads the daily limit as the server does', () => {
    const limit = surgeonLimits(scenario);
    expect(limit('S1', '2027-03-01')).toBe(360);
    expect(limit('S1', '2027-03-02')).toBe(0);      // away
    expect(limit('S1', '2027-03-05')).toBe(0);      // not a working weekday
    expect(limit('S1', '2027-03-04')).toBe(120);    // an own row for the day wins
    expect(limit('S2', '2027-03-07')).toBe(480);
    expect(limit('nobody', '2027-03-01')).toBe(0);
  });
  it('adds up cases and minutes per surgeon', () => {
    const rows = surgeonRows(scenario, checked);
    expect(rows.map((row) => [row.id, row.name, row.cases, row.minutes, row.operatingDays])).toEqual([['S1', 'Dr. One', 2, 450, 2], ['S2', 'S2', 0, 0, 0]]);
  });
});

describe('limits', () => {
  it('finds where the plan stands at a limit', () => {
    const found = atLimit(scenario, checked);
    expect(found.sessions.map((item) => item.date)).toEqual(['2027-03-03']);
    expect(found.icuNights.map((day) => day.date)).toEqual(['2027-03-01']);
    expect(found.wardNights.map((day) => day.date)).toEqual(['2027-03-02']);   // 9 of 10 beds, target 8
    expect(found.surgeonDays.map((item) => item.date)).toEqual(['2027-03-01']);
    expect(wardTarget(checked.verification.beds[2], scenario)).toBeNull();
  });
});

describe('priorities', () => {
  it('knows a preset from its weights', () => {
    expect(presetOf(BALANCED)).toBe('balanced');
    expect(presetOf(presetGoals('stable'))).toBe('stable');
    expect(presetOf({ ...BALANCED, late_day: 21 })).toBeNull();
  });
});

describe('the Workforce roster', () => {
  const link: RosterLink = {
    input_id: 'I1', version_id: 'V1', roster_id: 'R1', name: 'Theatres', version_number: 1, saved_at: '2027-02-20T10:00:00Z', ward_id: 'OP', ward_name: 'Theatres',
    team: [{ skill_id: 'an', per_room: 1, name: 'Anaesthetist' }, { skill_id: 'tn', per_room: 2, name: 'Theatre nurse' }],
    period_start: '2027-03-01', period_days: 7, first_day: '2027-03-01', last_day: '2027-03-07', matched: ['S1'], unmatched: ['S2'],
    replaced_surgeon_days: [{ surgeon_id: 'S1', date: '2027-03-04', minutes: 120 }], replaced_team_limits: [{ dates: null, weekdays: [0], start: 480, end: 960, rooms: 2 }],
  };
  const linked: Scenario = {
    ...scenario, roster: link, surgeon_days: [{ surgeon_id: 'S1', date: '2027-03-01', minutes: 300 }, { surgeon_id: 'S1', date: '2027-03-04', minutes: 0 }],
    team_limits: [{ dates: ['2027-03-01'], weekdays: null, start: 450, end: 990, rooms: 4 }],
  };
  const saved = (rosterId: string, savedAt: string, inputId = 'I1'): SavedRoster => ({
    roster_id: rosterId, saved_at: savedAt, input_id: inputId, name: 'Theatres', version_id: `V-${rosterId}`, version_number: 2, start_date: '2027-03-01', end_date: '2027-03-28',
    staff: 27, ward_ids: null, legal: true, missing_staff: 0, edited: false, repaired: false,
  });
  const demand: TheatreDemand = {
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

  it('gives the input its own limits back', () => {
    const back = unlinkRoster(linked);
    expect(back.roster).toBeNull();
    expect(back.surgeon_days).toEqual(scenario.surgeon_days);
    expect(back.team_limits).toEqual(link.replaced_team_limits);
    expect(unlinkRoster(scenario)).toBe(scenario);
  });
  it('reads the roster again after a change of the period or of a surgeon, and only then', () => {
    const basis = rosterBasis(linked);
    expect(rosterBasis({ ...linked, days: 14 })).not.toBe(basis);
    expect(rosterBasis(setAway(linked, 'S1', '2027-03-03', '2027-03-03', true))).not.toBe(basis);
    expect(rosterBasis({ ...linked, surgeons: linked.surgeons.map((item) => ({ ...item, max_minutes_per_day: 240 })) })).not.toBe(basis);
    expect(rosterBasis({ ...linked, planning: { ...linked.planning, freeze_days: 5 }, closures: [{ room_id: null, start: '2027-03-01', end: '2027-03-01' }] })).toBe(basis);
  });
  it('keeps an absence once the roster is taken off', () => {
    const away = setAway(linked, 'S1', '2027-03-04', '2027-03-04', true);
    // Neither the roster's row for the day nor the hospital's own row behind it survives, so the absence decides.
    expect(away.surgeon_days.map((item) => item.date)).toEqual(['2027-03-01']);
    expect(unlinkRoster(away).surgeon_days).toEqual([]);
    expect(surgeonLimits(unlinkRoster(away))('S1', '2027-03-04')).toBe(0);
  });
  it('notices a roster saved after the one in use', () => {
    expect(newerRoster([], link)).toBeNull();
    expect(newerRoster([saved('R1', link.saved_at)], link)).toBeNull();
    expect(newerRoster([saved('R3', '2027-02-22T08:00:00Z'), saved('R2', '2027-02-21T08:00:00Z'), saved('R1', link.saved_at)], link)?.roster_id).toBe('R3');
    // An older roster of the same input, or a newer one of another input, is no news.
    expect(newerRoster([saved('R0', '2027-02-19T08:00:00Z'), saved('R9', '2027-02-25T08:00:00Z', 'I2')], link)).toBeNull();
    expect(newerRoster([saved('R3', '2027-02-22T08:00:00Z')], null)).toBeNull();
  });
  it('lists the staff a plan needs per day and time', () => {
    expect(demandLines(demand)).toEqual([
      { date: '2027-03-01', start: 480, end: 720, rooms: 3, people: [3, 6] },
      { date: '2027-03-01', start: 720, end: 960, rooms: 2, people: [2, 4] },
      { date: '2027-03-02', start: 0, end: 0, rooms: 0, people: [0, 0] },
      { date: '2027-03-03', start: 480, end: 900, rooms: 1, people: [1, 2] },
    ]);
  });
  it('puts the staffing times into a Workforce input without counting twice', () => {
    const usual = { ward_id: 'OP', skill_id: 'an', dates: null, weekdays: [0, 1, 2, 3, 4], start: 480, end: 960, people: 4 };
    const other = { ward_id: 'ICU', skill_id: 'an', dates: ['2027-03-01'], weekdays: null, start: 0, end: 1440, people: 1 };
    const input = { start_date: '2027-03-01', days: 2, name: 'Theatres', time_demand: [usual, other] };
    const first = withDemand(input, demand);
    // The usual weekday figure and another ward's lines stay; the day outside the Workforce input's period is left out.
    expect(first.lines).toBe(3);
    expect(first.scenario.name).toBe('Theatres');
    expect(first.scenario.time_demand).toEqual([usual, other, demand.time_demand[0], demand.time_demand[1], { ...demand.time_demand[2], dates: ['2027-03-01'] }]);
    // Saving the same plan again, or a later plan for the same days, replaces the lines of those days.
    const again = withDemand(first.scenario, demand);
    expect(again.scenario.time_demand).toEqual(first.scenario.time_demand);
    const later = withDemand(first.scenario, { ...demand, time_demand: [{ ward_id: 'OP', skill_id: 'an', dates: ['2027-03-02'], start: 480, end: 960, people: 2 }] });
    expect(later.scenario.time_demand).toEqual([usual, other, { ward_id: 'OP', skill_id: 'an', dates: ['2027-03-02'], start: 480, end: 960, people: 2 }]);
    expect(withDemand({ start_date: '2027-04-01', days: 7 }, demand)).toEqual({ scenario: { start_date: '2027-04-01', days: 7, time_demand: [] }, lines: 0 });
  });
});

describe('texts', () => {
  it('has every text in three languages, with the same placeholders', () => {
    for (const [key, texts] of Object.entries(ALL_TEXTS)) {
      const marks = texts.map((text) => (text.match(/\{\d\}/g) ?? []).sort().join());
      expect(texts.every((text) => text.trim().length > 0), key).toBe(true);
      expect(new Set(marks).size, key).toBe(1);
    }
  });
  it('says "điều kiện" in Vietnamese', () => {
    expect(Object.values(ALL_TEXTS).some((texts) => /ràng buộc/i.test(texts[1]))).toBe(false);
  });
});
