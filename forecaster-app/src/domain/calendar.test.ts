import { describe, expect, test } from 'vitest';
import {
  calendarConflictBulkResolutionPatch, calendarConflictDateLabel, calendarConflictResolutionPatch, calendarCoverageShortfall, calendarDisablePatch,
  dropCoveredHolidayProposals, findCalendarExceptionConflicts, firstWeeklyRedundantDate, forecastEndDate, groupCalendarConflicts, mergeProposedHolidayClosures,
  overlappingExceptionMessage, proposableHolidayClosures, pruneCalendarConflictsSeen, pruneCalendarSalesResolutions, retainPendingHolidayProposals,
  sortedCalendarExceptionRows, suggestedOpeningWeekdays, visibleCalendarExceptions, weeklyExceptionConflicts, weeklyRedundantExceptionMessage,
} from './calendar';
import type { CalendarException, CalendarSalesResolutions, OperatingCalendar } from './types';

describe('conflicts', () => {
  const group = groupCalendarConflicts;

  test('groups shared dates, preserves every affected ID, and removes only represented duplicate alerts', () => {
    const review = {
      records: [
        { ds: '2026-02-14', unique_id: 'B', conflict: true },
        { ds: '2026-02-14', unique_id: 'A', conflict: true },
        { ds: '2026-01-12', unique_id: 'A', conflict: true },
        { ds: '2026-02-14', unique_id: 'B', conflict: true },
        { ds: '2026-01-13', unique_id: 'C', closed: true, conflict: false },
      ], items: [{ id: 'A', conflicts: 2, error: 'Sales on closures' }, { id: 'B', conflicts: 1, error: 'Sales on closures' }],
      calendar_errors: ['A: Sales on closures', 'B: Sales on closures', 'C: No open observations']
    };
    expect(group(review)).toStrictEqual({
      dates: [
        { date: '2026-01-12', items: [{ id: 'A', original: undefined }], ids: ['A'] },
        { date: '2026-02-14', items: [{ id: 'A', original: undefined }, { id: 'B', original: undefined }], ids: ['A', 'B'] },
      ], itemCount: 2, otherErrors: ['C: No open observations']
    });
  });

  test('does not hide errors when detailed conflict records are unavailable', () => {
    expect(group(null)).toStrictEqual({ dates: [], itemCount: 0, otherErrors: [] });
    const review = { items: [{ id: 'A', conflicts: 1, error: 'Conflict' }], calendar_errors: ['A: Conflict'] };
    expect(group(review).otherErrors).toStrictEqual(['A: Conflict']);
  });
});

describe('exceptions', () => {
  const findConflicts = findCalendarExceptionConflicts, overlapMessage = overlappingExceptionMessage;
  const exception = (status: CalendarException['status'], start = '2026-02-14', end = start, ids: string[] = []): CalendarException => ({ status, start, end, ids });

  test('opposite statuses on the same date are reported with their exception indices', () => {
    expect(findConflicts([exception('open'), exception('closed')])).toStrictEqual([{ indices: [0, 1], start: '2026-02-14', end: '2026-02-14', ids: [] }]);
  });

  test('date ranges identify the actual overlap regardless of status or item IDs', () => {
    expect(findConflicts([exception('open', '2026-02-10', '2026-02-20', ['A', 'B']), exception('closed', '2026-02-14', '2026-02-25', ['C'])])).toStrictEqual([{ indices: [0, 1], start: '2026-02-14', end: '2026-02-20', ids: [] }]);
  });

  test('distinct days are allowed, but the same day cannot appear twice', () => {
    expect(findConflicts([exception('open'), exception('closed', '2026-02-15')])).toStrictEqual([]);
    expect(findConflicts([exception('open', undefined, undefined, ['A']), exception('closed', undefined, undefined, ['B'])]).length).toBe(1);
    expect(findConflicts([exception('open'), exception('closed', undefined, undefined, ['A'])]).length).toBe(1);
    expect(overlapMessage(exception('closed'), [exception('open')])).toMatch(/already in the exception list/);
    expect(overlapMessage(exception('closed', '2026-02-15'), [exception('open')])).toBe('');
  });

  test('repeated Open and Closed rules also conflict, including partially overlapping ranges', () => {
    for (const status of ['open', 'closed'] as const) {
      expect(findConflicts([exception(status), exception(status)]).length).toBe(1);
      expect(findConflicts([exception(status, '2026-02-10', '2026-02-15', ['A']), exception(status, '2026-02-14', '2026-02-20', ['A'])]).length).toBe(1);
    }
  });
});

