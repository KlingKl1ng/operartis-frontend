// Where each planning decision lies between years ahead and today. No drawing here, so it can be tested alone.
import type { Module } from '../site/modules';

/** Planned tools that have a place on the timeline; the full roadmap is in platform.html. */
export type Planned = 'network' | 'production' | 'machines';
export type StepKey = Module | Planned;

const HOUR = 1;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 730 * HOUR;
const YEAR = 12 * MONTH;

/** The timeline runs from five years ahead to four hours ahead. Equal steps multiply the distance, so days get as much room as years. */
const FAR = 5 * YEAR;
const NEAR = 4 * HOUR;
/** 0 is the left edge (far ahead), 1 the right edge (today). */
export const placeOf = (hoursAhead: number) => Math.log(FAR / hoursAhead) / Math.log(FAR / NEAR);

export interface Step {
  key: StepKey;
  /** Line of the timeline: 0 and 1 demand and stock, 2 movement, 3 and 4 schedules. */
  row: number;
  /** A typical span for the decision, and the distance shown for it, in hours ahead. */
  from: number;
  to: number;
  at: number;
  planned?: true;
}

/** From the farthest decision to the nearest. */
export const STEPS: Step[] = [
  { key: 'network', row: 2, from: FAR, to: YEAR, at: 3 * YEAR, planned: true },
  { key: 'production', row: 1, from: YEAR, to: 10 * WEEK, at: 9 * MONTH, planned: true },
  { key: 'forecasting', row: 0, from: YEAR, to: 6 * WEEK, at: 6 * MONTH },
  { key: 'abcxyz', row: 1, from: 10 * WEEK, to: 4 * WEEK, at: 2 * MONTH },
  { key: 'workforce', row: 3, from: 6 * WEEK, to: WEEK, at: 4 * WEEK },
  { key: 'inventory', row: 0, from: 6 * WEEK, to: 4 * DAY, at: 3 * WEEK },
  { key: 'surgery', row: 4, from: 2 * WEEK + DAY, to: 2 * DAY, at: 2 * WEEK },
  { key: 'machines', row: 3, from: WEEK, to: DAY, at: 5 * DAY, planned: true },
  { key: 'container', row: 2, from: 8 * DAY, to: 1.5 * DAY, at: 3 * DAY },
  { key: 'routing', row: 2, from: 1.5 * DAY, to: 6 * HOUR, at: DAY },
];
export const ROW_COUNT = 5;
/** The classic planning levels and where they begin. */
export const LEVELS = [{ key: 'strategic', from: FAR }, { key: 'tactical', from: YEAR }, { key: 'operational', from: 6 * WEEK }] as const;
/** Marks on the time axis. */
export const TICKS = [{ key: 'years', at: 3 * YEAR }, { key: 'months', at: 4 * MONTH }, { key: 'weeks', at: 3 * WEEK }, { key: 'days', at: 3 * DAY }] as const;

export const stepOf = (key: StepKey) => STEPS.findIndex((step) => step.key === key);
/** The step nearest to a point on the timeline. */
export function nearestStep(place: number) {
  const gaps = STEPS.map((step) => Math.abs(placeOf(step.at) - place));
  return gaps.indexOf(Math.min(...gaps));
}
