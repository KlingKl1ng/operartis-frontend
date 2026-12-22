// The drawing beside the form: one line through the same dots, first tangled, at the end an @.
import { createRandom } from '../site/random';

export interface Dot { x: number; y: number }

const arc = (centre: Dot, rx: number, ry: number, from: number, to: number, steps: number): Dot[] =>
  Array.from({ length: steps }, (_, i) => {
    const angle = ((from + ((to - from) * i) / (steps - 1)) * Math.PI) / 180;
    return { x: centre.x + Math.cos(angle) * rx, y: centre.y + Math.sin(angle) * ry };
  });

/** The dots of an @ in the order in which it is written, around 0, about 100 wide on each side. */
export const DOTS: Dot[] = [
  ...arc({ x: 0, y: 2 }, 37, 42, 0, -342, 17), // the bowl of the a, once around
  { x: 37, y: -15 }, { x: 37, y: -44 }, { x: 37, y: -28 }, { x: 37, y: 14 }, { x: 42, y: 35 }, { x: 56, y: 43 }, { x: 73, y: 38 }, { x: 87, y: 24 }, { x: 95, y: 7 }, // up and down its stem, and out
  ...arc({ x: 0, y: 0 }, 97, 97, -9, -302, 24), // around everything
];

/** All dots in a random order, always the same one. */
const TANGLED = createRandom(23).shuffle(DOTS.map((_, i) => i));

/** How many dots are in their place when this share of the way is done. */
export const placed = (share: number) => Math.round(share * DOTS.length);

/** The order in which the line visits the dots: the first ones as in the @, the others still tangled. */
export function orderAt(share: number): number[] {
  const done = placed(share);
  return [...DOTS.keys()].slice(0, done).concat(TANGLED.filter((dot) => dot >= done));
}

/** A smooth line through points (Catmull and Rom), as the path of an SVG. */
export function smooth(points: Dot[]): string {
  if (points.length < 2) return '';
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  const write = ({ x, y }: Dot) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return points.slice(1).reduce((path, end, i) => {
    const [before, start, after] = [at(i - 1), at(i), at(i + 2)];
    const first = { x: start.x + (end.x - before.x) / 6, y: start.y + (end.y - before.y) / 6 };
    const second = { x: end.x - (after.x - start.x) / 6, y: end.y - (after.y - start.y) / 6 };
    return `${path}C${write(first)} ${write(second)} ${write(end)}`;
  }, `M${write(points[0])}`);
}
