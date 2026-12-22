// The board's small planner: tomorrow's deliveries, operations and shifts. No drawing here, so it can be tested alone.
// It promises what the modules do: routes are planned from scratch, operations keep their date wherever they can.

export type Change = 'van' | 'ill' | 'urgent' | 'more';
export type Changes = Partial<Record<Change, boolean>>;

/** Lines of the board: vans 0 to 2, theatres 3 to 5, people 6 to 9. */
export const VAN_2 = 1;
export const BEN = 7;
const DAVID = 9;
const FIRST_THEATRE = 3;

export interface Job {
  id: string;
  row: number;
  /** Start in hours after midnight. */
  start: number;
  hours: number;
  kind: 'load' | 'stop' | 'operation' | 'shift';
  /** A stop's number or an operation's letter. */
  label: string;
}

export interface DayPlan {
  jobs: Job[];
  /** When the last van is back, in hours after midnight. */
  back: number;
  stops: number;
  /** Which theatre (0 to 2) takes the urgent case, if there is one. */
  urgentTheatre?: number;
  /** The operation that lost its date to the urgent case. */
  moved?: Operation;
}

interface Point { x: number; y: number }
export interface Stop extends Point { id: string; number: number }
export interface Operation { id: string; letter: string; theatre: number; hours: number }

/** The day on the board, and where the next day begins. */
export const DAY_ENDS = 20;
const NEXT_DAY = 20.25;

// ---- Deliveries: a 10 x 10 map with the depot in the middle, 11 minutes per unit of distance, 36 minutes per stop ----

const DEPOT: Point = { x: 5, y: 5 };
const HOURS_PER_UNIT = 11 / 60;
export const SERVICE = 0.6;
const LEAVE = 7.7;
const MAP = [[2, 8], [1, 6], [3, 9], [4, 7], [2, 3], [8, 8], [9, 6], [7, 9], [9, 9], [8, 2], [9, 3], [6, 1], [4, 2], [3, 1], [5, 9], [1, 9], [7, 6], [5, 3], [8, 4]];
const ALL_STOPS: Stop[] = MAP.map(([x, y], index) => ({ id: `s${index + 1}`, number: index + 1, x, y }));
const USUAL_STOPS = ALL_STOPS.slice(0, 15);
export const LATE_STOPS = ALL_STOPS.slice(15);

const travel = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) * HOURS_PER_UNIT;

function drive(route: Stop[]) {
  let time = LEAVE;
  let place: Point = DEPOT;
  const visits = route.map((stop) => {
    time += travel(place, stop);
    const start = time;
    time += SERVICE;
    place = stop;
    return { stop, start };
  });
  return { visits, back: route.length ? time + travel(place, DEPOT) : LEAVE };
}

/** Long days cost much more than short ones, so the work spreads over the vans. */
const routeCost = (route: Stop[]) => (drive(route).back - 6.5) ** 3;
const planCost = (routes: Stop[][]) => routes.reduce((sum, route) => sum + routeCost(route), 0);
const insert = (route: Stop[], at: number, stop: Stop) => [...route.slice(0, at), stop, ...route.slice(at)];

/** Every plan one move, one swap or one turned stretch away from `routes`. */
function* neighbours(routes: Stop[][]): Generator<Stop[][]> {
  const change = (changed: Record<number, Stop[]>) => routes.map((route, index) => changed[index] ?? route);
  for (const [a, route] of routes.entries()) {
    for (const [i, stop] of route.entries()) {
      for (let j = i + 1; j < route.length; j++) {
        yield change({ [a]: [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)] });
      }
      const without = route.filter((other) => other !== stop);
      for (const [b, target] of routes.entries()) {
        const to = a === b ? without : target;
        for (let j = 0; j <= to.length; j++) yield change({ [a]: without, [b]: insert(to, j, stop) });
        if (b > a) {
          for (const other of target) {
            yield change({
              [a]: route.map((item) => (item === stop ? other : item)),
              [b]: target.map((item) => (item === other ? stop : item)),
            });
          }
        }
      }
    }
  }
}

