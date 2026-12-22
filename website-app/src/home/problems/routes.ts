import type { Random } from '../../site/random';
import { PIECES, pieceNumbers, type Point, type Problem } from './problem';

/** Seven vans and 84 stops: turns, moves, swaps and exchanged route ends, kept whenever the distance gets shorter. */
export function createRoutes(random: Random): Problem {
  const VANS = 7;
  const CAPACITY = 14;
  const DEPOT: Point = { x: 0.5, y: 0.5 };

  const stops: Point[] = [];
  for (let attempt = 0; stops.length < PIECES && attempt < 9000; attempt++) {
    const x = 0.02 + random.next() * 0.96;
    const y = 0.03 + random.next() * 0.94;
    const apart = stops.every((stop) => (stop.x - x) ** 2 + (stop.y - y) ** 2 > 0.0052);
    if (apart && (x - DEPOT.x) ** 2 + (y - DEPOT.y) ** 2 > 0.006) stops.push({ x, y });
  }
  while (stops.length < PIECES) stops.push({ x: random.next(), y: random.next() });

  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const length = (route: number[]) => {
    let sum = 0;
    let place = DEPOT;
    for (const stop of route) { sum += distance(place, stops[stop]); place = stops[stop]; }
    return sum + distance(place, DEPOT);
  };

  let routes: number[][] = [];
  let first = 1;
  let now = 1;

  const turnWithin = (van: number) => {
    const route = routes[van];
    if (route.length < 3) return;
    const [from, to] = [random.below(route.length), random.below(route.length)].sort((a, b) => a - b);
    if (from === to) return;
    const turned = [...route.slice(0, from), ...route.slice(from, to + 1).reverse(), ...route.slice(to + 1)];
    const gain = length(route) - length(turned);
    if (gain > 1e-9) { routes[van] = turned; now -= gain; }
  };

  const changeBetween = (vanA: number, vanB: number, kind: number) => {
    const a = routes[vanA];
    const b = routes[vanB];
    if (!a.length) return;
    const i = random.below(a.length);
    const j = random.below(b.length + 1);
    let newA = a.slice();
    let newB = b.slice();
    if (kind < 0.5) { // one stop moves
      if (b.length >= CAPACITY) return;
      newB.splice(j, 0, ...newA.splice(i, 1));
    } else if (kind < 0.75) { // two stops change places
      if (j >= b.length) return;
      [newA[i], newB[j]] = [newB[j], newA[i]];
    } else { // the ends of both routes change places
      newA = [...a.slice(0, i), ...b.slice(j)];
      newB = [...b.slice(0, j), ...a.slice(i)];
      if (newA.length > CAPACITY || newB.length > CAPACITY) return;
    }
    const gain = length(a) + length(b) - length(newA) - length(newB);
    if (gain > 1e-9) { routes[vanA] = newA; routes[vanB] = newB; now -= gain; }
  };

  return {
    key: 'routes',
    rate: 900,
    reset() {
      const order = random.shuffle(pieceNumbers());
      const each = PIECES / VANS;
      routes = Array.from({ length: VANS }, (_, van) => order.slice(van * each, (van + 1) * each));
      first = routes.reduce((sum, route) => sum + length(route), 0);
      now = first;
    },
    improve() {
      const a = random.below(VANS);
      const b = random.below(VANS);
      const kind = random.next();
      if (a === b) turnWithin(a); else changeBetween(a, b, kind);
    },
    reading: () => Math.round((now / first) * 100),
    place(put) { stops.forEach(({ x, y }, index) => put(index, { x, y, w: 0, h: 0, red: 0, light: 1, shape: 'dot' })); },
    backdrop(draw, position) {
      for (const route of routes) {
        [undefined, ...route].forEach((from, index) => {
          const to = route[index] as number | undefined; // past the last stop: back to the depot
          const legLength = distance(from === undefined ? DEPOT : stops[from], to === undefined ? DEPOT : stops[to]);
          const usual = from === undefined || to === undefined ? 0.42 : 0.17;
          const red = Math.min(1, Math.max(0, (legLength - usual) / 0.3));
          draw.leg(from === undefined ? DEPOT : position(from), to === undefined ? DEPOT : position(to), red);
        });
      }
      draw.depot(DEPOT);
    },
  };
}