describe('exceptions and the weekly schedule', () => {
  const weekly = { firstWeeklyRedundantDate, weeklyRedundantExceptionMessage, weeklyExceptionConflicts };
  const weekdays = [0, 1, 2, 3, 4];

  test('closed Saturdays and open Mondays are rejected as weekly-schedule duplicates', () => {
    const closedSaturday = { status: 'closed', start: '2026-01-03', end: '2026-01-03', ids: [] };
    const openMonday = { status: 'open', start: '2026-01-05', end: '2026-01-05', ids: [] };
    expect(weekly.firstWeeklyRedundantDate(closedSaturday, weekdays, [])).toBe('2026-01-03');
    expect(weekly.firstWeeklyRedundantDate(openMonday, weekdays, [])).toBe('2026-01-05');
    expect(weekly.weeklyRedundantExceptionMessage(closedSaturday, weekdays, [])).toMatch(/already closed/);
    expect(weekly.weeklyRedundantExceptionMessage(openMonday, weekdays, [])).toMatch(/already open/);
    expect(weekly.weeklyExceptionConflicts([{ ...closedSaturday, label: 'Extra Saturday' }], weekdays)).toStrictEqual([{
      indices: [0], start: '2026-01-03', end: '2026-01-03', ids: [],
      message: 'Closed exceptions are only for days that are usually open. This date is already closed by the weekly schedule.',
    }]);
    expect(weekly.weeklyExceptionConflicts([{ ...openMonday, label: 'New Year\'s Day' }], weekdays)).toStrictEqual([]);
    expect(weekly.firstWeeklyRedundantDate({ status: 'Closed', start: '2026-01-03', end: '2026-01-03', ids: [] }, ['0', '1', '2', '3', '4'], [])).toBe('2026-01-03');
  });

  test('open Saturdays, closed Mondays and item reopenings of weekday closures are allowed', () => {
    expect(weekly.firstWeeklyRedundantDate({ status: 'open', start: '2026-01-03', end: '2026-01-03', ids: [] }, weekdays, [])).toBe(null);
    expect(weekly.firstWeeklyRedundantDate({ status: 'closed', start: '2026-01-05', end: '2026-01-05', ids: [] }, weekdays, [])).toBe(null);
    const closedMonday = { status: 'closed', start: '2026-01-05', end: '2026-01-05', ids: [] };
    const openMondayA = { status: 'open', start: '2026-01-05', end: '2026-01-05', ids: ['A'] };
    expect(weekly.firstWeeklyRedundantDate(openMondayA, weekdays, [closedMonday])).toBe(null);
    expect(weekly.weeklyExceptionConflicts([{ ...openMondayA, label: 'Recorded sales kept' }, closedMonday], weekdays)).toStrictEqual([]);
  });
});

