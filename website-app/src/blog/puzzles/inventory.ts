// Twelve weeks of one item: press a week to order a delivery. It arrives two weeks later.
import type { Lang } from '../../site/language';
import { line, number, type Piece, type Puzzle } from './puzzle';

export const DEMAND = [32, 46, 38, 58, 41, 34, 55, 69, 44, 37, 52, 48];
const WEEKS = DEMAND.length;
const START = 120;
const DELIVERY = 110;
const LEAD = 2;
/** The last week in which an order still arrives in time. */
const LAST = WEEKS - LEAD;
export const PLANS = 2 ** LAST;

/** The stock at the end of each week; below zero is what was missing. */
export function levels(orders: Set<number>): number[] {
  let stock = START;
  return DEMAND.map((sold, week) => {
    stock = Math.max(0, stock) + (orders.has(week - LEAD) ? DELIVERY : 0) - sold;
    return stock;
  });
}
const average = (stock: number[]) => stock.reduce((sum, pieces) => sum + Math.max(0, pieces), 0) / WEEKS;
const empty = (stock: number[]) => stock.filter((pieces) => pieces < 0).length;

/** Tries every choice of weeks: no empty shelf, and as little stock as possible. */
export function leanest(): Set<number> {
  let best = new Set<number>();
  let least = Infinity;
  for (let code = 0; code < PLANS; code++) {
    const orders = new Set(Array.from({ length: LAST }, (_, week) => week).filter((week) => code & (1 << week)));
    const stock = levels(orders);
    if (!empty(stock) && average(stock) < least) { best = orders; least = average(stock); }
  }
  return best;
}

const text: Record<Lang, { week: string; stock: string; missing: string; order: string; none: string; empty: (weeks: number, stock: string) => string; done: (stock: string, best: string) => string; found: (stock: string, all: string) => string }> = {
  en: {
    week: 'Week', stock: 'in stock', missing: 'missing', order: 'order', none: 'no order',
    empty: (weeks, stock) => `${weeks === 1 ? '1 week' : `${weeks} weeks`} with an empty shelf, ${stock} pieces in stock on average.`,
    done: (stock, best) => `No empty shelf, with ${stock} pieces in stock on average. It works with ${best}.`,
    found: (stock, all) => `No empty shelf, with ${stock} pieces on average. The leanest of ${all} plans, as long as demand is exactly as expected.`,
  },
  vi: {
    week: 'Tuần', stock: 'còn trong kho', missing: 'bị thiếu', order: 'có đặt hàng', none: 'không đặt hàng',
    empty: (weeks, stock) => `${weeks} tuần hết hàng, tồn kho trung bình ${stock} cái.`,
    done: (stock, best) => `Không tuần nào hết hàng, tồn kho trung bình ${stock} cái. Chỉ cần ${best} là đủ.`,
    found: (stock, all) => `Không tuần nào hết hàng, trung bình ${stock} cái. Ít tồn kho nhất trong ${all} kế hoạch, nếu nhu cầu đúng như dự kiến.`,
  },
  de: {
    week: 'Woche', stock: 'auf Lager', missing: 'fehlen', order: 'Bestellung', none: 'keine Bestellung',
    empty: (weeks, stock) => `${weeks === 1 ? '1 Woche' : `${weeks} Wochen`} mit leerem Regal, im Schnitt ${stock} Stück auf Lager.`,
    done: (stock, best) => `Kein leeres Regal, im Schnitt ${stock} Stück auf Lager. Es geht auch mit ${best}.`,
    found: (stock, all) => `Kein leeres Regal, im Schnitt ${stock} Stück. Der schlankste von ${all} Plänen, solange der Bedarf genau wie erwartet kommt.`,
  },
};

const WIDE = 100 / WEEKS;
const ZERO = 64;
const PER_PIECE = 0.32;

export function createInventory(): Puzzle {
  let orders = new Set<number>();
  let solved = false;
  let best: Set<number> | undefined;
  return {
    shape: 1.5,
    task: {
      en: `The bars show what is left on the shelf each week. Press a week to order ${DELIVERY} pieces, which arrive two weeks later. Never run out, with as little stock as possible.`,
      vi: `Các cột cho thấy mỗi tuần còn bao nhiêu hàng trên kệ. Bấm vào một tuần để đặt ${DELIVERY} cái, hàng về sau hai tuần. Đừng để hết hàng, và giữ tồn kho càng ít càng tốt.`,
      de: `Die Balken zeigen, was jede Woche im Regal übrig ist. Tippen Sie eine Woche an, um ${DELIVERY} Stück zu bestellen, die zwei Wochen später kommen. Das Regal soll nie leer sein, bei möglichst wenig Bestand.`,
    },
    start() { orders = new Set(); solved = false; },
    press(id) { const week = Number(id); solved = false; if (!orders.delete(week)) orders.add(week); },
    solve() { best ??= leanest(); orders = new Set(best); solved = true; },
    view(lang) {
      const words = text[lang];
      const stock = levels(orders);
      const pieces = stock.flatMap((left, week): Piece[] => {
        const height = Math.max(0.6, Math.min(ZERO, Math.abs(left) * PER_PIECE));
        const state = `${number(Math.abs(left), lang)} ${left < 0 ? words.missing : words.stock}`;
        const bar: Piece = { id: `bar${week}`, x: week * WIDE + 0.5, y: left < 0 ? ZERO : ZERO - height, w: WIDE - 1, h: left < 0 ? Math.min(height, 22) : height, kind: 'bar', tone: left < 0 ? 'bad' : solved ? 'new' : undefined };
        const key: Piece = { id: String(week), x: week * WIDE + 0.5, y: 88, w: WIDE - 1, h: 12, kind: orders.has(week) ? 'key on' : 'key', text: String(week + 1) };
        return [bar, week < LAST ? { ...key, tone: solved && orders.has(week) ? 'new' : undefined, label: `${words.week} ${week + 1}: ${state}, ${orders.has(week) ? words.order : words.none}` } : { ...key, kind: 'key closed' }];
      });
      const weeks = empty(stock);
      const mine = average(stock);
      if (!weeks) best ??= leanest();
      const least = best ? average(levels(best)) : 0;
      return {
        pieces,
        lines: line(0, ZERO, 100, ZERO),
        result: weeks ? words.empty(weeks, number(mine, lang)) : mine - least < 0.5 ? words.found(number(mine, lang), number(PLANS, lang)) : words.done(number(mine, lang), number(least, lang)),
      };
    },
  };
}
