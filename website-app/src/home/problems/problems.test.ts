import { describe, expect, it, vi } from 'vitest';
import { createRandom } from '../../site/random';
import { createLoading } from './loading';
import { PIECES, type Piece, type Problem } from './problem';
import { createRoster } from './roster';
import { createRoutes } from './routes';
import { createStock } from './stock';
import { createTheatres } from './theatres';

const random = createRandom(11);
const problems: [string, Problem, number][] = [
  // the reading each search has to reach within its running time on screen
  ['stock', createStock(random), 8],
  ['routes', createRoutes(random), 35],
  ['loading', createLoading(random), 12],
  ['roster', createRoster(random, () => 'ELN'), 0],
  ['theatres', createTheatres(random), 0],
];

describe.each(problems)('%s', (key, problem, reach) => {
  it('starts badly and ends well', () => {
    problem.reset();
    const start = problem.reading();
    for (let attempt = 0; attempt < problem.rate * 250; attempt++) problem.improve();
    expect(problem.key).toBe(key);
    expect(start).toBeGreaterThan(problem.reading());
    expect(problem.reading()).toBeLessThanOrEqual(reach);
  });

  it('puts each of the pieces on the stage once', () => {
    const pieces = new Map<number, Piece>();
    const put = vi.fn((index: number, piece: Piece) => { pieces.set(index, piece); });
    problem.place(put);
    expect(put).toHaveBeenCalledTimes(PIECES);
    expect(pieces.size).toBe(PIECES);
    for (const piece of pieces.values()) {
      expect(piece.x).toBeGreaterThanOrEqual(0);
      expect(piece.x + piece.w).toBeLessThanOrEqual(1.12);
      expect(piece.y).toBeGreaterThanOrEqual(0);
      expect(piece.y + piece.h).toBeLessThanOrEqual(1);
    }
  });
});