describe('sales on closed days, holidays and coverage', () => {
  const resolveConflicts = calendarConflictResolutionPatch, resolveAllConflicts = calendarConflictBulkResolutionPatch;
  const pruneResolutions = pruneCalendarSalesResolutions, pruneConflictsSeen = pruneCalendarConflictsSeen, disableCalendar = calendarDisablePatch;
  const mergeHolidays = mergeProposedHolidayClosures, proposableHolidays = proposableHolidayClosures, retainProposals = retainPendingHolidayProposals;
  const visibleExceptions = visibleCalendarExceptions, sortedExceptions = sortedCalendarExceptionRows, conflictDateLabel = calendarConflictDateLabel;

  test('groups conflict values and keeps recorded sales by opening the exception', () => {
    const review = {
      records: [
        { ds: '2023-01-20', unique_id: 'B', original: 16, conflict: true },
        { ds: '2023-01-20', unique_id: 'A', original: 27, conflict: true },
        { ds: '2023-01-21', unique_id: 'A', original: 5, conflict: false },
      ], items: [], calendar_errors: []
    };
    const grouped = groupCalendarConflicts(review);
    expect(grouped.dates).toStrictEqual([{ date: '2023-01-20', items: [{ id: 'A', original: 27 }, { id: 'B', original: 16 }], ids: ['A', 'B'] }]);
    const calendar: Partial<OperatingCalendar> = { enabled: true, weekdays: [0, 1, 2, 3, 4], exceptions: [{ start: '2023-01-20', end: '2023-01-20', status: 'closed', ids: [], label: 'Lunar New Year' }] };
    const current: CalendarSalesResolutions = { A: { '2023-01-19': 'open', '2023-01-20': 'closed' } };
    const keep = resolveConflicts(calendar, current, grouped.dates[0], 'open');
    expect(keep.operating_calendar.exceptions).toStrictEqual([
      { start: '2023-01-20', end: '2023-01-20', status: 'open', ids: [], label: 'Lunar New Year' },
    ]);
    expect(keep.calendar_sales_resolutions).toStrictEqual({});
    expect(current).toStrictEqual({ A: { '2023-01-19': 'open', '2023-01-20': 'closed' } });
    const confirm = resolveConflicts(calendar, { A: { '2023-01-19': 'open' } }, grouped.dates[0], 'closed');
    expect(confirm.operating_calendar.exceptions).toStrictEqual(calendar.exceptions);
    expect(confirm.calendar_sales_resolutions).toStrictEqual({ A: { '2023-01-20': 'closed' }, B: { '2023-01-20': 'closed' } });
  });

  test('confirm closed on a weekly closed day does not add an exception', () => {
    const group = { date: '2026-01-03', ids: ['DATE-001'] };
    const confirm = resolveConflicts({ enabled: true, weekdays: [0, 1, 2, 3, 4], exceptions: [] }, {}, group, 'closed');
    expect(confirm.operating_calendar.exceptions).toStrictEqual([]);
    expect(confirm.calendar_sales_resolutions).toStrictEqual({ 'DATE-001': { '2026-01-03': 'closed' } });
    const reopened = pruneResolutions(confirm.calendar_sales_resolutions, [{ start: '2026-01-03', end: '2026-01-03', status: 'open', ids: [], label: 'Extra Saturday opening' }]);
    expect(reopened).toStrictEqual({});
    expect(pruneResolutions(confirm.calendar_sales_resolutions, [])).toStrictEqual(confirm.calendar_sales_resolutions);
  });

  test('keep recorded sales splits a closed range and adds an open exception for recorded sales', () => {
    const friday = { date: '2023-01-20', ids: ['A'] };
    const split = resolveConflicts({ weekdays: [0, 1, 2, 3, 4], exceptions: [{ start: '2023-01-19', end: '2023-01-21', status: 'closed', ids: [], label: 'Break' }] }, {}, friday, 'open');
    expect(split.operating_calendar.exceptions).toStrictEqual([
      { start: '2023-01-19', end: '2023-01-19', status: 'closed', ids: [], label: 'Break' },
      { start: '2023-01-21', end: '2023-01-21', status: 'closed', ids: [], label: 'Break' },
      { start: '2023-01-20', end: '2023-01-20', status: 'open', ids: [], label: 'Break' },
    ]);
    const saturday = { date: '2026-01-03', ids: ['A'] };
    const added = resolveConflicts({ weekdays: [0, 1, 2, 3, 4], exceptions: [] }, {}, saturday, 'open');
    expect(added.operating_calendar.exceptions).toStrictEqual([{ start: '2026-01-03', end: '2026-01-03', status: 'open', ids: ['A'], label: 'Recorded sales kept' }]);
    const newYear = { date: '2023-01-01', ids: ['GOINANI4060', 'GOINANI5070'] };
    const holiday = resolveConflicts({ weekdays: [0, 1, 2, 3, 4, 5, 6], exceptions: [{ start: '2023-01-01', end: '2023-01-01', status: 'closed', ids: [], label: "New Year's Day" }] }, {}, newYear, 'open');
    expect(holiday.operating_calendar.exceptions).toStrictEqual([
      { start: '2023-01-01', end: '2023-01-01', status: 'open', ids: [], label: "New Year's Day" },
    ]);
  });

  test('proposed holidays stay out of exceptions until apply, then hide until the conflict is resolved', () => {
    const proposals = [{ date: '2023-01-01', label: "New Year's Day" }];
    const merged = mergeHolidays([], proposals);
    expect(merged).toStrictEqual([{ start: '2023-01-01', end: '2023-01-01', status: 'closed', ids: [], label: "New Year's Day" }]);
    expect(visibleExceptions(merged, proposals)).toStrictEqual([]);
    expect(visibleExceptions(merged, [])).toStrictEqual(merged);
    const stillPending = retainProposals(proposals, merged, ['2023-01-01']);
    expect(stillPending).toStrictEqual(proposals);
    expect(retainProposals(proposals, merged, [])).toStrictEqual([]);
    expect(retainProposals(proposals, [], ['2023-01-01'])).toStrictEqual(proposals);
    const opened: CalendarException[] = [{ start: '2023-01-01', end: '2023-01-01', status: 'open', ids: [], label: "New Year's Day" }];
    expect(visibleExceptions(opened, proposals)).toStrictEqual(opened);
  });

  test('visible exceptions are listed oldest to newest by start date', () => {
    const exceptions: CalendarException[] = [
      { start: '2023-01-20', end: '2023-01-20', status: 'open', ids: [], label: '29 of Lunar New Year' },
      { start: '2023-01-01', end: '2023-01-01', status: 'open', ids: [], label: "New Year's Day" },
      { start: '2023-01-02', end: '2023-01-02', status: 'open', ids: [], label: "New Year's Day (observed)" },
    ];
    expect(sortedExceptions(exceptions, []).map(({ row, index }) => ({ start: row.start, index }))).toStrictEqual([
      { start: '2023-01-01', index: 1 },
      { start: '2023-01-02', index: 2 },
      { start: '2023-01-20', index: 0 },
    ]);
    const proposals = [{ date: '2023-01-02', label: "New Year's Day (observed)" }];
    // A proposed closure stays hidden while it is pending; once it was kept open it is listed.
    const pending = exceptions.map((row): CalendarException => (row.start === '2023-01-02' ? { ...row, status: 'closed' } : row));
    expect(sortedExceptions(pending, proposals).map(({ row }) => row.start)).toStrictEqual(['2023-01-01', '2023-01-20']);
    expect(sortedExceptions(exceptions, proposals).map(({ row }) => row.start)).toStrictEqual(['2023-01-01', '2023-01-02', '2023-01-20']);
  });

  test('applying calendar without an exception clears stale conflict history for that date', () => {
    const seen = { A: ['2023-01-02', '2023-01-20'] };
    const exceptions: CalendarException[] = [{ start: '2023-01-20', end: '2023-01-20', status: 'open', ids: [], label: '29 of Lunar New Year' }];
    const resolutions: CalendarSalesResolutions = { A: { '2023-01-01': 'closed' } };
    expect(pruneConflictsSeen(seen, exceptions, resolutions)).toStrictEqual({ A: ['2023-01-01', '2023-01-20'] });
    expect(pruneConflictsSeen(seen, [], resolutions)).toStrictEqual({ A: ['2023-01-01'] });
    expect(pruneConflictsSeen(seen, [], {})).toStrictEqual({});
  });

  test('propose all closures skips opened, weekly-closed and already proposed holidays', () => {
    const holidays = [
      { date: '2023-01-01', label: "New Year's Day" },
      { date: '2023-01-02', label: "New Year's Day (observed)" },
      { date: '2023-01-20', label: '29 of Lunar New Year' },
      { date: '2023-01-21', label: "Lunar New Year's Eve" },
      { date: '2023-01-22', label: 'Lunar New Year' },
    ];
    const weekdays = [0, 1, 2, 3, 4, 5, 6];
    expect(proposableHolidays(holidays, [{ start: '2023-01-01', end: '2023-01-01', status: 'open', ids: [], label: "New Year's Day" }], [{ date: '2023-01-02', label: "New Year's Day (observed)" }], weekdays)).toStrictEqual([
      { date: '2023-01-20', label: '29 of Lunar New Year' },
      { date: '2023-01-21', label: "Lunar New Year's Eve" },
      { date: '2023-01-22', label: 'Lunar New Year' },
    ]);
    expect(proposableHolidays(holidays, [], [], [0, 1, 2, 3, 4]).map((row) => row.date)).toStrictEqual(['2023-01-02', '2023-01-20']);
  });

  test('conflict dates show the holiday exception label when the closure was proposed', () => {
    const exceptions: CalendarException[] = [{ start: '2023-01-01', end: '2023-01-01', status: 'closed', ids: [], label: "New Year's Day" }, { start: '2023-01-20', end: '2023-01-20', status: 'closed', ids: [], label: '29 of Lunar New Year' }];
    expect(conflictDateLabel(exceptions, '2023-01-01')).toBe("New Year's Day");
    expect(conflictDateLabel(exceptions, '2023-01-20')).toBe('29 of Lunar New Year');
    expect(conflictDateLabel(exceptions, '2023-01-03')).toBe('');
  });

  test('bulk conflict resolution applies keep-open across every grouped date', () => {
    const calendar: Partial<OperatingCalendar> = {
      weekdays: [0, 1, 2, 3, 4, 5, 6], exceptions: [
        { start: '2023-01-01', end: '2023-01-01', status: 'closed', ids: [], label: "New Year's Day" },
        { start: '2023-01-02', end: '2023-01-02', status: 'closed', ids: [], label: "New Year's Day (observed)" },
      ]
    };
    const groups = [
      { date: '2023-01-01', ids: ['A', 'B'] },
      { date: '2023-01-02', ids: ['A', 'B'] },
    ];
    const bulk = resolveAllConflicts(calendar, { 'A': { '2023-01-01': 'closed' } }, groups, 'open');
    expect(bulk.operating_calendar.exceptions).toStrictEqual([
      { start: '2023-01-01', end: '2023-01-01', status: 'open', ids: [], label: "New Year's Day" },
      { start: '2023-01-02', end: '2023-01-02', status: 'open', ids: [], label: "New Year's Day (observed)" },
    ]);
    expect(bulk.calendar_sales_resolutions).toStrictEqual({});
    const confirm = resolveAllConflicts(calendar, {}, groups, 'closed');
    expect(confirm.calendar_sales_resolutions).toStrictEqual({ A: { '2023-01-01': 'closed', '2023-01-02': 'closed' }, B: { '2023-01-01': 'closed', '2023-01-02': 'closed' } });
  });

  test('turning the calendar off restores the pre-enable policy and does not keep recorded sales', () => {
    const applied: OperatingCalendar = { enabled: true, start: '2023-01-01', end: '2025-12-31', weekdays: [0, 1, 2, 3, 4], ids: [], exceptions: [{ start: '2023-02-26', end: '2023-02-26', status: 'closed', ids: [], label: 'Holiday' }] };
    const restore = { operating_calendar: { enabled: false, start: '', end: '', weekdays: [0, 1, 2, 3, 4], ids: [], exceptions: [] }, calendar_sales_resolutions: {}, calendar_conflicts_seen: {}, frequency: null };
    const reverted = disableCalendar(applied, { 'DATE-001': { '2023-02-26': 'open' } }, 'daily', restore);
    expect(reverted.operating_calendar.enabled).toBe(false);
    expect(reverted.operating_calendar.exceptions).toStrictEqual([]);
    expect(reverted.calendar_sales_resolutions).toStrictEqual({});
    expect(reverted.calendar_conflicts_seen).toStrictEqual({});
    expect(reverted.frequency).toBe(null);
    const deactivated = disableCalendar(applied, { 'DATE-001': { '2023-02-26': 'closed' } }, 'daily', null);
    expect(deactivated.operating_calendar.enabled).toBe(false);
    expect(deactivated.operating_calendar.exceptions).toStrictEqual(applied.exceptions);
    expect(deactivated.calendar_sales_resolutions).toStrictEqual({});
    expect(deactivated.calendar_conflicts_seen).toStrictEqual({});
    expect(deactivated.frequency).toBe('daily');
  });

  test('a run is stopped before it starts when its forecast passes the end of the calendar', () => {
    expect(forecastEndDate('2026-03-31', 30, 'daily')).toBe('2026-04-30');
    expect(forecastEndDate('2026-04-03', 2, 'business_daily')).toBe('2026-04-07');   // Friday, then Monday and Tuesday
    expect(forecastEndDate('', 6, 'daily')).toBe(null);
    const calendar = { enabled: true, start: '2025-01-01', end: '2026-04-10' };
    expect(calendarCoverageShortfall(calendar, '2026-03-31', 30, 'daily')).toStrictEqual({ calendarEnd: '2026-04-10', forecastEnd: '2026-04-30' });
    expect(calendarCoverageShortfall(calendar, '2026-03-31', 10, 'daily')).toBe(null);
    expect(calendarCoverageShortfall({ ...calendar, enabled: false }, '2026-03-31', 30, 'daily')).toBe(null);
    expect(calendarCoverageShortfall(calendar, undefined, 30, 'daily')).toBe(null);
  });

  test('a proposed holiday covered by another exception is settled, its own closure keeps it pending', () => {
    const proposals = [{ date: '2026-04-03', label: 'Good Friday' }];
    expect(dropCoveredHolidayProposals(proposals, [{ start: '2026-04-02', end: '2026-04-04', status: 'closed', ids: [], label: 'Easter break' }])).toStrictEqual([]);
    expect(dropCoveredHolidayProposals(proposals, [{ start: '2026-04-03', end: '2026-04-03', status: 'closed', ids: ['A'], label: 'Stocktaking' }])).toStrictEqual([]);
    expect(dropCoveredHolidayProposals(proposals, [{ start: '2026-04-03', end: '2026-04-03', status: 'open', ids: [], label: 'Good Friday' }])).toStrictEqual([]);
    expect(dropCoveredHolidayProposals(proposals, [{ start: '2026-04-03', end: '2026-04-03', status: 'closed', ids: [], label: 'Good Friday' }])).toStrictEqual(proposals);
    expect(dropCoveredHolidayProposals(proposals, [{ start: '2026-05-01', end: '2026-05-01', status: 'closed', ids: [], label: 'Labor Day' }])).toStrictEqual(proposals);
  });

  test('a confirmed closure is forgotten with the closure it belonged to', () => {
    const resolutions: CalendarSalesResolutions = { A: { '2026-01-01': 'closed', '2026-01-04': 'closed' } };       // a Thursday and a Sunday
    const weekdays = [0, 1, 2, 3, 4, 5];
    const holiday: CalendarException[] = [{ start: '2026-01-01', end: '2026-01-01', status: 'closed', ids: [], label: "New Year's Day" }];
    expect(pruneResolutions(resolutions, holiday, weekdays)).toStrictEqual(resolutions);
    expect(pruneResolutions(resolutions, [], weekdays)).toStrictEqual({ A: { '2026-01-04': 'closed' } });   // the weekly closed day stays decided
    expect(pruneResolutions(resolutions, [{ ...holiday[0], ids: ['B'] }], weekdays)).toStrictEqual({ A: { '2026-01-04': 'closed' } });
  });

  test('the first week of a calendar comes from the weekdays with recorded sales', () => {
    const records: Array<{ unique_id: string; ds: string; original: number | null }> = [];
    for (let day = 5; day <= 32; day++) {                                              // four weeks from Monday 2026-01-05
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10), weekday = (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
      records.push({ unique_id: 'A', ds: date, original: weekday < 6 ? 10 : null });
      records.push({ unique_id: 'B', ds: date, original: weekday < 5 ? 0 : weekday === 6 && day === 11 ? 3 : null });
    }
    expect(suggestedOpeningWeekdays(records)).toStrictEqual([0, 1, 2, 3, 4, 5]);          // one Sunday with a sale in four is not an opening day
    expect(suggestedOpeningWeekdays([])).toBe(null);
    expect(suggestedOpeningWeekdays([{ ds: '2026-01-05', original: 0 }])).toBe(null);
  });
});
