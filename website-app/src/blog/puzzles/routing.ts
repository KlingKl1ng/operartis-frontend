// Ten customers, one van: press them in the order in which it should drive.
import type { Lang } from '../../site/language';
import { line, number, type Puzzle } from './puzzle';

const SHAPE = 4 / 3;
const KM = 0.32; // kilometres per percent of the field's height
const DEPOT = { x: 50, y: 50 };
export const CUSTOMERS = [
  { x: 11, y: 17 }, { x: 33, y: 10 }, { x: 58, y: 21 }, { x: 85, y: 12 }, { x: 91, y: 44 },
  { x: 70, y: 57 }, { x: 87, y: 86 }, { x: 53, y: 82 }, { x: 27, y: 65 }, { x: 10, y: 87 },
];
const COUNT = CUSTOMERS.length;
export const ORDERS = CUSTOMERS.reduce((ways, _customer, index) => ways * (index + 1), 1);

const between = (a: typeof DEPOT, b: typeof DEPOT) => Math.hypot((a.x - b.x) * SHAPE, a.y - b.y) * KM;
const at = (stop: number) => CUSTOMERS[stop] ?? DEPOT;
/** From the depot through these customers and back. */
export const lengthOf = (route: number[]) => [...route, -1].reduce((sum, stop, index) => sum + between(at(route[index - 1]), at(stop)), 0);

/** The shortest of all orders: for every set of customers and last customer, the shortest way there (Held and Karp). */
export function shortest(): number[] {
  const ways: { length: number; route: number[] }[][] = [];
  for (let set = 1; set < 1 << COUNT; set++) {
    ways[set] = [];
    for (let last = 0; last < COUNT; last++) {
      if (!(set & (1 << last))) continue;
      const before = set ^ (1 << last);
      if (!before) { ways[set][last] = { length: between(DEPOT, at(last)), route: [last] }; continue; }
      ways[before].forEach(({ length, route }, previous) => {
        const total = length + between(at(previous), at(last));
        if (!(ways[set][last]?.length <= total)) ways[set][last] = { length: total, route: [...route, last] };
      });
    }
  }
  const all = ways[(1 << COUNT) - 1].map(({ route }) => route);
  return all.reduce((best, route) => (lengthOf(route) < lengthOf(best) ? route : best));
}

const text: Record<Lang, { customer: string; none: string; open: (left: number) => string; done: (yours: string, best: string, all: string) => string; found: (best: string, all: string) => string }> = {
  en: {
    customer: 'Customer', none: 'not visited yet',
    open: (left) => `${left} of ${COUNT} customers to go.`,
    done: (yours, best, all) => `Your route: ${yours} km. The shortest of all ${all} orders: ${best} km.`,
    found: (best, all) => `${best} km. This is the shortest of all ${all} orders.`,
  },
  vi: {
    customer: 'Khách', none: 'chưa ghé',
    open: (left) => `Còn ${left} trên ${COUNT} khách.`,
    done: (yours, best, all) => `Tuyến của bạn: ${yours} km. Tuyến ngắn nhất trong ${all} thứ tự: ${best} km.`,
    found: (best, all) => `${best} km. Đây là tuyến ngắn nhất trong ${all} thứ tự.`,
  },
  de: {
    customer: 'Kunde', none: 'noch nicht besucht',
    open: (left) => `Noch ${left} von ${COUNT} Kunden.`,
    done: (yours, best, all) => `Ihre Tour: ${yours} km. Die kürzeste aller ${all} Reihenfolgen: ${best} km.`,
    found: (best, all) => `${best} km. Das ist die kürzeste aller ${all} Reihenfolgen.`,
  },
};

export function createRouting(): Puzzle {
  let route: number[] = [];
  let solved = false;
  let best: number[] | undefined;
  return {
    shape: SHAPE,
    task: {
      en: 'One van leaves the depot, visits ten customers and comes back. Press the customers in the order you would drive.',
      vi: 'Một xe rời kho, ghé mười khách rồi quay về. Hãy bấm vào khách theo thứ tự bạn sẽ chạy.',
      de: 'Ein Fahrzeug startet am Depot, besucht zehn Kunden und kommt zurück. Tippen Sie die Kunden in der Reihenfolge an, in der Sie fahren würden.',
    },
    start() { route = []; solved = false; },
    press(id) {
      const stop = Number(id);
      const place = route.indexOf(stop);
      if (solved) this.start();
      if (place >= 0 && route.length) route = route.slice(0, place); else route.push(stop);
    },
    solve() { best ??= shortest(); route = best.slice(); solved = true; },
    view(lang) {
      const words = text[lang];
      const complete = route.length === COUNT;
      best ??= complete ? shortest() : undefined;
      const path = [DEPOT, ...route.map(at), ...(complete ? [DEPOT] : [])];
      const [yours, least] = [lengthOf(route), best ? lengthOf(best) : 0];
      const all = number(ORDERS, lang);
      return {
        lines: path.slice(1).map((to, index) => line(path[index].x, path[index].y, to.x, to.y, solved ? 'way new' : 'way')).join(''),
        pieces: [
          { id: 'depot', x: DEPOT.x, y: DEPOT.y, kind: 'depot' },
          ...CUSTOMERS.map(({ x, y }, stop) => {
            const place = route.indexOf(stop);
            return { id: String(stop), x, y, tone: solved ? 'new' as const : place < 0 ? 'idle' as const : undefined, text: place < 0 ? '' : String(place + 1), label: `${words.customer} ${stop + 1}: ${place < 0 ? words.none : place + 1}` };
          }),
        ],
        result: !complete ? words.open(COUNT - route.length)
          : yours - least < 0.05 ? words.found(number(least, lang, 1), all) : words.done(number(yours, lang, 1), number(least, lang, 1), all),
      };
    },
  };
}
