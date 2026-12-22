// Eight boxes, one container: press them in the order in which they are loaded.
import type { Lang } from '../../site/language';
import { number, type Piece, type Puzzle } from './puzzle';

export const HEIGHT = 8;
export const BOXES: [w: number, h: number][] = [[3, 2], [5, 3], [5, 2], [3, 4], [5, 4], [3, 5], [3, 5], [2, 6]];
/** They wait below the container in two rows, the taller ones in the second. */
const ROW = 4;
const LONGEST = 24;
const METRES = 0.3; // per unit

/** Every box goes as far to the front as it fits, on top of what is there. */
export function load(order: number[]) {
  const top: number[] = Array(LONGEST + 6).fill(0);
  const places = new Map<number, { x: number; y: number }>();
  let length = 0;
  for (const box of order) {
    const [w, h] = BOXES[box];
    let x = 0;
    while (Math.max(...top.slice(x, x + w)) + h > HEIGHT) x++;
    const y = Math.max(...top.slice(x, x + w));
    top.fill(y + h, x, x + w);
    places.set(box, { x, y });
    length = Math.max(length, x + w);
  }
  return { places, length };
}

/** Tries every loading order. */
export function shortest() {
  let best: { order: number[]; length: number } = { order: [], length: Infinity };
  let orders = 0;
  let asGood = 0;
  const go = (order: number[]) => {
    if (order.length < BOXES.length) {
      BOXES.forEach((_box, index) => { if (!order.includes(index)) go([...order, index]); });
      return;
    }
    orders++;
    const { length } = load(order);
    if (length < best.length) { best = { order, length }; asGood = 0; }
    if (length === best.length) asGood++;
  };
  go([]);
  return { ...best, orders, asGood };
}

const text: Record<Lang, { box: string; waiting: string; place: string; front: string; open: (left: number) => string; done: (yours: string, best: string, all: string) => string; found: (best: string, all: string) => string }> = {
  en: {
    box: 'Box', waiting: 'not loaded', place: 'loaded as number', front: 'Front',
    open: (left) => (left === 1 ? '1 box to go.' : `${left} boxes to go.`),
    done: (yours, best, all) => `Your load is ${yours} m long. The shortest of all ${all} loading orders: ${best} m.`,
    found: (best, all) => `${best} m. No other of the ${all} loading orders is shorter.`,
  },
  vi: {
    box: 'Thùng', waiting: 'chưa xếp', place: 'xếp thứ', front: 'Đầu',
    open: (left) => `Còn ${left} thùng.`,
    done: (yours, best, all) => `Hàng của bạn dài ${yours} m. Ngắn nhất trong ${all} thứ tự xếp: ${best} m.`,
    found: (best, all) => `${best} m. Không thứ tự nào trong ${all} thứ tự xếp ngắn hơn.`,
  },
  de: {
    box: 'Kiste', waiting: 'nicht geladen', place: 'geladen als Nummer', front: 'Vorn',
    open: (left) => (left === 1 ? 'Noch 1 Kiste.' : `Noch ${left} Kisten.`),
    done: (yours, best, all) => `Ihre Ladung ist ${yours} m lang. Die kürzeste aller ${all} Ladereihenfolgen: ${best} m.`,
    found: (best, all) => `${best} m. Keine der ${all} Ladereihenfolgen ist kürzer.`,
  },
};

const UNIT = 100 / LONGEST;
const SHAPE = 1.2;
const UP = UNIT * SHAPE; // the same length upwards, in percent of the height
const CEILING = 1;
const FLOOR = CEILING + HEIGHT * UP;

export function createContainer(): Puzzle {
  let order: number[] = [];
  let solved = false;
  let best: ReturnType<typeof shortest> | undefined;
  return {
    shape: SHAPE,
    task: {
      en: 'Load eight boxes so that they take up as little of the container as possible. Press them one after another. Each one goes as far to the front as it fits.',
      vi: 'Xếp tám thùng sao cho chiếm ít chiều dài container nhất. Bấm lần lượt từng thùng. Mỗi thùng được đẩy về phía đầu container xa nhất có thể.',
      de: 'Laden Sie acht Kisten so, dass sie möglichst wenig vom Container brauchen. Tippen Sie eine nach der anderen an. Jede rückt so weit nach vorn, wie sie passt.',
    },
    start() { order = []; solved = false; },
    press(id) {
      const box = Number(id);
      const place = order.indexOf(box);
      solved = false;
      if (place >= 0) order = order.filter((other) => other !== box); else order.push(box);
    },
    solve() { best ??= shortest(); order = best.order.slice(); solved = true; },
    view(lang) {
      const words = text[lang];
      const { places, length } = load(order);
      const complete = order.length === BOXES.length;
      if (complete) best ??= shortest();
      let across = 0;
      const pieces: Piece[] = BOXES.map(([w, h], box) => {
        const place = places.get(box);
        const shared = { id: String(box), w: w * UNIT, h: h * UP, kind: 'crate', text: place ? String(order.indexOf(box) + 1) : '', label: `${words.box} ${box + 1}: ${place ? `${words.place} ${order.indexOf(box) + 1}` : words.waiting}` };
        // The waiting boxes keep their places below the container.
        if (box === ROW) across = 0;
        const waiting = { x: across * UNIT, y: 100 - (h + (box < ROW ? 6.8 : 0)) * UP };
        across += w + 1.1;
        return place ? { ...shared, x: place.x * UNIT, y: FLOOR - (place.y + h) * UP, tone: solved ? 'new' : undefined } : { ...shared, ...waiting, tone: 'idle' };
      });
      const metres = (units: number) => number(units * METRES, lang, 1);
      return {
        pieces,
        lines: `<rect class="waste" x="0" y="${CEILING}" width="${length * UNIT}" height="${HEIGHT * UP}"/><rect x="0" y="${CEILING}" width="100" height="${HEIGHT * UP}"/>`,
        result: !complete ? words.open(BOXES.length - order.length)
          : length === best!.length ? words.found(metres(length), number(best!.orders, lang)) : words.done(metres(length), metres(best!.length), number(best!.orders, lang)),
      };
    },
  };
}
