import type { Random } from '../../site/random';
import { PIECES, type Problem } from './problem';

/**
 * Twelve people, 14 days, two of each shift a day. Rules: one shift a day, no early or late shift right after a night,
 * at most five days in a row, and the same number of shifts for everybody.
 */
export function createRoster(random: Random, shiftLetters: () => string): Problem {
  const PEOPLE = 12;
  const DAYS = 14;
  const NIGHT = 2;
  const PER_DAY = 6;
  const shifts = Array.from({ length: PIECES }, (_, index) => ({ day: Math.floor(index / PER_DAY), type: Math.floor((index % PER_DAY) / 2) }));

  let person: number[] = [];
  let broken = new Set<number>();
  let cost = 0;

  const check = () => {
    const roster = Array.from({ length: PEOPLE }, () => Array.from({ length: DAYS }, (): number[] => []));
    shifts.forEach(({ day }, index) => roster[person[index]][day].push(index));
    const breaks = new Set<number>();
    let penalty = 0;
    const report = (index: number) => { breaks.add(index); penalty += 3; };
    for (const days of roster) {
      let total = 0;
      let inARow = 0;
      days.forEach((today, day) => {
        total += today.length;
        today.slice(1).forEach(report);
        const afterNight = day > 0 && days[day - 1].some((index) => shifts[index].type === NIGHT);
        if (today.length && afterNight && shifts[today[0]].type < NIGHT) report(today[0]);
        inARow = today.length ? inARow + 1 : 0;
        if (inARow > 5) report(today[0]);
      });
      penalty += Math.abs(total - PIECES / PEOPLE) * 1.2;
    }
    return { breaks, penalty };
  };

  return {
    key: 'roster',
    rate: 40,
    reset() {
      person = shifts.map(() => random.below(PEOPLE));
      ({ breaks: broken, penalty: cost } = check());
    },
    improve() {
      if (!cost) return;
      const before = person.slice();
      const i = random.below(PIECES);
      if (random.next() < 0.5) person[i] = random.below(PEOPLE);
      else {
        const j = Math.floor(i / PER_DAY) * PER_DAY + random.below(PER_DAY);
        [person[i], person[j]] = [person[j], person[i]];
      }
      const { breaks, penalty } = check();
      const accept = penalty < cost || (penalty === cost && (broken.size > 0 || random.next() < 0.01));
      if (accept) { cost = penalty; broken = breaks; } else person = before;
    },
    reading: () => broken.size,
    place(put) {
      const w = 1 / DAYS;
      const h = 0.9 / PEOPLE;
      const taken = new Map<string, number>();
      shifts.forEach(({ day, type }, index) => {
        const cell = `${person[index]}/${day}`;
        const behind = taken.get(cell) ?? 0; // a second shift on the same day lies slightly behind the first
        taken.set(cell, behind + 1);
        put(index, {
          x: day * w + w * 0.07 + behind * 0.008,
          y: 0.05 + person[index] * h + h * 0.1 - behind * 0.01,
          w: w * 0.86,
          h: h * 0.8,
          red: broken.has(index) ? 1 : 0,
          light: [1, 0.66, 0.36][type],
          shape: 'cell',
          letter: shiftLetters()[type],
        });
      });
    },
    backdrop(draw) {
      for (let row = 0; row <= PEOPLE; row++) draw.line(0, 0.05 + (row * 0.9) / PEOPLE, 1, 0.05 + (row * 0.9) / PEOPLE, 0.16);
      for (let day = 0; day <= DAYS; day++) draw.line(day / DAYS, 0.05, day / DAYS, 0.95, day % 7 ? 0.1 : 0.4);
    },
  };
}
