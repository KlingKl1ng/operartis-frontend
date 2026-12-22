import type { Random } from '../../site/random';
import { PIECES, type Problem } from './problem';

/** Six theatres, five days, 84 operations: moves and swaps them until nobody has to work overtime. */
export function createTheatres(random: Random): Problem {
  const ROOMS = 6;
  const DAYS = 5;
  const SESSIONS = ROOMS * DAYS;
  const OPEN_HOURS = 8;

  const drawn = Array.from({ length: PIECES }, () => 1 + random.below(7) * 0.5);
  const fit = (OPEN_HOURS * SESSIONS * 0.93) / drawn.reduce((sum, hours) => sum + hours, 0); // 93 % of the opening hours are needed
  const hours = drawn.map((value) => value * fit);

  let session: number[] = [];
  let used: number[] = [];
  let overtime = 0;
  const over = (value: number) => Math.max(0, value - OPEN_HOURS);

  return {
    key: 'theatres',
    rate: 60,
    reset() {
      session = hours.map(() => random.below(SESSIONS));
      used = Array(SESSIONS).fill(0);
      hours.forEach((value, index) => { used[session[index]] += value; });
      overtime = used.reduce((sum, value) => sum + over(value), 0);
    },
    improve() {
      if (overtime < 1e-6) return;
      const i = random.below(PIECES);
      const from = session[i];
      const swapWith = random.next() < 0.5 ? undefined : random.below(PIECES);
      const to = swapWith === undefined ? random.below(SESSIONS) : session[swapWith];
      if (from === to) return;
      const change = hours[i] - (swapWith === undefined ? 0 : hours[swapWith]);
      const gain = over(used[from]) + over(used[to]) - over(used[from] - change) - over(used[to] + change);
      const evener = used[from] ** 2 + used[to] ** 2 - (used[from] - change) ** 2 - (used[to] + change) ** 2;
      if (gain > 1e-9 || (gain > -1e-9 && evener > 0)) {
        used[from] -= change;
        used[to] += change;
        session[i] = to;
        if (swapWith !== undefined) session[swapWith] = from;
        overtime -= gain;
      }
    },
    reading: () => Math.round(overtime),
    place(put) {
      const w = 1 / DAYS;
      const h = 0.9 / ROOMS;
      const perHour = (w * 0.92) / OPEN_HOURS;
      const filled: number[] = Array(SESSIONS).fill(0);
      hours.forEach((value, index) => {
        const at = session[index];
        const start = filled[at];
        filled[at] += value;
        put(index, {
          x: (at % DAYS) * w + start * perHour,
          y: 0.05 + Math.floor(at / DAYS) * h + h * 0.2,
          w: value * perHour - 0.0035,
          h: h * 0.6,
          red: start + value > OPEN_HOURS + 0.02 ? 1 : 0,
          light: 0.62 + (index % 4) * 0.125,
          shape: 'box',
        });
      });
    },
    backdrop(draw) {
      const w = 1 / DAYS;
      const h = 0.9 / ROOMS;
      for (let room = 0; room < ROOMS; room++) {
        for (let day = 0; day < DAYS; day++) draw.frame(day * w, 0.05 + room * h + h * 0.12, w * 0.92, h * 0.76, 0.28);
      }
    },
  };
}
