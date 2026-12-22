// Draws the opening animation: 84 pieces that glide to wherever the current problem wants them.
import type { Backdrop, Piece, Point, Problem } from './problems/problem';
import { PIECES } from './problems/problem';

type Colour = readonly [number, number, number];
const WHITE: Colour = [255, 255, 255];
const RED: Colour = [255, 74, 48];
const INK: Colour = [19, 21, 23];
const blend = (from: Colour, to: Colour, part: number): Colour => [0, 1, 2].map((i) => Math.round(from[i] + (to[i] - from[i]) * part)) as unknown as Colour;
const css = ([r, g, b]: Colour, alpha = 1) => `rgba(${r},${g},${b},${alpha})`;

/** A piece on its way: `dot` runs from 0 (a box) to 1 (a round stop). */
interface Moving extends Omit<Piece, 'letter'> { dot: number; letter: string }
const MOVES = ['x', 'y', 'w', 'h', 'red', 'light', 'dot'] as const;
const resting = (): Moving => ({ x: 0.5, y: 0.5, w: 0, h: 0, red: 0, light: 1, dot: 0, shape: 'box', letter: '' });

export interface Stage {
  measure: () => void;
  /** Gives every piece its new goal. */
  aim: (problem: Problem) => void;
  /** Moves the pieces towards their goals; 1 puts them there at once. */
  settle: (part: number) => void;
  /** `backdrop` fades the lines behind the pieces in, from 0 to 1. */
  draw: (problem: Problem, backdrop: number) => void;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const pen = canvas.getContext('2d')!;
  const pieces = Array.from({ length: PIECES }, resting);
  const goals = Array.from({ length: PIECES }, resting);
  const canvasSize = { w: 0, h: 0 };
  let area = { x: 0, y: 0, w: 1, h: 1 };

  const across = (x: number) => area.x + x * area.w;
  const down = (y: number) => area.y + y * area.h;
  const stroke = (from: Point, to: Point, colour: string, width: number) => {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(across(from.x), down(from.y));
    pen.lineTo(across(to.x), down(to.y));
    pen.stroke();
  };
  const backdrop: Backdrop = {
    line: (x1, y1, x2, y2, light) => stroke({ x: x1, y: y1 }, { x: x2, y: y2 }, css(WHITE, light), 1),
    leg: (from, to, red) => stroke(from, to, css(blend(WHITE, RED, red), 0.55 + 0.4 * (1 - red)), 2.2),
    frame(x, y, w, h, light) {
      pen.strokeStyle = css(WHITE, light);
      pen.lineWidth = 1;
      pen.strokeRect(across(x), down(y), w * area.w, h * area.h);
    },
    waste(x, y, w, h) {
      pen.fillStyle = css(RED);
      pen.fillRect(across(x), down(y), w * area.w, h * area.h);
    },
    depot(at) {
      pen.fillStyle = css(INK);
      pen.strokeStyle = css(WHITE);
      pen.lineWidth = 3;
      pen.beginPath();
      pen.rect(across(at.x) - 10, down(at.y) - 10, 20, 20);
      pen.fill();
      pen.stroke();
    },
  };

  const drawPiece = (piece: Moving) => {
    const x = across(piece.x);
    const y = down(piece.y);
    const w = piece.w * area.w;
    const h = piece.h * area.h;
    const strength = piece.light + (1 - piece.light) * piece.red; // red is always at full strength
    pen.fillStyle = css(blend(INK, blend(WHITE, RED, piece.red), strength));
    if (piece.dot > 0.02) {
      pen.globalAlpha = Math.min(1, piece.dot * 1.2);
      pen.beginPath();
      pen.arc(x, y, 5.2 * piece.dot, 0, 7);
      pen.fill();
      pen.globalAlpha = 1;
    }
    if (w <= 0.6 || h <= 0.4) return;
    pen.fillRect(x, y, w, h);
    if (piece.shape === 'box' && w > 5) {
      pen.strokeStyle = css(INK);
      pen.lineWidth = 1.4;
      pen.strokeRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8);
    }
    if (piece.letter && w > 17 && piece.dot < 0.2) {
      pen.fillStyle = css(piece.light < 0.5 && piece.red < 0.5 ? WHITE : INK);
      pen.font = `600 ${Math.min(17, h * 0.55)}px Archivo,sans-serif`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.globalAlpha = Math.max(0, 1 - piece.dot * 5);
      pen.fillText(piece.letter, x + w / 2, y + h / 2 + 1);
      pen.globalAlpha = 1;
    }
  };

  return {
    measure() {
      const { width, height } = canvas.getBoundingClientRect();
      const density = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = width * density;
      canvas.height = height * density;
      pen.setTransform(density, 0, 0, density, 0, 0);
      canvasSize.w = width;
      canvasSize.h = height;
      const margin = Math.max(width * 0.04, 18);
      area = window.innerWidth > 1000 // beside the headline, or above it (see home.css)
        ? { x: width * 0.455, y: 190, w: width * 0.505, h: height - 190 - 116 }
        : { x: margin, y: 72, w: width - 2 * margin, h: height - 90 };
    },
    aim(problem) {
      problem.place((index, piece) => Object.assign(goals[index], { letter: '', ...piece, dot: piece.shape === 'dot' ? 1 : 0 }));
    },
    settle(part) {
      pieces.forEach((piece, index) => {
        const goal = goals[index];
        for (const value of MOVES) piece[value] += (goal[value] - piece[value]) * part;
        piece.shape = goal.shape;
        piece.letter = goal.letter;
      });
    },
    draw(problem, light) {
      pen.clearRect(0, 0, canvasSize.w, canvasSize.h);
      pen.globalAlpha = light;
      problem.backdrop(backdrop, (index) => pieces[index]);
      pen.globalAlpha = 1;
      pieces.forEach(drawPiece);
    },
  };
}
