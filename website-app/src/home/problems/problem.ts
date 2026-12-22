// The five problems of the opening animation. Each one starts with a poor plan, improves it step by step with a real
// search, and says where each of the same 84 pieces belongs, so one problem can turn into the next.

export type ProblemKey = 'routes' | 'roster' | 'loading' | 'theatres' | 'stock';

/** How many pieces every problem has. */
export const PIECES = 84;

/** All positions and sizes are parts of the stage: 0 to 1 from the left and from the top. */
export interface Point { x: number; y: number }

export interface Piece extends Point {
  w: number;
  h: number;
  /** 0 is white, 1 is red: waste or a broken rule. */
  red: number;
  /** How bright a white piece is. */
  light: number;
  shape: 'dot' | 'box' | 'cell' | 'bar';
  letter?: string;
}

/** What a problem can draw behind the pieces. */
export interface Backdrop {
  line: (x1: number, y1: number, x2: number, y2: number, light: number) => void;
  frame: (x: number, y: number, w: number, h: number, light: number) => void;
  waste: (x: number, y: number, w: number, h: number) => void;
  /** Part of a route; `red` is 1 for a needlessly long one. */
  leg: (from: Point, to: Point, red: number) => void;
  depot: (at: Point) => void;
}

export interface Problem {
  key: ProblemKey;
  /** Attempts per frame while the search runs. */
  rate: number;
  /** Starts again with a poor plan. */
  reset: () => void;
  /** Tries one change and keeps it if the plan gets better. */
  improve: () => void;
  /** The number shown in the corner. */
  reading: () => number;
  /** Where piece `index` belongs in the current plan. */
  place: (put: (index: number, piece: Piece) => void) => void;
  /** Lines behind the pieces; `position` is where a piece is on screen right now. */
  backdrop: (draw: Backdrop, position: (index: number) => Point) => void;
}

export const pieceNumbers = () => [...Array(PIECES).keys()];
