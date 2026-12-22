// One van, one depot and some orders: how many sequences there are, a good route, and a length no route can beat.
// No drawing here, so it can be tested alone.
import { createRandom, type Random } from '../site/random';

/** The drawing's size; 10 units are one kilometre. */
export const MAP = { width: 600, height: 440 };
export const UNITS_PER_KM = 10;

export interface Place { x: number; y: number }
export type Distances = number[][];

/** The depot (index 0) and `orders` customers spread over the map. */
export function createPlaces(orders: number, seed: number): Place[] {
  const random = createRandom(seed);
  const places: Place[] = [{ x: MAP.width / 2, y: MAP.height / 2 }];
  let gap = 62;
  while (places.length <= orders) {
    const place = { x: 16 + random.next() * (MAP.width - 32), y: 16 + random.next() * (MAP.height - 32) };
    if (places.every((other) => Math.hypot(other.x - place.x, other.y - place.y) > gap)) places.push(place);
    else gap *= 0.995;
  }
  return places;
}

export const distancesOf = (places: Place[]): Distances => places.map((a) => places.map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
/** The way through all places in this sequence and back to the first. */
export const lengthOf = (tour: number[], d: Distances) => tour.reduce((sum, place, index) => sum + d[place][tour[(index + 1) % tour.length]], 0);

/** Every sequence of n orders: n × (n − 1) × … × 1. */
export function sequences(orders: number): bigint {
  let ways = 1n;
  for (let i = 2n; i <= BigInt(orders); i++) ways *= i;
  return ways;
}

const TINY = 1e-9;

/** Turns parts of the tour round, and moves up to three places elsewhere, until neither makes it shorter. */
function improve(tour: number[], d: Distances): number[] {
  const n = tour.length;
  let better = true;
  while (better) {
    better = false;
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const [a, b, c, e] = [tour[i], tour[i + 1], tour[j], tour[(j + 1) % n]];
        if (d[a][c] + d[b][e] - d[a][b] - d[c][e] > -TINY) continue;
        for (let from = i + 1, to = j; from < to; from++, to--) [tour[from], tour[to]] = [tour[to], tour[from]];
        better = true;
      }
    }
    for (let size = 1; size <= 3; size++) {
      for (let at = 1; at + size <= n; at++) {
        const part = tour.slice(at, at + size);
        const rest = [...tour.slice(0, at), ...tour.slice(at + size)];
        const [first, last] = [part[0], part[size - 1]];
        const before = rest[at - 1];
        const after = rest[at % rest.length];
        const saved = d[before][first] + d[last][after] - d[before][after];
        let best = saved - TINY;
        let place = -1;
        let turned = false;
        for (let k = 0; k < rest.length; k++) {
          const [p, q] = [rest[k], rest[(k + 1) % rest.length]];
          const straight = d[p][first] + d[last][q] - d[p][q];
          const reversed = d[p][last] + d[first][q] - d[p][q];
          if (Math.min(straight, reversed) < best) { best = Math.min(straight, reversed); place = k; turned = reversed < straight; }
        }
        if (place < 0) continue;
        rest.splice(place + 1, 0, ...(turned ? part.reverse() : part));
        for (let k = 0; k < n; k++) tour[k] = rest[k];
        better = true;
      }
    }
  }
  return tour;
}

/** A good tour: always on to the nearest place, improved, then shaken a few times to get out of dead ends. */
export function findTour(d: Distances, shakes = 30, random: Random = createRandom(7)): number[] {
  const n = d.length;
  const open = new Set(d.keys());
  let tour = [0];
  open.delete(0);
  while (open.size) {
    const here = tour[tour.length - 1];
    let next = -1;
    for (const place of open) if (next < 0 || d[here][place] < d[here][next]) next = place;
    tour.push(next);
    open.delete(next);
  }
  if (n < 4) return tour;
  tour = improve(tour, d);
  let length = lengthOf(tour, d);
  for (let shake = 0; shake < shakes && n >= 8; shake++) {
    const [a, b, c] = [1 + random.below(n - 1), 1 + random.below(n - 1), 1 + random.below(n - 1)].sort((x, y) => x - y);
    const other = improve([...tour.slice(0, a), ...tour.slice(b, c), ...tour.slice(a, b), ...tour.slice(c)], d);
    const otherLength = lengthOf(other, d);
    if (otherLength < length - TINY) { tour = other; length = otherLength; }
  }
  return tour;
}

/**
 * A length no tour through these places can be shorter than (Held and Karp, 1970). A tour is a tree through all places
 * but the first, plus two ways to the first. The shortest such tree is quickly found and never longer than the best tour.
 * Places with too many ways get a surcharge, those with too few a discount, until the tree looks almost like a tour.
 */
export function lowerBound(d: Distances, tourLength: number, rounds = 260): number {
  const n = d.length;
  if (n < 4) return tourLength;
  const extra = new Array<number>(n).fill(0);
  let best = 0;
  let stride = 2;
  let stuck = 0;
  for (let round = 0; round < rounds; round++) {
    const cost = (a: number, b: number) => d[a][b] + extra[a] + extra[b];
    const ways = new Array<number>(n).fill(0);
    let sum = 0;
    // The tree through places 1 … n−1.
    const near = new Array<number>(n).fill(Infinity);
    const via = new Array<number>(n).fill(-1);
    const open = new Set(Array.from({ length: n - 1 }, (_, i) => i + 1));
    near[1] = 0;
    while (open.size) {
      let next = -1;
      for (const place of open) if (next < 0 || near[place] < near[next]) next = place;
      open.delete(next);
      if (via[next] > 0) { sum += near[next]; ways[next]++; ways[via[next]]++; }
      for (const place of open) {
        const way = cost(next, place);
        if (way < near[place]) { near[place] = way; via[place] = next; }
      }
    }
    // The two shortest ways to place 0.
    const [one, two] = Array.from({ length: n - 1 }, (_, i) => i + 1).sort((a, b) => cost(0, a) - cost(0, b));
    sum += cost(0, one) + cost(0, two);
    ways[0] = 2;
    ways[one]++;
    ways[two]++;

    const bound = sum - 2 * extra.reduce((total, value) => total + value, 0);
    if (bound > best + TINY) { best = bound; stuck = 0; } else if (++stuck > 8) { stride /= 2; stuck = 0; }
    const off = ways.reduce((total, count) => total + (count - 2) ** 2, 0);
    if (off === 0) break; // the tree is a tour, so it is the best one
    const step = (stride * Math.max(tourLength - bound, tourLength * 1e-6)) / off;
    ways.forEach((count, place) => { extra[place] += step * (count - 2); });
  }
  return Math.min(best, tourLength);
}
