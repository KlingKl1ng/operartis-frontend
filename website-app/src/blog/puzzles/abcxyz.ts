// Twelve items, time for three: press the three that carry the most value.
import type { Lang } from '../../site/language';
import { number, type Piece, type Puzzle } from './puzzle';

/** Price of one piece, and pieces sold in a month. */
export const ITEMS: [price: number, pieces: number][] = [[0.9, 2400], [14, 310], [3.2, 520], [48, 26], [1.1, 900], [6.5, 1180], [22, 64], [0.4, 5200], [9.5, 140], [75, 88], [2.6, 700], [31, 18]];
const PICKS = 3;
const VALUES = ITEMS.map(([price, pieces]) => price * pieces);
const ALL = VALUES.reduce((sum, value) => sum + value, 0);
export const shareOf = (items: number[]) => items.reduce((sum, item) => sum + VALUES[item], 0) / ALL;
export const mostValuable = () => [...ITEMS.keys()].sort((a, b) => VALUES[b] - VALUES[a]).slice(0, PICKS);
/** Ways to choose three of twelve. */
export const CHOICES = (12 * 11 * 10) / (3 * 2);

const text: Record<Lang, { item: string; each: string; month: string; chosen: string; not: string; open: (left: number) => string; done: (yours: string, best: string) => string; found: (best: string, all: string) => string }> = {
  en: {
    item: 'Item', each: 'each', month: 'pieces', chosen: 'chosen', not: 'not chosen',
    open: (left) => (left === 1 ? 'Choose 1 more item.' : `Choose ${left} items.`),
    done: (yours, best) => `Your three items carry ${yours}% of the value. The best three: ${best}%.`,
    found: (best, all) => `These three of twelve items carry ${best}% of the value, more than any of the other ${all} choices.`,
  },
  vi: {
    item: 'Mã', each: 'mỗi cái', month: 'cái', chosen: 'đã chọn', not: 'chưa chọn',
    open: (left) => `Hãy chọn ${left} mã hàng.`,
    done: (yours, best) => `Ba mã bạn chọn chiếm ${yours}% giá trị. Ba mã tốt nhất: ${best}%.`,
    found: (best, all) => `Ba trong mười hai mã hàng này chiếm ${best}% giá trị, nhiều hơn mọi cách chọn khác trong ${all} cách còn lại.`,
  },
  de: {
    item: 'Artikel', each: 'je Stück', month: 'Stück', chosen: 'gewählt', not: 'nicht gewählt',
    open: (left) => `Wählen Sie ${left} Artikel.`,
    done: (yours, best) => `Ihre drei Artikel tragen ${yours} % des Werts. Die besten drei: ${best} %.`,
    found: (best, all) => `Diese drei von zwölf Artikeln tragen ${best} % des Werts, mehr als jede der anderen ${all} Auswahlen.`,
  },
};

const COLUMNS = 4;
const WIDE = 100 / COLUMNS;
const HIGH = 100 / (ITEMS.length / COLUMNS);

export function createAbcxyz(): Puzzle {
  let chosen: number[] = [];
  let solved = false;
  return {
    shape: 4 / 3,
    task: {
      en: 'Twelve items, but time to watch only three of them closely. Which three carry the most value? You see the price of a piece and the pieces sold in a month.',
      vi: 'Có mười hai mã hàng, nhưng chỉ đủ thời gian theo dõi sát ba mã. Ba mã nào mang lại nhiều giá trị nhất? Bạn thấy giá một cái và số cái bán được mỗi tháng.',
      de: 'Zwölf Artikel, aber nur Zeit, drei davon genau zu verfolgen. Welche drei tragen den meisten Wert? Sie sehen den Preis je Stück und die verkauften Stück im Monat.',
    },
    start() { chosen = []; solved = false; },
    press(id) {
      const item = Number(id);
      if (solved) this.start();
      if (chosen.includes(item)) chosen = chosen.filter((other) => other !== item);
      else chosen = [...chosen, item].slice(-PICKS); // a fourth choice replaces the first
    },
    button: { en: 'Show the best three', vi: 'Xem ba mã tốt nhất', de: 'Die besten drei zeigen' },
    solve() { chosen = mostValuable(); solved = true; },
    view(lang) {
      const words = text[lang];
      const complete = chosen.length === PICKS;
      const [mine, best] = [shareOf(chosen), shareOf(mostValuable())];
      const most = Math.max(...VALUES);
      const pieces = ITEMS.flatMap(([price, sold], item): Piece[] => {
        const x = (item % COLUMNS) * WIDE + 0.6;
        const y = Math.floor(item / COLUMNS) * HIGH + 0.8;
        const [w, h] = [WIDE - 1.2, HIGH - 1.6];
        const on = chosen.includes(item);
        const cost = `${number(price, lang, 2)} €`;
        const fill = complete ? (VALUES[item] / most) * h : 0;
        return [
          { id: `card${item}`, x, y, w, h, kind: 'card' },
          { id: `fill${item}`, x, y: y + h - fill, w, h: fill, kind: 'fill', tone: solved && on ? 'new' : undefined },
          { id: String(item), x, y, w, h, kind: on ? 'pick on' : 'pick', tone: solved && on ? 'new' : undefined, text: `${cost}\n${number(sold, lang)} ×`, label: `${words.item} ${item + 1}, ${cost} ${words.each}, ${number(sold, lang)} ${words.month}: ${on ? words.chosen : words.not}` },
        ];
      });
      const percent = (share: number) => number(share * 100, lang);
      return { pieces, result: !complete ? words.open(PICKS - chosen.length) : best - mine < 1e-9 ? words.found(percent(best), number(CHOICES - 1, lang)) : words.done(percent(mine), percent(best)) };
    },
  };
}
