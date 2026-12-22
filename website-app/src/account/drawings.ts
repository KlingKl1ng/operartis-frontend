// The drawings beside the sign-in form, one for each tool: marks lie about in red, then settle into a plan, and the
// last step is gold. The build writes them to assets/sign-in-*.svg, where operartis-access-shell.css picks one.
import { createRandom } from '../site/random';
import { distancesOf, findTour } from '../why/tour';

const WIDTH = 600;
const HEIGHT = 440;

/** A bar or, with `round`, a dot, by its centre. */
interface Mark { x: number; y: number; w: number; h: number; round?: boolean; gold?: boolean; from?: { x: number; y: number }; late?: number }

const dot = (x: number, y: number, r: number, more: Partial<Mark> = {}): Mark => ({ x, y, w: 2 * r, h: 2 * r, round: true, ...more });
const box = (left: number, top: number, w: number, h: number, gold = false): Mark => ({ x: left + w / 2, y: top + h / 2, w, h, gold });
const list = <T>(length: number, make: (index: number) => T) => Array.from({ length }, (_, index) => make(index));
const short = (value: number) => String(Math.round(value * 10) / 10);

/** Lines that are there from the start. */
const faint = (d: string, extra = '') => `<path class="f" d="${d}"${extra}/>`;
/** A line that is drawn once the marks are in their places. */
const gold = (d: string) => `<path class="g" pathLength="1" d="${d}"/>`;

