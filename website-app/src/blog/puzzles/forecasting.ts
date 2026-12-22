// Two years of sales: press the next six months where you expect them. Then see what was really sold.
import type { Lang } from '../../site/language';
import { line, number, type Piece, type Puzzle } from './puzzle';

export const PAST = [212, 198, 236, 241, 228, 255, 262, 247, 281, 304, 352, 391, 229, 221, 262, 259, 254, 287, 281, 278, 309, 349, 391, 438];
export const SOLD = [268, 231, 306, 273, 294, 331];
const MONTHS = SOLD.length;
const sum = (list: number[]) => list.reduce((total, value) => total + value, 0);

/** The same month of last year, plus last year's growth. */
export function formula(): number[] {
  const growth = sum(PAST.slice(12)) / sum(PAST.slice(0, 12));
  return PAST.slice(12, 12 + MONTHS).map((pieces) => pieces * growth);
}
/** How far off a forecast is, as a share of what was sold. */
export const errorOf = (forecast: number[]) => sum(SOLD.map((pieces, month) => Math.abs(pieces - forecast[month]))) / sum(SOLD);

const text: Record<Lang, { years: [string, string, string]; month: string; none: string; pieces: string; sold: string; open: (left: number) => string; done: (yours: string, simple: string) => string; solved: (simple: string) => string }> = {
  en: {
    years: ['First year', 'Second year', 'Next'], month: 'Month', none: 'no forecast yet, use the arrow keys', pieces: 'pieces', sold: 'sold',
    open: (left) => (left === 1 ? '1 month to go.' : `${left} months to go.`),
    done: (yours, simple) => `The lines show what was sold. You were off by ${yours}%, a simple formula by ${simple}%.`,
    solved: (simple) => `Last year’s month plus growth: off by ${simple}%. Real tools compare many such methods.`,
  },
  vi: {
    years: ['Năm thứ nhất', 'Năm thứ hai', 'Sắp tới'], month: 'Tháng', none: 'chưa dự báo, dùng phím mũi tên', pieces: 'cái', sold: 'đã bán',
    open: (left) => `Còn ${left} tháng.`,
    done: (yours, simple) => `Các vạch cho thấy số đã bán thật. Bạn lệch ${yours}%, một công thức đơn giản lệch ${simple}%.`,
    solved: (simple) => `Cùng tháng năm trước cộng mức tăng: lệch ${simple}%. Công cụ thật so sánh nhiều phương pháp như vậy.`,
  },
  de: {
    years: ['Erstes Jahr', 'Zweites Jahr', 'Danach'], month: 'Monat', none: 'noch keine Prognose, Pfeiltasten benutzen', pieces: 'Stück', sold: 'verkauft',
    open: (left) => (left === 1 ? 'Noch 1 Monat.' : `Noch ${left} Monate.`),
    done: (yours, simple) => `Die Striche zeigen, was verkauft wurde. Sie lagen ${yours} % daneben, eine einfache Formel ${simple} %.`,
    solved: (simple) => `Vorjahresmonat plus Wachstum: ${simple} % daneben. Echte Werkzeuge vergleichen viele solcher Verfahren.`,
  },
};

const THIN = 2.35;
const WIDE = (100 - PAST.length * THIN) / MONTHS;
const TOP = 10;
const ZERO = 90;
const MOST = 500; // pieces at the top of the field
const high = (pieces: number) => (pieces / MOST) * (ZERO - TOP);

export function createForecasting(): Puzzle {
  let mine: (number | undefined)[] = Array(MONTHS).fill(undefined);
  let solved = false;
  return {
    shape: 4 / 3,
    task: {
      en: 'Two years of sales for one item. How much will it sell in each of the next six months? Press each empty month at the height you expect.',
      vi: 'Doanh số hai năm của một mặt hàng. Sáu tháng tới mỗi tháng bán được bao nhiêu? Bấm vào từng tháng trống ở độ cao bạn dự đoán.',
      de: 'Zwei Jahre Absatz eines Artikels. Wie viel wird in jedem der nächsten sechs Monate verkauft? Tippen Sie jeden leeren Monat in der Höhe an, die Sie erwarten.',
    },
    start() { mine = Array(MONTHS).fill(undefined); solved = false; },
    press(id, how) {
      if (solved) this.start();
      const month = Number(id);
      const pieces = 'step' in how ? (mine[month] ?? 250) + how.step * 10 : how.up * MOST;
      mine[month] = Math.min(MOST, Math.max(0, Math.round(pieces / 5) * 5));
    },
    button: { en: 'Show a simple formula', vi: 'Xem một công thức đơn giản', de: 'Einfache Formel zeigen' },
    solve() { mine = formula(); solved = true; },
    view(lang) {
      const words = text[lang];
      const left = mine.filter((pieces) => pieces === undefined).length;
      const from = PAST.length * THIN;
      const pieces: Piece[] = PAST.map((sold, month) => ({ id: `past${month}`, x: month * THIN, y: ZERO - high(sold), w: THIN - 0.5, h: high(sold), kind: 'bar' }));
      mine.forEach((guess, month) => {
        const x = from + month * WIDE;
        const height = guess === undefined ? 0 : high(guess);
        pieces.push({ id: `bar${month}`, x: x + 0.4, y: ZERO - height, w: WIDE - 0.8, h: height, kind: 'bar guess', tone: solved ? 'new' : undefined });
        if (!left) pieces.push({ id: `sold${month}`, x: x + 0.4, y: ZERO - high(SOLD[month]) - 0.6, w: WIDE - 0.8, h: 1.2, kind: 'mark' });
        pieces.push({ id: String(month), x: x + 0.4, y: TOP, w: WIDE - 0.8, h: ZERO - TOP, kind: 'column', text: guess === undefined ? '?' : '', label: `${words.month} ${month + 1}: ${guess === undefined ? words.none : `${number(guess, lang)} ${words.pieces}${left ? '' : `, ${words.sold} ${number(SOLD[month], lang)}`}`}` });
      });
      words.years.forEach((year, index) => pieces.push({ id: `year${index}`, x: [0, 12 * THIN, from][index], y: 92, w: [12 * THIN, 12 * THIN, 100 - from][index], h: 8, kind: 'name', text: year }));
      const simple = number(errorOf(formula()) * 100, lang);
      return {
        pieces,
        lines: line(0, ZERO, 100, ZERO) + line(12 * THIN - 0.25, TOP, 12 * THIN - 0.25, ZERO, 'faint'),
        result: solved ? words.solved(simple) : left ? words.open(left) : words.done(number(errorOf(mine as number[]) * 100, lang), simple),
      };
    },
  };
}
