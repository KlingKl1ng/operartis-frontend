// The stock of one item, week by week: an empty shelf in the past, today, and the weeks to come. The four levels of
// analytics are shown on it. No drawing here, so it can be tested alone.

const DEMAND = [38, 42, 40, 45, 39, 41, 43, 40, 42, 38, 41, 44, 40]; // the weeks up to today
export const EXPECTED = 41; // pieces per week from now on
const START = 245;
export const ORDER = 330;
export const TODAY = DEMAND.length;
export const WEEKS = 22;
/** The delivery was due in this week and came two weeks later. */
export const DUE = 6;
export const CAME = 8;
/** An order placed today is here after two weeks. */
export const ARRIVES = TODAY + 2;

export interface Point { week: number; pieces: number }

/** What is left, down to an empty shelf; `soldOut` is the moment it became empty. */
function sell(from: Point, demand: number): { line: Point[]; soldOut?: number } {
  const end = from.week + 1;
  if (from.pieces === 0) return { line: [{ week: end, pieces: 0 }] };
  if (demand <= from.pieces) return { line: [{ week: end, pieces: from.pieces - demand }] };
  const soldOut = from.week + from.pieces / demand;
  return { line: [{ week: soldOut, pieces: 0 }, { week: end, pieces: 0 }], soldOut };
}

/** The stock from `start` for some weeks, with deliveries at the beginning of a week. */
function follow(start: Point, demands: number[], deliveries: Record<number, number>): Point[] {
  const line = [start];
  for (const demand of demands) {
    const here = line[line.length - 1];
    const delivery = deliveries[here.week];
    if (delivery) line.push({ week: here.week, pieces: here.pieces + delivery });
    line.push(...sell(line[line.length - 1], demand).line);
  }
  return line;
}

const ahead = (demand: number) => new Array<number>(WEEKS - TODAY).fill(demand);
export const past = follow({ week: 0, pieces: START }, DEMAND, { [CAME]: ORDER });
const today = past[past.length - 1];
/** Without an order: as expected, if more is sold, if less is sold. */
export const forecast = follow(today, ahead(EXPECTED), {});
export const forecastHigh = follow(today, ahead(EXPECTED * 1.25), {});
export const forecastLow = follow(today, ahead(EXPECTED * 0.78), {});
export const planned = follow(today, ahead(EXPECTED), { [ARRIVES]: ORDER });

/** The first stretch of a line with an empty shelf. */
export function emptyStretch(line: Point[]): [from: number, to: number] | undefined {
  const first = line.findIndex(({ pieces }) => pieces === 0);
  if (first < 0) return undefined;
  let last = first;
  while (last + 1 < line.length && line[last + 1].pieces === 0) last++;
  return [line[first].week, line[last].week];
}