function draw(marks: Mark[], lines = ''): string {
  const random = createRandom(marks.length + 5);
  const placed = marks.map(({ x, y, w, h, round, gold: last, from, late }) => {
    const start = from ?? { x: 20 + random.next() * (WIDTH - 40), y: 20 + random.next() * (HEIGHT - 40) };
    const wait = late ?? 0.25 + random.next() * 0.5;
    return `<rect${last ? ' class="g"' : ''} x="${short(x - w / 2)}" y="${short(y - h / 2)}" width="${short(w)}" height="${short(h)}"${round ? ` rx="${short(w / 2)}"` : ''} style="--x:${Math.round(start.x - x)}px;--y:${Math.round(start.y - y)}px;--w:${short(wait)}s"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}"><style>
rect{fill:#fff;animation:go 1.4s var(--w) cubic-bezier(.5,0,.1,1) both}
rect.g{fill:#f7ae1d}
path{fill:none;stroke-linejoin:round}
.f{stroke:#5a6064;stroke-width:2}
path.g{stroke:#f7ae1d;stroke-width:6;stroke-dasharray:1 1;animation:draw 1.2s 2s ease-in-out both}
@keyframes go{from{transform:translate(var(--x),var(--y));fill:#ff4a30}}
@keyframes draw{from{stroke-dashoffset:1}}
@media(prefers-reduced-motion:reduce){rect,path.g{animation:none}}
</style>${lines}${placed.join('')}</svg>
`;
}

/** The dashboard: the sign of Operartis, a ring and the line that rises through it. */
function sign(): string {
  const way = [[18, 358], [203, 174], [289, 259], [512, 36]];
  const distance = (x: number, y: number) => Math.min(...way.slice(1).map(([bx, by], i) => {
    const [ax, ay] = way[i];
    const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(ax + along * (bx - ax) - x, ay + along * (by - ay) - y);
  }));
  const ring = list(48, (i) => (i / 48) * 2 * Math.PI)
    .map((angle) => dot(244 + Math.cos(angle) * 190, 218 + Math.sin(angle) * 190, 8))
    .filter(({ x, y }) => distance(x, y) > 20);
  return draw(ring, gold(`M${way.map((point) => point.join(' ')).join('L')}`) + gold('M444 36H512V104'));
}

function forecast(): string {
  const demand = (t: number) => 300 - t * 5.2 - Math.sin(t * 0.72) * 58;
  const at = (t: number) => 12 + t * 18;
  const random = createRandom(4);
  const history = list(21, (t) => dot(at(t), demand(t) + (random.next() - 0.5) * 34, 8));
  const future = list(12, (i) => 20 + i);
  const line = (shift: (step: number) => number) => future.map((t, i) => `${i ? 'L' : 'M'}${short(at(t))} ${short(demand(t) + shift(i))}`).join(' ');
  return draw(history, faint(line((i) => -9 * i ** 0.8)) + faint(line((i) => 9 * i ** 0.8)) + gold(line(() => 0)));
}

/** ABC-XYZ: many small items in some of the nine classes, few in others; A-X, the steady money, is gold. */
function classes(): string {
  const counts = [[5, 7, 9], [6, 10, 13], [8, 14, 20]];
  const marks = counts.flatMap((row, r) => row.flatMap((count, c) => list(count, (i) => dot(c * 200 + 34 + (i % 5) * 33, r * 147 + 26 + Math.floor(i / 5) * 31, 9, { gold: r + c === 0 }))));
  return draw(marks, faint('M0 147H600M0 294H600M200 0V440M400 0V440'));
}

/** Stock falls every day; below the line an order arrives, which is gold. */
function stock(): string {
  const random = createRandom(11);
  let level = 330;
  const days = list(26, (day) => {
    const ordered = level < 118;
    level = ordered ? 400 - random.next() * 30 : level - 26 - random.next() * 30;
    return box(day * 23.2, HEIGHT - 6 - level, 16, level, ordered);
  });
  return draw(days, faint(`M0 ${HEIGHT - 118}H600`, ' stroke-dasharray="7 7"') + faint(`M0 ${HEIGHT - 3}H600`));
}

function route(): string {
  const random = createRandom(31);
  const places = list(28, (i) => ({ x: 46 + (i % 7) * 85 + (random.next() - 0.5) * 58, y: 60 + Math.floor(i / 7) * 107 + (random.next() - 0.5) * 72 }));
  const tour = findTour(distancesOf(places));
  const way = `M${tour.map((place) => `${short(places[place].x)} ${short(places[place].y)}`).join('L')}Z`;
  const depot = places[17];
  return draw(places.map((place) => (place === depot ? { ...place, w: 30, h: 30 } : dot(place.x, place.y, 9))), gold(way));
}

/** A container from the side, 13 by 8 units, packed without a gap; the last box goes in on top at the door. */
function load(): string {
  const [unit, left, top] = [42, 27, 52];
  const boxes = [[0, 5, 3, 3], [0, 2, 3, 3], [0, 0, 3, 2], [3, 4, 4, 4], [3, 2, 2, 2], [5, 2, 2, 2], [3, 0, 4, 2], [7, 5, 2, 3], [7, 3, 2, 2], [7, 0, 2, 3], [9, 6, 4, 2], [9, 3, 2, 3], [11, 3, 2, 3], [9, 0, 4, 3]];
  const marks = boxes.map(([x, y, w, h], i) => box(left + x * unit + 3, top + y * unit + 3, w * unit - 6, h * unit - 6, i === boxes.length - 1));
  return draw(marks, `<path class="f" style="stroke:#fff;stroke-width:5" d="M${left - 7} ${top - 7}H${left + 13 * unit + 7}V${top + 8 * unit + 7}H${left - 7}Z"/>`);
}

/** Seven people, two weeks: five days of work, two free. Three shifts of the fourth person go to colleagues who are free. */
function roster(): string {
  const covers: Record<number, number> = { 5: 5, 6: 0, 7: 2 }; // who takes over, by day
  const marks = list(7, (person) => list(14, (day) => day)
    .filter((day) => covers[day] === person || ((day + person * 3) % 7 < 5 && !(person === 3 && day in covers)))
    .map((day) => box(day * 43, person * 64 + 6, 35, 40, covers[day] === person))).flat();
  return draw(marks, faint(list(7, (person) => `M0 ${person * 64 + 54}H600`).join('')));
}

/** Five theatres over a day: operations of different length, one after the other. */
function theatres(): string {
  const random = createRandom(17);
  const marks = list(5, (room) => {
    const cases: Mark[] = [];
    for (let start = 0, length = 0; ; start += length + 8) {
      length = 62 + random.next() * 112;
      if (start + length > WIDTH) return cases;
      cases.push(box(start, room * 90 + 8, length, 56));
    }
  });
  marks[2][marks[2].length - 1].gold = true;
  return draw(marks.flat(), faint(list(5, (room) => `M0 ${room * 90 + 74}H600`).join('')));
}

/** An invitation: everyone is there but one, who takes the free place last. */
function place(): string {
  const free = 32;
  const people = list(54, (i) => dot(28 + (i % 9) * 68, 26 + Math.floor(i / 9) * 77.6, 17));
  const guest: Mark = { ...people[free], gold: true, from: { x: WIDTH + 60, y: HEIGHT + 40 }, late: 1.9 };
  return draw([...people.filter((_, i) => i !== free), guest]);
}

export const DRAWINGS: Record<string, () => string> = { sign, forecast, classes, stock, route, load, roster, theatres, place };
/** The file of a drawing, from the frontend root. */
export const drawingFile = (name: string) => `assets/sign-in-${name}.svg`;
