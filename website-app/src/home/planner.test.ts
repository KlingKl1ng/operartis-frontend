import { describe, expect, it } from 'vitest';
import { BEN, CLEANING, CLOSE, DAY_ENDS, VAN_2, clock, planDay, type Change, type Changes } from './planner';

const ALL: Change[] = ['van', 'ill', 'urgent', 'more'];
const combinations: Changes[] = Array.from({ length: 16 }, (_, bits) => Object.fromEntries(ALL.filter((_change, index) => bits & (1 << index)).map((change) => [change, true])));

describe('the plan for tomorrow', () => {
  it.each(combinations.map((changes) => [Object.keys(changes).join(' + ') || 'no change', changes] as const))('is complete and free of overlaps: %s', (_name, changes) => {
    const { jobs, back, stops } = planDay(changes);
    expect(jobs.filter((job) => job.kind === 'stop')).toHaveLength(changes.more ? 19 : 15);
    expect(stops).toBe(changes.more ? 19 : 15);
    expect(jobs.filter((job) => job.kind === 'operation')).toHaveLength(changes.urgent ? 10 : 9);
    expect(jobs.filter((job) => job.kind === 'shift')).toHaveLength(3);
    expect(new Set(jobs.map((job) => job.id)).size).toBe(jobs.length);
    expect(back).toBeLessThan(DAY_ENDS);
    if (changes.van) expect(jobs.some((job) => job.row === VAN_2)).toBe(false);
    if (changes.ill) expect(jobs.some((job) => job.row === BEN)).toBe(false);
    for (let row = 0; row < 10; row++) {
      const line = jobs.filter((job) => job.row === row).sort((a, b) => a.start - b.start);
      line.slice(1).forEach((job, index) => expect(job.start).toBeGreaterThanOrEqual(line[index].start + line[index].hours - 1e-9));
    }
  });

  it('keeps theatres inside their opening hours, with time to clean', () => {
    for (const changes of combinations) {
      const today = planDay(changes).jobs.filter((job) => job.kind === 'operation' && job.start < DAY_ENDS);
      for (const job of today) {
        expect(job.start + job.hours).toBeLessThanOrEqual(CLOSE + 1e-6);
        const next = today.filter((other) => other.row === job.row && other.start > job.start).sort((a, b) => a.start - b.start)[0];
        if (next) expect(next.start - job.start - job.hours).toBeCloseTo(CLEANING);
      }
    }
  });

  it('moves one patient at most for the urgent case', () => {
    const { moved, urgentTheatre, jobs } = planDay({ urgent: true });
    expect(moved?.letter).toBe('H');
    expect(urgentTheatre).toBe(2);
    expect(jobs.filter((job) => job.start >= DAY_ENDS).map((job) => job.label)).toEqual(['H']);
  });
});

it('writes times of day', () => {
  expect(clock(13.6)).toBe('13:36');
  expect(clock(7.999)).toBe('08:00');
});
