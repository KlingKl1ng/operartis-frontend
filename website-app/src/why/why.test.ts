import { describe, expect, it } from 'vitest';
import { ARRIVES, CAME, DUE, TODAY, emptyStretch, forecast, forecastHigh, forecastLow, past, planned } from './stock';
import { createPlaces, distancesOf, findTour, lengthOf, lowerBound, sequences, type Distances } from './tour';
import { duration } from './numbers';

/** The best tour, found by trying every sequence. */
function shortest(d: Distances): number {
  let best = Infinity;
  const visit = (tour: number[], open: number[], length: number) => {
    if (length >= best) return;
    if (!open.length) { best = Math.min(best, length + d[tour[tour.length - 1]][0]); return; }
    for (const place of open) visit([...tour, place], open.filter((other) => other !== place), length + d[tour[tour.length - 1]][place]);
  };
  visit([0], d.map((_, i) => i).slice(1), 0);
  return best;
}

describe('routes', () => {
  it('counts the sequences exactly', () => {
    expect(sequences(1)).toBe(1n);
    expect(sequences(10)).toBe(3628800n);
    expect(String(sequences(60))).toHaveLength(82);
  });

  it('finds the best route for small cases, and never claims a bound above it', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const d = distancesOf(createPlaces(8, seed));
      const best = shortest(d);
      const tour = findTour(d);
      expect(lengthOf(tour, d)).toBeCloseTo(best, 6);
      expect(lowerBound(d, lengthOf(tour, d))).toBeLessThanOrEqual(best + 1e-6);
    }
  });

  it('visits every place once and proves it is close to the best, for all sizes on the page', () => {
    for (let orders = 1; orders <= 60; orders += orders < 4 ? 1 : 8) {
      const d = distancesOf(createPlaces(orders, 3));
      const tour = findTour(d);
      expect([...tour].sort((a, b) => a - b)).toEqual([...d.keys()]);
      const bound = lowerBound(d, lengthOf(tour, d));
      expect(lengthOf(tour, d) / bound).toBeLessThan(1.06);
      expect(bound).toBeLessThanOrEqual(lengthOf(tour, d));
    }
  });
});

describe('durations', () => {
  it('grow from under a second to longer than the universe is old', () => {
    const at = (orders: number, lang: 'en' | 'vi' | 'de' = 'en') => duration(Number(sequences(orders)) / 1e9, lang);
    expect(at(10)).toBe('Under a second');
    expect(at(15)).toBe('22 minutes');
    expect(at(20)).toBe('77 years');
    expect(at(25)).toBe('492 million years');
    expect(at(25, 'de')).toBe('492 Millionen Jahre');
    expect(at(25, 'vi')).toContain('492 triệu');
    expect(at(27)).toBe('Longer than the universe has existed');
  });
});

describe('the item on the four levels', () => {
  it('was empty from the week the delivery was due until it came', () => {
    expect(emptyStretch(past)).toEqual([DUE, CAME]);
  });
  it('runs out again in about three weeks, sooner or later with the demand', () => {
    const [soon, expected, late] = [forecastHigh, forecast, forecastLow].map((line) => emptyStretch(line)![0] - TODAY);
    expect(expected).toBeGreaterThan(2.8);
    expect(expected).toBeLessThan(3.4);
    expect(soon).toBeLessThan(expected);
    expect(late).toBeGreaterThan(expected);
  });
  it('is never empty with an order today, even if more is sold', () => {
    expect(emptyStretch(planned)).toBeUndefined();
    expect(emptyStretch(forecastHigh)![0]).toBeGreaterThan(ARRIVES);
  });
});
