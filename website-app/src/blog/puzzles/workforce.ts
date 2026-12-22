// One week for five people, and Clara is ill from Thursday: press a shift to change it until everything is covered.
import type { Lang } from '../../site/language';
import { line, type Piece, type Puzzle } from './puzzle';

/** One letter per day: early, late, night, or free. */
type Week = string[];
export const PEOPLE = ['Anna', 'Ben', 'Clara', 'David', 'Eva'];
export const ROSTER: Week[] = ['EEE··LL', 'LL·EEE·', 'N·LLNN·', '·NNN··N', '····L·E'].map((week) => [...week]);
const FREE = '·';
const SHIFTS = ['E', 'L', 'N'];
const ILL = 2;
/** Clara is ill from this day on; the days before are over. */
const FROM = 3;
const DAYS = 7;
const MOST = 5;

const afterFall = () => ROSTER.map((week, person) => week.map((shift, day) => (person === ILL && day >= FROM ? FREE : shift)));

export function check(roster: Week[]) {
  const open: { day: number; shift: string }[] = [];
  const bad = new Set<string>();
  for (let day = 0; day < DAYS; day++) {
    for (const shift of SHIFTS) {
      const there = roster.flatMap((week, person) => (week[day] === shift ? [person] : []));
      if (!there.length) open.push({ day, shift });
      there.slice(1).forEach((person) => bad.add(`${person}/${day}`)); // one is enough
    }
  }
  const tired = roster.flatMap((week, person) => week.flatMap((shift, day) => (day && week[day - 1] === 'N' && (shift === 'E' || shift === 'L') ? [`${person}/${day}`] : [])));
  tired.forEach((cell) => bad.add(cell));
  const busy = roster.flatMap((week, person) => (week.filter((shift) => shift !== FREE).length > MOST ? [person] : []));
  const changes = roster.reduce((sum, week, person) => sum + (person === ILL ? 0 : week.filter((shift, day) => shift !== ROSTER[person][day]).length), 0);
  return { open, bad, tired: tired.length, busy, changes, good: !open.length && !bad.size && !busy.length };
}

/** The roster that covers everything with the fewest changes: tries every way to share the shifts, day by day. */
export function repair(): Week[] {
  const others = PEOPLE.map((_name, person) => person).filter((person) => person !== ILL);
  let best: { roster: Week[]; changes: number } | undefined;
  const go = (roster: Week[], day: number) => {
    if (day === DAYS) {
      const { good, changes } = check(roster);
      if (good && !(best && best.changes <= changes)) best = { roster, changes };
      return;
    }
    for (const early of others) for (const late of others) for (const night of others) {
      if (early === late || late === night || early === night) continue;
      if (roster[early][day - 1] === 'N' || roster[late][day - 1] === 'N') continue;
      go(roster.map((week, person) => week.map((shift, at) => (at !== day || person === ILL ? shift : person === early ? 'E' : person === late ? 'L' : person === night ? 'N' : FREE))), day + 1);
    }
  };
  go(afterFall(), FROM);
  return best!.roster;
}

interface Words {
  letters: Record<string, string>; names: Record<string, string>; ill: string; free: string;
  open: (count: number) => string; tired: string; twice: string; busy: (name: string) => string;
  done: (changes: number, fewest: number) => string; found: (changes: number) => string;
}
const text: Record<Lang, Words> = {
  en: {
    letters: { E: 'E', L: 'L', N: 'N' }, names: { E: 'early', L: 'late', N: 'night' }, ill: 'ill', free: 'free',
    open: (count) => (count === 1 ? '1 shift is open.' : `${count} shifts are open.`), tired: 'Nobody may start early or late right after a night.', twice: 'A shift is covered twice.', busy: (name) => `${name} works more than ${MOST} shifts.`,
    done: (changes, fewest) => `Everything is covered, with ${changes} changes. It works with ${fewest}.`, found: (changes) => `Everything is covered. ${changes} changes are the fewest possible, for one sick note.`,
  },
  vi: {
    letters: { E: 'S', L: 'C', N: 'Đ' }, names: { E: 'ca sáng', L: 'ca chiều', N: 'ca đêm' }, ill: 'ốm', free: 'nghỉ',
    open: (count) => `Còn ${count} ca trống.`, tired: 'Không ai được làm ca sáng hay ca chiều ngay sau ca đêm.', twice: 'Có ca bị xếp hai người.', busy: (name) => `${name} làm quá ${MOST} ca.`,
    done: (changes, fewest) => `Mọi ca đều có người, với ${changes} thay đổi. Chỉ cần ${fewest} là đủ.`, found: (changes) => `Mọi ca đều có người. ${changes} thay đổi là ít nhất có thể, chỉ vì một người ốm.`,
  },
  de: {
    letters: { E: 'F', L: 'S', N: 'N' }, names: { E: 'Früh', L: 'Spät', N: 'Nacht' }, ill: 'krank', free: 'frei',
    open: (count) => (count === 1 ? '1 Dienst ist offen.' : `${count} Dienste sind offen.`), tired: 'Nach einer Nacht darf niemand direkt früh oder spät anfangen.', twice: 'Ein Dienst ist doppelt besetzt.', busy: (name) => `${name} hat mehr als ${MOST} Dienste.`,
    done: (changes, fewest) => `Alles ist besetzt, mit ${changes} Änderungen. Es geht auch mit ${fewest}.`, found: (changes) => `Alles ist besetzt. ${changes} Änderungen sind das Mindeste, für eine einzige Krankmeldung.`,
  },
};

