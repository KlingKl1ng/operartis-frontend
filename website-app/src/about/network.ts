// A simplified network of cities between Europe and Asia, and the search for the shortest way through it.
// Positions are map units (see land.ts). It shows the method; it is not a route plan.

export const CITIES = {
  de: [244, 108], vn: [1203, 435],
  // Europe
  par: [163, 131], mad: [103, 216], rom: [265, 201], sto: [320, 27], hel: [443, 21], waw: [350, 100],
  kie: [445, 125], ath: [377, 240], ist: [430, 210], mow: [516, 63],
  // North Africa and the Middle East
  alg: [170, 253], tun: [242, 255], tip: [272, 295], cai: [452, 320], bgw: [584, 287], jed: [532, 405],
  ruh: [607, 373], dxb: [693, 368], bak: [639, 216], thr: [654, 263],
  // Russia and Central Asia
  kzn: [746, 52], ast: [854, 108], nsk: [969, 70], irk: [1183, 97], tas: [833, 207], alm: [909, 188],
  kbl: [832, 275], urc: [1016, 182],
  // South Asia
  khi: [810, 371], del: [912, 334], bom: [869, 429], maa: [943, 489], ccu: [1024, 394], lhs: [1051, 323],
  // East and South-East Asia
  ulb: [1209, 141], pek: [1304, 221], xia: [1229, 277], sha: [1355, 308], kmg: [1167, 370], can: [1273, 389],
  rgn: [1102, 452], bkk: [1145, 482],
} satisfies Record<string, [number, number]>;

export type City = keyof typeof CITIES;
export const ALL = Object.keys(CITIES) as City[];
export const START: City = 'de';

const NEIGHBOURS = `
  de par, de sto, de waw, de rom, de ist, par mad, par rom, mad alg, sto hel, sto waw, hel mow, waw mow, waw kie, kie mow,
  kie ist, rom tun, rom ath, ath ist, alg tun, tun tip, tip ath, tip cai, ath cai, cai bgw, cai jed, ist bgw, ist bak,
  ist thr, bgw thr, bgw ruh, jed ruh, ruh dxb, mow bak, bak thr, bak tas, thr dxb, mow kzn, mow ast, kzn ast, kzn nsk,
  ast nsk, ast tas, ast alm, ast urc, nsk urc, nsk irk, tas alm, alm urc, thr tas, thr kbl, kbl tas, thr del, tas del,
  kbl del, kbl khi, dxb khi, dxb bom, khi del, khi bom, bom del, bom ccu, bom maa, maa ccu, maa rgn, del ccu, del lhs,
  lhs urc, lhs ccu, lhs kmg, irk ulb, ulb urc, ulb pek, ulb xia, urc xia, urc kmg, pek xia, pek sha, sha xia, sha can,
  xia kmg, xia can, can kmg, can vn, ccu kmg, ccu rgn, ccu vn, rgn kmg, rgn bkk, kmg vn, bkk vn`;
export const LINKS = NEIGHBOURS.split(',').map((pair) => pair.trim().split(' ') as [City, City]);

/** Straight-line distance over the globe, in kilometres. */
export function kilometres(a: City, b: City): number {
  const rad = Math.PI / 180;
  const [x1, y1] = CITIES[a];
  const [x2, y2] = CITIES[b];
  const lat1 = (62 - y1 / 10) * rad;
  const lat2 = (62 - y2 / 10) * rad;
  const turn = ((x2 - x1) / 10) * rad;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(turn / 2) ** 2));
}

export interface Search {
  /** Length of the shortest way. */
  total: number;
  way: City[];
  /** Every city the search reached, with its distance from the start. */
  reached: Map<City, number>;
  /** The links it ran along: where it set out, after how many kilometres, and which share it covered before the goal was found. */
  tried: { from: City; to: City; start: number; length: number; covered: number }[];
}

/** Dijkstra's algorithm: it always goes on from the nearest city it has reached, and stops at the goal. */
export function findWay(goal: City): Search {
  const distance = new Map<City, number>([[START, 0]]);
  const before = new Map<City, City>();
  const reached = new Map<City, number>();
  while (!reached.has(goal)) {
    const [city, soFar] = [...distance].filter(([each]) => !reached.has(each)).reduce((best, each) => (each[1] < best[1] ? each : best));
    reached.set(city, soFar);
    for (const [a, b] of LINKS) {
      if (a !== city && b !== city) continue;
      const next = a === city ? b : a;
      const length = soFar + kilometres(a, b);
      if (length < (distance.get(next) ?? Infinity)) {
        distance.set(next, length);
        before.set(next, city);
      }
    }
  }
  const total = reached.get(goal)!;
  const way = [goal];
  while (way[0] !== START) way.unshift(before.get(way[0])!);

  const tried = LINKS.flatMap(([a, b]) => {
    const [from, to] = (reached.get(a) ?? Infinity) <= (reached.get(b) ?? Infinity) ? [a, b] : [b, a];
    const start = reached.get(from) ?? Infinity;
    if (start >= total) return [];
    const length = kilometres(a, b);
    return [{ from, to, start, length, covered: Math.min(1, (total - start) / length) }];
  });
  return { total, way, reached, tried };
}
