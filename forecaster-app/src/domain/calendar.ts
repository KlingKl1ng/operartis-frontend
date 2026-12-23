// The operating calendar: opening weekdays, exceptions, public holidays, and
// what to do about sales recorded on a day it says is closed.
// Dates are YYYY-MM-DD texts; weekday 0 is Monday.
import type {
  CalendarConflictsSeen, CalendarException, CalendarSalesResolutions, Frequency, OperatingCalendar, PreviewReview,
} from './types';

type Maybe<T> = T | null | undefined;
type Weekdays = Maybe<ReadonlyArray<number | string>>;
type Exceptions = Maybe<readonly CalendarException[]>;

export interface CalendarConflictDate {
  date: string;
  items: Array<{ id: string; original: number | null | undefined }>;
  ids: string[];
}
export interface CalendarConflicts {
  dates: CalendarConflictDate[];
  itemCount: number;
  /** Messages about something else than the listed conflicts. */
  otherErrors: string[];
}
/** What a decision needs of a conflict date. */
export type ConflictGroup = Pick<CalendarConflictDate, 'date' | 'ids'>;

export const groupCalendarConflicts = (review: Maybe<{
  records?: PreviewReview['records'];
  items?: Array<Pick<PreviewReview['items'][number], 'id' | 'conflicts' | 'error'>>;
  calendar_errors?: string[];
}>): CalendarConflicts => {
  const dates = new Map<string, Map<string, number | null | undefined>>(), ids = new Set<string>();
  for (const row of review?.records || []) {
    if (!row.conflict) continue;
    if (!dates.has(row.ds)) dates.set(row.ds, new Map());
    dates.get(row.ds)!.set(row.unique_id, row.original);
    ids.add(row.unique_id);
  }
  const groupedErrors = new Set((review?.items || []).filter((item) => item.conflicts && ids.has(item.id)).map((item) => `${item.id}: ${item.error}`));
  return {
    dates: [...dates].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items: [...items].sort(([a], [b]) => a.localeCompare(b)).map(([id, original]) => ({ id, original })), ids: [...items.keys()].sort() })),
    itemCount: ids.size,
    otherErrors: (review?.calendar_errors || []).filter((message) => !groupedErrors.has(message)),
  };
};

export const calendarConflictShiftDate = (date: string, days: number): string => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};
export const calendarIsoWeekday = (date: string): number => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

