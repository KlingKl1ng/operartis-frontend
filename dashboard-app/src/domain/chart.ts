// The chart of runs per day.
import type { Day } from '../api/types';

const STEPS = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10];
/** The top of the scale: the next round number, whose half is a whole number of runs too. */
export function topOf(most: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, most)));
  return STEPS.map((step) => Math.round(step * power)).find((top) => top >= most && top % 2 === 0)!;
}
/** What of a day is neither completed nor failed: still running, waiting, or canceled. */
export const restOf = (day: Day) => Math.max(0, day.total - day.completed - day.failed);
