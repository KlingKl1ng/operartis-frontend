// What the small problems of the blog have in common: a field with pieces to press, a result, and the best plan.
// play.ts makes them work; here they are only written as HTML, which the build does too.
import type { Lang } from '../../site/language';

export interface Piece {
  id: string;
  /** Position and size in percent of the field. A piece without a size is a round dot at this point. */
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** bad: waste or a broken rule. new: planned by the computer. idle: not planned yet. */
  tone?: 'bad' | 'new' | 'idle';
  /** Further classes for its looks (puzzle.css). */
  kind?: string;
  text?: string;
  /** What it is and what is planned for it. Only a piece with a label can be pressed. */
  label?: string;
}

export interface View {
  pieces: Piece[];
  /** Lines and frames behind the pieces, as SVG in percent of the field. */
  lines?: string;
  /** How good the plan is, and how good it could be. */
  result: string;
}

/** Where a tall piece was pressed, from 0 at its foot to 1 at its top, or which arrow key was used on it. */
export type Press = { up: number } | { step: 1 | -1 };

export interface Puzzle {
  /** Width of the field divided by its height. */
  shape: number;
  task: Record<Lang, string>;
  /** Back to the beginning. */
  start: () => void;
  press: (id: string, how: Press) => void;
  /** Puts the best plan on the field. */
  solve: () => void;
  /** The words on the button that does so, if it is not a plan. */
  button?: Record<Lang, string>;
  view: (lang: Lang) => View;
}

const numbers = { en: 'en-GB', vi: 'vi-VN', de: 'de-DE' } satisfies Record<Lang, string>;
export const number = (value: number, lang: Lang, digits = 0) => value.toLocaleString(numbers[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const line = (x1: number, y1: number, x2: number, y2: number, kind = '') => `<path class="${kind}" d="M${x1} ${y1}L${x2} ${y2}"/>`;

export const words: Record<Lang, { first: string; best: string; again: string; note: string }> = {
  en: { first: 'Try it by hand first.', best: 'Show the best plan', again: 'Start again', note: 'A small invented example.' },
  vi: { first: 'Hãy tự thử trước.', best: 'Xem kế hoạch tốt nhất', again: 'Làm lại', note: 'Một ví dụ nhỏ, tự đặt ra.' },
  de: { first: 'Probieren Sie es erst selbst.', best: 'Besten Plan zeigen', again: 'Noch einmal', note: 'Ein kleines, erfundenes Beispiel.' },
};

export const style = ({ x, y, w, h }: Piece) => `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%${w === undefined ? '' : `;width:${w.toFixed(2)}%;height:${h!.toFixed(2)}%`}`;
export const looks = ({ w, kind, tone }: Piece) => ['piece', w === undefined && 'dot', kind, tone].filter(Boolean).join(' ');

/** The field as HTML. Only a drawing if `still`, otherwise with buttons. */
export function renderField(puzzle: Puzzle, lang: Lang, still = false) {
  const { pieces, lines = '' } = puzzle.view(lang);
  const piece = (each: Piece) => (each.label && !still
    ? `<button type="button" data-id="${each.id}" class="${looks(each)}" style="${style(each)}" aria-label="${each.label}">${each.text ?? ''}</button>`
    : `<span data-id="${each.id}" class="${looks(each)}" style="${style(each)}">${each.text ?? ''}</span>`);
  return `<div class="field"${still ? ' aria-hidden="true"' : ''} style="--shape:${puzzle.shape.toFixed(3)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${pieces.map(piece).join('')}</div>`;
}

/** The whole problem as HTML, as it looks before anything is pressed. */
export const renderPuzzle = (puzzle: Puzzle, lang: Lang) => `<p class="task"><b>${words[lang].first}</b> <span>${puzzle.task[lang]}</span></p>
${renderField(puzzle, lang)}
<p class="result" role="status">${puzzle.view(lang).result}</p>
<div class="keys"><button type="button" class="btn solid" data-do="solve">${puzzle.button?.[lang] ?? words[lang].best}</button><button type="button" class="btn line" data-do="start">${words[lang].again}</button><small>${words[lang].note}</small></div>`;
