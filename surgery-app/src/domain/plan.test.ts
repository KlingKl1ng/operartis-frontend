import { describe, expect, it } from 'vitest';
import { checked, demand, finding, link, linked, load, option, placed, savedRoster, scenario } from '../testing/example';
import { urgencyColor } from './colors';
import { BALANCED, mostOf, PRESET_IDS, presetGoals, presetOf, withOwn } from './goals';
import {
  absences, addDays, atLimit, breachCases, caseFilter, clock, closuresInPeriod, demandLines, findingsFor, lockCase, moveRow, newerRoster, openOptions, planKey, planningDates, published,
  rosterBasis, rowsOf, scheduleOf, setAway, settingsSignature, shortName, signature, surgeonLimits, surgeonRows, unlinkRoster, urgencyRanks, usualHours, waitingRows, wardTarget, weekday, withDemand,
} from './plan';
import type { Checked } from './types';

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
  it('lists the open sessions, the one that costs least first', () => {
    const options = [option('2027-03-01', 0, { current: true }), option('2027-03-02', -40, { blockers: ['room_time'] }), option('2027-03-03', 12), option('2027-03-04', -5)];
    expect(openOptions(options).map((item) => item.date)).toEqual(['2027-03-04', '2027-03-03']);
    expect(openOptions(options.slice(0, 2))).toEqual([]);
  });
  it('finds the cases a broken rule points at', () => {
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
    expect(findingsFor(plan, 'C2').map((item) => item.code)).toEqual(['surgeon_unavailable']);
    expect(findingsFor(plan, 'C3')).toEqual([]);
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
      const steps = [0, 1, 2].map((rank) => urgencyColor(rank, 3, dark).background);
      expect(new Set(steps).size).toBe(3);
    }
    expect(urgencyColor(0, 1, false)).toEqual(urgencyColor(5, 1, false));
    // Nine classes at most: the ends of the scale differ.
    expect(urgencyColor(0, 9, false).background).not.toBe(urgencyColor(8, 9, false).background);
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

describe('what the plan shows', () => {
  const schedule = scheduleOf(checked);
  it('names the usual hours of a room once, and only when every session has them', () => {
    expect(usualHours(schedule, planningDates(scenario), 'R1')).toEqual({ start: 480, end: 960 });
    const other = scheduleOf({ ...checked, verification: { ...checked.verification, sessions: [load('2027-03-01'), load('2027-03-02', { start: 540 })] } });
    expect(usualHours(other, planningDates(scenario), 'R1')).toBeNull();
    const two = scheduleOf({ ...checked, verification: { ...checked.verification, sessions: [load('2027-03-01', { session_id: 'AM', end: 720 }), load('2027-03-01', { session_id: 'PM', start: 780 })] } });
    expect(usualHours(two, planningDates(scenario), 'R1')).toBeNull();
    expect(usualHours(schedule, planningDates(scenario), 'R9')).toBeNull();
  });
  it('brings out the cases that are asked for, by any of the three ways and all at once', () => {
    const found = (words: string, specialty = '', surgeon = '') => { const fits = caseFilter(scenario, { words, specialty, surgeon }); return fits && scenario.cases.filter((item) => fits(item, item.id)).map((item) => item.id); };
    expect(found('')).toBeNull();
    expect(found('  c2 ')).toEqual(['C2']);
    expect(found('hip')).toHaveLength(4);
    expect(found('dr. one')).toHaveLength(4);
    expect(found('hip', 'ORT', 'S2')).toEqual([]);
    expect(found('', 'ORT')).toHaveLength(4);
  });
  it('shortens a name to the part that fits a block', () => {
    expect(['Dr. Anna Meyer', 'Meyer, Anna', 'Nguyễn Văn An', 'Meyer', 'SG01'].map(shortName)).toEqual(['Meyer', 'Meyer', 'Nguyễn Văn An', 'Meyer', 'SG01']);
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
    for (const id of PRESET_IDS) expect(presetOf(presetGoals(id))).toBe(id);
  });
  it('a weight from a file stays within its slider, a planning time in its list', () => {
    expect(mostOf('late_day', 20)).toBe(80);
    expect(mostOf('late_day', 500)).toBe(500);
    expect(withOwn([5, 10], 7)).toEqual([5, 7, 10]);
    expect(withOwn([5, 10], 10)).toEqual([5, 10]);
  });
});

describe('the Workforce roster', () => {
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
    expect(newerRoster([savedRoster('R1', link.saved_at)], link)).toBeNull();
    expect(newerRoster([savedRoster('R3', '2027-02-22T08:00:00Z'), savedRoster('R2', '2027-02-21T08:00:00Z'), savedRoster('R1', link.saved_at)], link)?.roster_id).toBe('R3');
    // An older roster of the same input, or a newer one of another input, is no news.
    expect(newerRoster([savedRoster('R0', '2027-02-19T08:00:00Z'), savedRoster('R9', '2027-02-25T08:00:00Z', 'I2')], link)).toBeNull();
    expect(newerRoster([savedRoster('R3', '2027-02-22T08:00:00Z')], null)).toBeNull();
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