/** Cheapest insertion, then the best move, swap or turn again and again until nothing helps. */
export function planRoutes(stops: Stop[], vans: number): Stop[][] {
  let routes: Stop[][] = Array.from({ length: vans }, () => []);
  for (const stop of stops) {
    let best: { extra: number; van: number; route: Stop[] } | undefined;
    for (const [van, route] of routes.entries()) {
      for (let at = 0; at <= route.length; at++) {
        const longer = insert(route, at, stop);
        const extra = routeCost(longer) - routeCost(route);
        if (!best || extra < best.extra) best = { extra, van, route: longer };
      }
    }
    if (best) routes[best.van] = best.route;
  }
  for (;;) {
    const now = planCost(routes);
    let best: { cost: number; routes: Stop[][] } | undefined;
    for (const candidate of neighbours(routes)) {
      const cost = planCost(candidate);
      if (cost < now - 1e-6 && (!best || cost < best.cost)) best = { cost, routes: candidate };
    }
    if (!best) return routes;
    routes = best.routes;
  }
}

// ---- Operations: theatres open from 08:00 to 16:00, 18 minutes between two cases ----

const OPEN = 8;
export const CLOSE = 16;
export const CLEANING = 0.3;
const operation = (letter: string, theatre: number, hours: number): Operation => ({ id: `c${letter}`, letter, theatre, hours });
const OPERATIONS = [
  operation('A', 0, 2.25), operation('B', 0, 1.5), operation('C', 0, 2.4),
  operation('D', 1, 1.5), operation('E', 1, 3), operation('F', 1, 1.75),
  operation('G', 2, 3), operation('H', 2, 1.25), operation('I', 2, 1.25),
];
export const URGENT = { id: 'cU', letter: '', theatre: 0, hours: 2.25 } satisfies Operation;

const endOf = (cases: Operation[]) => cases.reduce((time, item) => time + item.hours + CLEANING, OPEN) - CLEANING;

/** Makes room for the urgent case: as few patients as possible lose their date, then the shortest case, then the earliest end. */
function planTheatres(urgent: boolean) {
  const theatres = [0, 1, 2].map((theatre) => OPERATIONS.filter((item) => item.theatre === theatre));
  if (!urgent) return { theatres };
  let best: { cost: number; theatre: number; moved?: Operation } | undefined;
  for (const [theatre, cases] of theatres.entries()) {
    for (const moved of [undefined, ...cases]) {
      const end = endOf([URGENT, ...cases.filter((item) => item !== moved)]);
      if (end > CLOSE + 1e-6) continue;
      const cost = (moved ? 100 + moved.hours : 0) + end / 100;
      if (!best || cost < best.cost) best = { cost, theatre, moved };
    }
  }
  if (!best) throw new Error('The urgent case fits into no theatre');
  const { theatre, moved } = best;
  theatres[theatre] = moved ? theatres[theatre].map((item) => (item === moved ? URGENT : item)) : [...theatres[theatre], URGENT];
  return { theatres, urgentTheatre: theatre, moved };
}

// ---- The whole day ----

export function planDay(changes: Changes): DayPlan {
  const jobs: Job[] = [];
  const stops = changes.more ? ALL_STOPS : USUAL_STOPS;
  const vans = changes.van ? [0, 2] : [0, 1, 2];
  let back = 0;
  planRoutes(stops, vans.length).forEach((route, index) => {
    const row = vans[index];
    const day = drive(route);
    jobs.push({ id: `l${row}`, row, start: 6.75, hours: 0.95, kind: 'load', label: '' });
    for (const { stop, start } of day.visits) jobs.push({ id: stop.id, row, start, hours: SERVICE, kind: 'stop', label: String(stop.number) });
    back = Math.max(back, day.back);
  });

  const { theatres, urgentTheatre, moved } = planTheatres(Boolean(changes.urgent));
  theatres.forEach((cases, index) => {
    let start = OPEN;
    for (const item of cases) {
      jobs.push({ id: item.id, row: FIRST_THEATRE + index, start, hours: item.hours, kind: 'operation', label: item.letter });
      start += item.hours + CLEANING;
    }
  });
  if (moved) jobs.push({ id: moved.id, row: FIRST_THEATRE + moved.theatre, start: NEXT_DAY, hours: moved.hours, kind: 'operation', label: moved.letter });

  const shift = (id: string, row: number, start: number): Job => ({ id, row, start, hours: 8, kind: 'shift', label: '' });
  jobs.push(shift('early', 6, 6), shift('late', changes.ill ? DAVID : BEN, 12), shift('day', 8, 8));
  return { jobs, back, stops: stops.length, urgentTheatre, moved };
}

/** Hours after midnight as a time of day: 13.6 is 13:36. */
export function clock(hours: number) {
  const minutes = Math.round(hours * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