// The last date a forecast of `steps` periods reaches, for the two frequencies a calendar supports.
export const forecastEndDate = (lastDate: Maybe<string>, steps: string | number, frequency: Maybe<string>): string | null => {
  let date = String(lastDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  for (let left = Math.max(0, Number(steps) || 0); left > 0;) {
    date = calendarConflictShiftDate(date, 1);
    if (frequency !== 'business_daily' || calendarIsoWeekday(date) < 5) left--;
  }
  return date;
};
// A run fails when its forecast dates pass the calendar's end: found here before it starts.
export const calendarCoverageShortfall = (
  calendar: Maybe<Partial<OperatingCalendar>>,
  lastDate: Maybe<string>,
  steps: string | number,
  frequency: Maybe<string>,
): { calendarEnd: string; forecastEnd: string } | null => {
  if (!calendar?.enabled || !calendar.end) return null;
  const forecastEnd = forecastEndDate(lastDate, steps, frequency);
  return forecastEnd && forecastEnd > calendar.end ? { calendarEnd: calendar.end, forecastEnd } : null;
};

export const calendarWeekdayOpen = (weekdays: Weekdays, date: string): boolean => (weekdays || []).map(Number).includes(calendarIsoWeekday(date));
export const calendarExceptionCovers = (row: CalendarException, date: string, ids: Maybe<string[]>): boolean => (
  row.start <= date && date <= row.end && (!row.ids?.length || !(ids || []).length || ids!.some((id) => row.ids.includes(id)))
);

// --- Public holidays ---

/** A public holiday, or one proposed as a closure. */
export interface Holiday {
  date: string;
  label: string;
}
type Holidays = Maybe<readonly Holiday[]>;

export const mergeProposedHolidayClosures = (exceptions: Exceptions, proposals: Holidays): CalendarException[] => {
  const next = [...(exceptions || [])];
  for (const row of proposals || []) {
    const date = row.date, label = String(row.label || '').trim().slice(0, 120);
    if (!date || !label) continue;
    if (next.some((item) => item.start <= date && date <= (item.end || item.start))) continue;
    next.push({ start: date, end: date, status: 'closed', ids: [], label });
  }
  return next;
};
export const isPendingHolidayClosure = (row: Maybe<CalendarException>, proposals: Maybe<ReadonlyArray<Pick<Holiday, 'date'>>>): boolean => (
  !!row && row.status !== 'open' && !(row.ids || []).length && row.start === row.end && (proposals || []).some((item) => item.date === row.start)
);
export interface HolidayState {
  opened: boolean;
  closedAdded: boolean;
  alreadyClosed: boolean;
  proposed: boolean;
  appliedPending: boolean;
  canPropose: boolean;
}
/** What the calendar already says about a holiday, and so what its button does. */
export const holidaySuggestionState = (row: Maybe<Pick<Holiday, 'date'>>, exceptions: Exceptions, proposals: Holidays, weekdays: Weekdays): HolidayState => {
  const date = row?.date as string;
  const opened = (exceptions || []).some((item) => item.status === 'open' && item.start <= date && date <= (item.end || item.start));
  const closedException = (exceptions || []).some((item) => item.status !== 'open' && item.start <= date && date <= (item.end || item.start));
  const proposed = (proposals || []).some((item) => item.date === date);
  const pending = isPendingHolidayClosure({ status: 'closed', ids: [], start: date, end: date }, proposals);
  const closedAdded = closedException && !pending;
  const alreadyClosed = !calendarWeekdayOpen(weekdays, date);
  const appliedPending = proposed && closedException;
  return { opened, closedAdded, alreadyClosed, proposed, appliedPending, canPropose: !opened && !closedAdded && !alreadyClosed && !appliedPending && !proposed };
};
export const proposableHolidayClosures = (holidays: Holidays, exceptions: Exceptions, proposals: Holidays, weekdays: Weekdays): Holiday[] => (
  (holidays || []).filter((row) => holidaySuggestionState(row, exceptions, proposals, weekdays).canPropose).map((row) => ({ date: row.date, label: String(row.label || '').trim().slice(0, 120) }))
);
export const visibleCalendarExceptions = (exceptions: Exceptions, proposals: Holidays): CalendarException[] => (exceptions || []).filter((row) => !isPendingHolidayClosure(row, proposals));
/** The exceptions to list, oldest first, each with its position in the calendar. */
export const sortedCalendarExceptionRows = (exceptions: Exceptions, proposals: Holidays): Array<{ row: CalendarException; index: number }> => (exceptions || [])
  .map((row, index) => ({ row, index }))
  .filter(({ row }) => !isPendingHolidayClosure(row, proposals))
  .sort((left, right) => {
    const byStart = String(left.row.start || '').localeCompare(String(right.row.start || ''));
    return byStart || String(left.row.end || left.row.start || '').localeCompare(String(right.row.end || right.row.start || ''));
  });
/** After applying the calendar: the proposals whose date still has a conflict, or that were not applied. */
export const retainPendingHolidayProposals = (proposals: Holidays, appliedExceptions: Exceptions, conflictDates: Maybe<Iterable<string>>): Holiday[] => {
  const dates = conflictDates instanceof Set ? conflictDates : new Set(conflictDates || []);
  return (proposals || []).filter((row) => {
    const inApplied = (appliedExceptions || []).some((item) => item.start === row.date && item.end === row.date && !(item.ids || []).length);
    return !inApplied || dates.has(row.date);
  });
};
// A proposed holiday that another exception already covers is settled by that exception.
// Its own closure, a single closed day for all IDs, is what keeps it pending.
export const dropCoveredHolidayProposals = (proposals: Holidays, exceptions: Exceptions): Holiday[] => (proposals || []).filter((row) => !(exceptions || []).some((item) => (
  item.start <= row.date && row.date <= (item.end || item.start)
  && !(item.status !== 'open' && item.start === row.date && (item.end || item.start) === row.date && !(item.ids || []).length))));

// The weekdays with recorded sales on at least half of their dates: the week the data shows.
export const suggestedOpeningWeekdays = (records: Maybe<ReadonlyArray<{ ds: string; original?: number | null }>>): number[] | null => {
  const sold = new Map<string, boolean>();
  for (const row of records || []) {
    const date = String(row.ds || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) sold.set(date, sold.get(date) || Number(row.original) > 0);
  }
  const dates: number[] = Array(7).fill(0), withSales: number[] = Array(7).fill(0);
  for (const [date, hasSale] of sold) { const day = calendarIsoWeekday(date); dates[day]++; if (hasSale) withSales[day]++; }
  const open = dates.map((count, day) => (count > 0 && withSales[day] / count >= 0.5 ? day : -1)).filter((day) => day >= 0);
  return open.length ? open : null;
};

// --- Sales recorded on closed days ---

/** 'open' keeps the recorded sales; 'closed' confirms the closure and sets the prepared sales to 0. */
export type ConflictResolution = 'open' | 'closed';

export const calendarConflictExceptions = (exceptions: Exceptions, group: ConflictGroup, resolution: ConflictResolution, weekdays: Weekdays): CalendarException[] => {
  if (resolution !== 'open') return [...(exceptions || [])];
  const usualOpen = calendarWeekdayOpen(weekdays, group.date);
  let changed = false;
  const next: CalendarException[] = [];
  for (const row of exceptions || []) {
    if (row.status === 'closed' && calendarExceptionCovers(row, group.date, group.ids)) {
      changed = true;
      if (row.start < group.date) next.push({ ...row, end: calendarConflictShiftDate(group.date, -1) });
      if (row.end > group.date) next.push({ ...row, start: calendarConflictShiftDate(group.date, 1) });
      const rowIds = row.ids || [];
      if (!rowIds.length) next.push({ ...row, start: group.date, end: group.date, status: 'open', ids: [] });
      else next.push({ ...row, start: group.date, end: group.date, status: 'open', ids: rowIds });
    } else next.push(row);
  }
  if (!changed && !usualOpen) next.push({ start: group.date, end: group.date, status: 'open', ids: [...group.ids], label: 'Recorded sales kept' });
  return next;
};
/** The confirmed closures that still stand. */
export const pruneCalendarSalesResolutions = (resolutions: Maybe<CalendarSalesResolutions>, exceptions: Exceptions, weekdays?: Weekdays): CalendarSalesResolutions => {
  const next: CalendarSalesResolutions = {};
  for (const [id, dates] of Object.entries(resolutions || {})) {
    const kept: Record<string, ConflictResolution> = {};
    for (const [date, resolution] of Object.entries(dates || {})) {
      if (resolution !== 'closed') continue;
      if ((exceptions || []).some((row) => row.status === 'open' && calendarExceptionCovers(row, date, [id]))) continue;
      // The closure was removed: closing the date again asks about its sales again.
      if (weekdays && calendarWeekdayOpen(weekdays, date) && !(exceptions || []).some((row) => row.status !== 'open' && calendarExceptionCovers(row, date, [id]))) continue;
      kept[date] = resolution;
    }
    if (Object.keys(kept).length) next[id] = kept;
  }
  return next;
};
export const pruneCalendarConflictsSeen = (seen: Maybe<CalendarConflictsSeen>, exceptions: Exceptions, resolutions: Maybe<CalendarSalesResolutions>): CalendarConflictsSeen => {
  // The dates that still carry a decision: confirmed closures, and conflicts an exception covers.
  const next: CalendarConflictsSeen = {};
  for (const id of new Set([...Object.keys(seen || {}), ...Object.keys(resolutions || {})])) {
    const kept = new Set([
      ...Object.keys(resolutions?.[id] || {}),
      ...((seen || {})[id] || []).filter((date) => (exceptions || []).some((row) => calendarExceptionCovers(row, date, [id]))),
    ]);
    if (kept.size) next[id] = [...kept].sort();
  }
  return next;
};

/** The part of the preparation a decision changes. */
export interface CalendarResolutionPatch {
  operating_calendar: OperatingCalendar;
  calendar_sales_resolutions: CalendarSalesResolutions;
}
export const calendarConflictResolutionPatch = (
  calendar: Maybe<Partial<OperatingCalendar>>,
  current: Maybe<CalendarSalesResolutions>,
  group: ConflictGroup,
  resolution: ConflictResolution,
): CalendarResolutionPatch => {
  const exceptions = calendarConflictExceptions(calendar?.exceptions, group, resolution, calendar?.weekdays);
  const next = { ...(current || {}) };
  if (resolution === 'open') {
    for (const id of group.ids) {
      if (!next[id]) continue;
      const dates = { ...next[id] };
      delete dates[group.date];
      if (Object.keys(dates).length) next[id] = dates;
      else delete next[id];
    }
  } else {
    for (const id of group.ids) next[id] = { ...(next[id] || {}), [group.date]: resolution };
  }
  return {
    operating_calendar: { ...calendar, exceptions } as OperatingCalendar,
    calendar_sales_resolutions: pruneCalendarSalesResolutions(next, exceptions, calendar?.weekdays),
  };
};
export const calendarConflictBulkResolutionPatch = (
  calendar: Partial<OperatingCalendar>,
  current: Maybe<CalendarSalesResolutions>,
  groups: Maybe<readonly ConflictGroup[]>,
  resolution: ConflictResolution,
): CalendarResolutionPatch => {
  let patch: CalendarResolutionPatch = { operating_calendar: calendar as OperatingCalendar, calendar_sales_resolutions: current || {} };
  for (const group of groups || []) patch = calendarConflictResolutionPatch(patch.operating_calendar, patch.calendar_sales_resolutions, group, resolution);
  return patch;
};

/** The settings from before the calendar was switched on. */
export interface CalendarRestore {
  /** An empty date may be '' here; the patch gives null for it. */
  operating_calendar?: Partial<OperatingCalendar> | null;
  calendar_sales_resolutions?: CalendarSalesResolutions | null;
  calendar_conflicts_seen?: CalendarConflictsSeen | null;
  frequency?: Frequency | null;
}
export interface CalendarDisablePatch extends CalendarResolutionPatch {
  calendar_conflicts_seen: CalendarConflictsSeen;
  frequency: Frequency | null;
}
/** Switching the calendar off: back to the settings before it, or the same calendar without its decisions. */
export const calendarDisablePatch = (
  applied: Maybe<Partial<OperatingCalendar>>,
  _salesResolutions: Maybe<CalendarSalesResolutions>,
  frequency: Maybe<Frequency>,
  restore: Maybe<CalendarRestore>,
): CalendarDisablePatch => {
  const source: Partial<OperatingCalendar> = restore?.operating_calendar || applied || { enabled: false, start: null, end: null, weekdays: [0, 1, 2, 3, 4], ids: [], exceptions: [] };
  return {
    operating_calendar: { ...source, enabled: false, start: source.start || null, end: source.end || null, ids: [...(source.ids || [])], weekdays: [...(source.weekdays || [0, 1, 2, 3, 4])], exceptions: [...(source.exceptions || [])] },
    calendar_sales_resolutions: restore ? { ...(restore.calendar_sales_resolutions || {}) } : {},
    calendar_conflicts_seen: restore ? { ...(restore.calendar_conflicts_seen || {}) } : {},
    frequency: restore ? restore.frequency ?? null : frequency ?? null,
  };
};
/** The reasons given for a date, for example the name of a holiday. */
export const calendarConflictDateLabel = (exceptions: Exceptions, date: string): string => {
  const labels: string[] = [];
  for (const row of exceptions || []) {
    if (!row?.start || date < row.start || date > (row.end || row.start)) continue;
    const label = String(row.label || '').trim();
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels.join(' · ');
};

// --- Exceptions that contradict each other or the calendar ---

/** An exception, also one being typed. */
export type ExceptionDraft = Pick<CalendarException, 'start'> & { end?: string; status?: string; ids?: string[]; label?: string };
export interface ExceptionConflict {
  /** Positions in the list of exceptions. */
  indices: number[];
  start: string;
  end: string;
  ids: string[];
  /** In English: t.dialog gives the reader's language. */
  message?: string;
}

/** Exceptions that share a date. */
export const findCalendarExceptionConflicts = (exceptions: readonly CalendarException[]): ExceptionConflict[] => {
  const conflicts: ExceptionConflict[] = [];
  for (let i = 0; i < exceptions.length; i++) {
    const left = exceptions[i];
    for (let j = i + 1; j < exceptions.length; j++) {
      const right = exceptions[j];
      if (left.start <= right.end && right.start <= left.end) {
        const ids = (left.ids || []).filter((id) => (right.ids || []).includes(id));
        conflicts.push({ indices: [i, j], start: left.start > right.start ? left.start : right.start, end: left.end < right.end ? left.end : right.end, ids });
      }
    }
  }
  return conflicts;
};
export const overlappingExceptionMessage = (row: Maybe<ExceptionDraft>, exceptions: Maybe<readonly ExceptionDraft[]>): string => {
  if (!row?.start) return '';
  const end = row.end || row.start;
  return (exceptions || []).some((other) => other.start <= end && (other.end || other.start) >= row.start)
    ? 'This date is already in the exception list. Remove the existing exception or choose a different date.'
    : '';
};
export const oppositeExceptionCoversDate = (row: ExceptionDraft, opposite: ExceptionDraft, date: string): boolean => {
  if (String(opposite.status || '').toLowerCase() === String(row.status || '').toLowerCase() || opposite.start > date || (opposite.end as string) < date) return false;
  if (!opposite.ids?.length) return true;
  if (!row.ids?.length) return false;
  return row.ids.some((id) => opposite.ids!.includes(id));
};
/** The first date on which an exception says what the week says already. */
export const firstWeeklyRedundantDate = (row: Maybe<ExceptionDraft>, weekdays: Weekdays, others: Maybe<readonly ExceptionDraft[]>): string | null => {
  if (!row?.start) return null;
  const status = String(row.status || 'closed').toLowerCase();
  const end = row.end || row.start;
  let date = row.start;
  for (let n = 0; n < 3660 && date <= end; n++) {
    const usualOpen = calendarWeekdayOpen(weekdays, date);
    const matchesWeekly = status === 'closed' ? !usualOpen : usualOpen;
    if (matchesWeekly && !(others || []).some((other) => oppositeExceptionCoversDate({ ...row, status }, other, date))) return date;
    const next = calendarConflictShiftDate(date, 1);
    if (!next || next <= date) break;
    date = next;
  }
  return null;
};
export const weeklyRedundantExceptionMessage = (row: Maybe<ExceptionDraft>, weekdays: Weekdays, others: Maybe<readonly ExceptionDraft[]>): string => {
  if (!firstWeeklyRedundantDate(row, weekdays, others)) return '';
  return String(row!.status || 'closed').toLowerCase() === 'closed'
    ? 'Closed exceptions are only for days that are usually open. This date is already closed by the weekly schedule.'
    : 'Open exceptions are only for days that are usually closed. This date is already open by the weekly schedule.';
};
export const weeklyExceptionConflicts = (exceptions: Maybe<readonly ExceptionDraft[]>, weekdays: Weekdays): ExceptionConflict[] => (exceptions || []).flatMap((row, i) => {
  if (String(row.status || 'closed').toLowerCase() === 'open') return [];
  const message = weeklyRedundantExceptionMessage(row, weekdays, (exceptions || []).filter((_, j) => j !== i));
  return message ? [{ indices: [i], start: row.start, end: row.end || row.start, ids: row.ids || [], message }] : [];
});
export const coverageExceptionConflicts = (exceptions: Maybe<readonly ExceptionDraft[]>, start: Maybe<string>, end: Maybe<string>): ExceptionConflict[] => (
  !start || !end ? [] : (exceptions || []).flatMap((row, i) => (
    row.start < start || (row.end || row.start) > end
      ? [{ indices: [i], start: row.start, end: row.end || row.start, ids: row.ids || [], message: 'Exceptions outside the calendar coverage. Change the coverage dates or remove the highlighted exceptions.' }]
      : [])));
