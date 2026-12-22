// Eight operations, three theatres, eight hours each: press an operation to move it to the next theatre.
import type { Lang } from '../../site/language';
import { line, number, type Piece, type Puzzle } from './puzzle';

export const THEATRES = 3;
export const OPEN = 8;
/** Hours. Heart operations need the equipment of theatre 1. */
export const OPERATIONS = [{ hours: 5 }, { hours: 4.5, heart: true }, { hours: 4 }, { hours: 2.5 }, { hours: 2.5, heart: true }, { hours: 2 }, { hours: 2 }, { hours: 1 }];
export const PLANS = THEATRES ** OPERATIONS.length;
/** Theatre 0 to 2 for every operation, or -1 while it is waiting. */
type Plan = number[];

export function check(plan: Plan) {
  const used = [0, 0, 0];
  plan.forEach((theatre, index) => { if (theatre >= 0) used[theatre] += OPERATIONS[index].hours; });
  return {
    waiting: plan.filter((theatre) => theatre < 0).length,
    overtime: used.reduce((sum, hours) => sum + Math.max(0, hours - OPEN), 0),
    wrong: plan.filter((theatre, index) => OPERATIONS[index].heart && theatre > 0).length,
  };
}

/** Tries every plan. */
export function allGood(): Plan[] {
  return Array.from({ length: PLANS }, (_, code) => OPERATIONS.map((_operation, index) => Math.floor(code / THEATRES ** index) % THEATRES))
    .filter((plan) => { const { overtime, wrong } = check(plan); return !overtime && !wrong; });
}

const text: Record<Lang, { theatre: string; operation: string; heart: string; waiting: string; open: (count: number) => string; over: (hours: string) => string; wrong: string; solved: (good: number, all: string) => string }> = {
  en: {
    theatre: 'Theatre', operation: 'Operation', heart: 'heart', waiting: 'waiting',
    open: (count) => (count === 1 ? '1 operation is waiting.' : `${count} operations are waiting.`), over: (hours) => `${hours} h of overtime.`, wrong: 'A heart operation is in the wrong theatre.',
    solved: (good, all) => `Everything fits. Only ${good} of ${all} possible plans do that.`,
  },
  vi: {
    theatre: 'Phòng', operation: 'Ca mổ', heart: 'tim', waiting: 'đang chờ',
    open: (count) => `${count} ca đang chờ.`, over: (hours) => `Quá giờ ${hours} giờ.`, wrong: 'Có ca mổ tim ở sai phòng.',
    solved: (good, all) => `Tất cả đều vừa. Chỉ ${good} trong ${all} cách xếp làm được điều đó.`,
  },
  de: {
    theatre: 'Saal', operation: 'Operation', heart: 'Herz', waiting: 'wartet',
    open: (count) => (count === 1 ? '1 Operation wartet noch.' : `${count} Operationen warten noch.`), over: (hours) => `${hours} Std. Überstunden.`, wrong: 'Eine Herzoperation ist im falschen Saal.',
    solved: (good, all) => `Alles passt. Das schaffen nur ${good} von ${all} möglichen Plänen.`,
  },
};

/** The day is over after this many hours, overtime included. */
const DAY = 11.5;
const HOUR = 100 / DAY;
const ROW = 16;
const HEIGHT = 12;
/** The first row below the theatres, where the operations wait. */
const WAITING = 58;

export function createSurgery(): Puzzle {
  let plan: Plan = OPERATIONS.map(() => -1);
  let solved = false;
  return {
    shape: 4 / 3,
    task: {
      en: 'Plan one day: eight operations, three theatres, eight hours each. Heart operations only fit in theatre 1. Press an operation to move it on.',
      vi: 'Xếp lịch một ngày: tám ca mổ, ba phòng, mỗi phòng tám giờ. Ca mổ tim chỉ làm được ở phòng 1. Bấm vào một ca để chuyển sang phòng tiếp theo.',
      de: 'Planen Sie einen Tag: acht Operationen, drei Säle, je acht Stunden. Herzoperationen gehen nur in Saal 1. Tippen Sie eine Operation an, um sie weiterzuschieben.',
    },
    start() { plan = OPERATIONS.map(() => -1); solved = false; },
    press(id) {
      const index = Number(id);
      const used = (theatre: number) => OPERATIONS.reduce((sum, { hours }, other) => sum + (plan[other] === theatre && other !== index ? hours : 0), 0);
      let next = plan[index] + 1;
      while (next < THEATRES && used(next) + OPERATIONS[index].hours > DAY) next++; // on to the next theatre with room
      plan[index] = next < THEATRES ? next : -1;
      solved = false;
    },
    solve() { [plan] = allGood(); solved = true; },
    view(lang) {
      const words = text[lang];
      const filled = [0, 0, 0];
      let across = 0;
      let row = 0;
      const names: Piece[] = [0, 1, 2].map((theatre) => ({ id: `name${theatre}`, x: OPEN * HOUR + 1.5, y: 2 + theatre * ROW, w: 26, h: ROW - 2, kind: 'name', text: `${words.theatre} ${theatre + 1}` }));
      const pieces: Piece[] = OPERATIONS.map(({ hours, heart }, index) => {
        const theatre = plan[index];
        const label = `${words.operation} ${index + 1}, ${number(hours, lang, hours % 1 ? 1 : 0)} h${heart ? `, ${words.heart}` : ''}: ${theatre < 0 ? words.waiting : `${words.theatre} ${theatre + 1}`}`;
        const shared = { id: String(index), w: hours * HOUR - 0.7, h: HEIGHT, kind: heart ? 'heart' : '', text: `${number(hours, lang, hours % 1 ? 1 : 0)} h`, label };
        if (across + hours > DAY) { across = 0; row++; }
        across += hours; // everyone keeps their place in the waiting list
        if (theatre < 0) return { ...shared, x: (across - hours) * HOUR, y: WAITING + row * 14, tone: 'idle' };
        filled[theatre] += hours;
        const bad = filled[theatre] > OPEN || (heart && theatre > 0);
        return { ...shared, x: (filled[theatre] - hours) * HOUR, y: 2 + theatre * ROW + 1, tone: solved ? 'new' : bad ? 'bad' : undefined };
      });
      const { waiting, overtime, wrong } = check(plan);
      const news = [waiting && words.open(waiting), overtime && words.over(number(overtime, lang, overtime % 1 ? 1 : 0)), wrong && words.wrong].filter(Boolean);
      return {
        pieces: [...names, ...pieces],
        lines: [0, 1, 2].map((theatre) => `<rect x="0" y="${2 + theatre * ROW}" width="${OPEN * HOUR}" height="${ROW - 2}"/>`).join('') + line(0, 53.5, 100, 53.5, 'faint'),
        result: news.length ? news.join(' ') : words.solved(allGood().length, number(PLANS, lang)),
      };
    },
  };
}