const LEFT = 15;
const WIDE = (100 - LEFT) / DAYS;
const TOP = 12;
const HIGH = 13.4;
/** 4 January 2027 is a Monday. */
const weekday = (day: number, lang: Lang, style: 'short' | 'long') => new Date(Date.UTC(2027, 0, 4 + day)).toLocaleDateString(lang, { weekday: style, timeZone: 'UTC' });

export function createWorkforce(): Puzzle {
  let roster = afterFall();
  let solved = false;
  let best: Week[] | undefined;
  return {
    shape: 4 / 3,
    task: {
      en: 'Clara is ill from Thursday, and three of her shifts are open. Press a shift to change it, until every day has early, late and night covered. At most five shifts each, and no early or late shift right after a night.',
      vi: 'Clara ốm từ thứ Năm, và ba ca của cô ấy bị trống. Bấm vào một ô để đổi ca, cho đến khi ngày nào cũng có ca sáng, chiều và đêm. Mỗi người tối đa năm ca, và không làm ca sáng hay chiều ngay sau ca đêm.',
      de: 'Clara ist ab Donnerstag krank, drei ihrer Dienste sind offen. Tippen Sie einen Dienst an, um ihn zu ändern, bis jeder Tag früh, spät und nachts besetzt ist. Höchstens fünf Dienste pro Person, und kein Früh- oder Spätdienst direkt nach einer Nacht.',
    },
    start() { roster = afterFall(); solved = false; },
    press(id) {
      const [person, day] = id.split('/').map(Number);
      const cycle = [FREE, ...SHIFTS];
      solved = false;
      roster[person][day] = cycle[(cycle.indexOf(roster[person][day]) + 1) % cycle.length];
    },
    solve() { best ??= repair(); roster = best.map((week) => week.slice()); solved = true; },
    view(lang) {
      const words = text[lang];
      const { open, bad, tired, busy, changes, good } = check(roster);
      const pieces: Piece[] = [];
      for (let day = 0; day < DAYS; day++) {
        pieces.push({ id: `day${day}`, x: LEFT + day * WIDE, y: 0, w: WIDE, h: TOP, kind: 'name mid', text: weekday(day, lang, 'short') });
        SHIFTS.forEach((shift, at) => {
          const missing = open.some((gap) => gap.day === day && gap.shift === shift);
          pieces.push({ id: `need${day}${shift}`, x: LEFT + day * WIDE + 0.8 + at * (WIDE - 1.6) / 3, y: 85, w: (WIDE - 1.6) / 3 - 0.4, h: 9, kind: 'need', tone: missing ? 'bad' : 'idle', text: words.letters[shift] });
        });
      }
      PEOPLE.forEach((name, person) => {
        pieces.push({ id: name, x: 0, y: TOP + person * HIGH, w: LEFT, h: HIGH, kind: busy.includes(person) ? 'name alarm' : 'name', text: name });
        roster[person].forEach((shift, day) => {
          const ill = person === ILL && day >= FROM;
          const changed = shift !== ROSTER[person][day];
          pieces.push({
            id: `${person}/${day}`, x: LEFT + day * WIDE + 0.5, y: TOP + person * HIGH + 0.8, w: WIDE - 1, h: HIGH - 1.6,
            kind: ill ? 'ill' : day < FROM ? 'cell over' : `cell${shift === FREE ? ' free' : ''}`,
            tone: ill ? undefined : bad.has(`${person}/${day}`) ? 'bad' : solved && changed ? 'new' : undefined,
            text: ill || shift === FREE ? '' : words.letters[shift],
            label: ill || day < FROM ? undefined : `${name}, ${weekday(day, lang, 'long')}: ${words.names[shift] ?? words.free}`,
          });
        });
      });
      if (good) best ??= repair();
      const fewest = best && check(best).changes;
      const twice = [...bad].length > tired;
      const news = [open.length && words.open(open.length), tired && words.tired, twice && words.twice, ...busy.map((person) => words.busy(PEOPLE[person]))].filter(Boolean);
      return {
        pieces,
        lines: line(LEFT + FROM * WIDE, 0, LEFT + FROM * WIDE, 94, 'faint'),
        result: !good ? news.join(' ') : changes > fewest! ? words.done(changes, fewest!) : words.found(changes),
      };
    },
  };
}
