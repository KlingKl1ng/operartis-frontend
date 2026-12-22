// The vision: a small, a medium and a large plan, each put in order by the same method.
import { byId } from '../site/dom';
import { createRandom } from '../site/random';

export interface Block { length: number; before: { row: number; start: number }; after: { row: number; start: number } }

/** Jobs of random length: first four per row as they came in, with gaps, then the longest first on the row that is free earliest. */
export function createBoard(rows: number, seed: number): { blocks: Block[]; before: number; after: number } {
  const random = createRandom(seed);
  const ends = Array<number>(rows).fill(0);
  const blocks: Block[] = Array.from({ length: rows * 4 }, (_, index) => {
    const row = index % rows;
    const start = ends[row] + random.below(4);
    const length = 5 + random.below(11);
    ends[row] = start + length;
    return { length, before: { row, start }, after: { row: 0, start: 0 } };
  });
  const free = Array<number>(rows).fill(0);
  for (const block of [...blocks].sort((a, b) => b.length - a.length)) {
    const row = free.indexOf(Math.min(...free));
    block.after = { row, start: free[row] };
    free[row] += block.length;
  }
  return { blocks, before: Math.max(...ends), after: Math.max(...free) };
}

const WIDTH = 400;
const ROW = 22;
const GAP = 3;

/** @param calm no movement: the boards are in order from the start */
export function startBoards(calm: boolean) {
  const boards = [...byId('boards').querySelectorAll('svg')];
  boards.forEach((svg, index) => {
    const rows = Number(svg.dataset.rows);
    const { blocks, before } = createBoard(rows, 3 + index);
    const unit = WIDTH / before;
    svg.setAttribute('viewBox', `0 0 ${WIDTH} ${rows * ROW}`);
    svg.setAttribute('preserveAspectRatio', 'none'); // the rows of all three boards are equally high (see about.css)
    svg.style.setProperty('--rows', String(rows));
    svg.innerHTML = blocks.map(({ length, before: was, after }, i) => {
      const place = ({ row, start }: Block['after']) => `${(start * unit).toFixed(1)}px,${row * ROW}px`;
      return `<rect width="${(length * unit - GAP).toFixed(1)}" height="${ROW - GAP}" style="--was:${place(was)};--is:${place(after)};--late:${(i * 420) / blocks.length}ms"/>`;
    }).join('');
  });
  const order = () => byId('boards').classList.add('done');
  if (calm) return order();
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    setTimeout(order, 500);
  }, { threshold: 0.5 }).observe(byId('boards'));
}
