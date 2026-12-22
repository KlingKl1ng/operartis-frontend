// Moves the drawing: the more of the form is filled in, the more of the line is in order.
import { byId } from '../site/dom';
import { DOTS, orderAt, placed, smooth, type Dot } from './sign';

const MOVE = 900;
/** How long the finished sign stands before it tangles. */
const HOLD = 800;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export interface Knot { show: (share: number) => void }

/** @param calm no movement: every state is there at once */
export function startKnot(calm: boolean): Knot {
  const svg = byId<SVGSVGElement>('knot');
  svg.innerHTML = `<path class="tangle"/><path class="order"/>${DOTS.map(({ x, y }) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9"/>`).join('')}`;
  const tangle = svg.querySelector('.tangle')!;
  const order = svg.querySelector('.order')!;
  let line: Dot[] = orderAt(1).map((dot) => DOTS[dot]);
  let share = 1;
  let running = 0;
  let opening = true;

  const draw = () => {
    const done = placed(share);
    // Both parts meet in the last dot that is in its place.
    order.setAttribute('d', smooth(line.slice(0, done)));
    tangle.setAttribute('d', done < line.length ? smooth(line.slice(Math.max(0, done - 1))) : '');
  };
  const show = (next: number) => {
    cancelAnimationFrame(running);
    const from = line;
    const to = orderAt(next).map((dot) => DOTS[dot]);
    share = next;
    svg.classList.toggle('sent', next === 1);
    if (calm) {
      line = to;
      return draw();
    }
    // The first time, the visitor sees the sign for a moment, unless something is filled in already.
    const begin = performance.now() + (opening && next === 0 ? HOLD : 0);
    opening = false;
    const step = (now: number) => {
      const t = ease(Math.min(1, Math.max(0, (now - begin) / MOVE)));
      line = to.map(({ x, y }, i) => ({ x: from[i].x + (x - from[i].x) * t, y: from[i].y + (y - from[i].y) * t }));
      draw();
      if (t < 1) running = requestAnimationFrame(step);
    };
    running = requestAnimationFrame(step);
  };
  draw();
  return { show };
}
