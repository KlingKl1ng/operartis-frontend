// The measures of a container or truck around its load space, for the drawings from the side and for the 3D picture.
// Everything is in centimetres. Along the vehicle 0 is the front wall of the load space, minus is towards the cab.
import type { Container } from './types';

export const place = (container: Container, key: string, usual: number) => container.axles?.groups.find((axle) => axle.key === key)?.position_cm ?? usual;

/** Places between two ends, about one step apart and evenly spread. */
export const even = (from: number, to: number, step: number) => { const parts = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: parts - 1 }, (_, n) => Math.round((from + ((n + 1) * (to - from)) / parts) * 10) / 10); };

/** The load floor stands this high over the road. */
export const FLOOR = 121;
/** Usual European cabs: where the front axle stands behind the bumper, the gap to the load space, the roof over the road. */
const CABS = { trailer: { axle: 140, gap: 36, roof: 322, spoiler: 56 }, truck: { axle: 128, gap: 16, roof: 282, spoiler: 0 } };

export interface Cab { axle: number; gap: number; roof: number; spoiler: number; front: number; deep: number }

export function cabOf(container: Container): Cab {
  const semi = container.kind === 'trailer';
  const cab = semi ? CABS.trailer : CABS.truck;
  const front = (semi ? place(container, 'steer', -120) : place(container, 'front', -110)) - cab.axle;
  // The air deflector ends below the roof of the body, and a low body needs none.
  const spoiler = Math.min(cab.spoiler, container.height_cm + FLOOR - 10 - cab.roof);
  return { ...cab, front, deep: -cab.gap - front, spoiler: spoiler > 14 ? spoiler : 0 };
}

/** What carries the load space. Axles stay where the data has them, so a short body may end before its frame. */
export function underOf(container: Container) {
  const long = container.length_cm;
  const semi = container.kind === 'trailer';
  const front = semi ? place(container, 'steer', -120) : place(container, 'front', -110);
  const last = place(container, 'trailer', long * 0.7);
  const drive = semi ? place(container, 'drive', 220) : place(container, 'rear', long * 0.62);
  /** The wheels under the load space: three trailer axles, or the driven one of a truck. */
  const behind = semi ? [last - 131, last, last + 131] : [drive];
  const leg = (container.axles?.kingpin_cm || 160) + 232;
  return {
    semi, front, drive, behind, leg,
    end: Math.max(long, behind[behind.length - 1] + 70),
    guard: { from: semi ? leg + 54 : 126, to: behind[0] - 78 },
    tank: semi ? { x: -40, y: -94, width: 168, height: 58 } : { x: 8, y: -88, width: 96, height: 52 },
  };
}

/** How far down the front wall the cooling unit hangs: over a low cab, behind a high one. 0 where there is no room. */
export function coolerOf(container: Container) {
  if (!container.reefer || container.kind === 'container') return 0;
  const high = Math.min(150, container.kind === 'trailer' ? container.height_cm - 30 : container.height_cm + FLOOR - cabOf(container).roof - 14);
  return high > 30 ? high : 0;
}

/** The lines of a cab over the engine, as SVG paths. It begins at 0, the road is at 0 and up is negative. */
export function cabLines({ axle, deep, roof, spoiler }: Cab) {
  const [from, to] = [axle - 60, axle + 58]; // the wheel arch
  const sill = roof - 128; // the lower edge of the side window
  return {
    arch: `M${from} -40V-52A60 60 0 0 1 ${to} -88V-60Z`,
    spoiler: spoiler > 0 ? `M62 ${-roof + 6}Q100 ${-roof - spoiler * 0.75} ${deep - 6} ${-roof - spoiler}Q${deep} ${-roof - spoiler} ${deep} ${-roof - spoiler + 6}V${-roof + 6}Z` : '',
    shell: `M5 -30Q0 -34 0 -46L1 -138Q2 -150 5 -160L27 ${38 - roof}Q33 ${14 - roof} 58 ${7 - roof}Q90 ${-roof} 120 ${-roof}H${deep - 5}Q${deep} ${-roof} ${deep} ${5 - roof}V-88H${to}A60 60 0 0 0 ${from} -52L${from - 3} -30Z`,
    screen: `M6 -163L27.5 ${40 - roof}L35 ${42 - roof}L17 -160Z`,
    window: `M${35 + (sill - 154) * 0.13} ${-sill}L51 ${50 - roof}Q53 ${44 - roof} 59 ${44 - roof}H115Q119 ${44 - roof} 119 ${48 - roof}V${-sill - 16}Q119 ${-sill - 12} 115 ${-sill - 12}H72Q64 ${-sill - 12} 58 ${-sill - 6}Q52 ${-sill} 46 ${-sill}Z`,
    seams: `M26 -88V-158L45 ${44 - roof}Q48 ${36 - roof} 56 ${36 - roof}H121Q126 ${36 - roof} 126 ${41 - roof}V-114M138 -150H${deep - 10}M2 -118H26M126 -118H${deep}`,
    steps: `M33 -81H${from - 8}v8H33zM33 -55H${from - 6}v8H33z`,
  };
}

/** The corners of such a path, one list for each line in it, curves cut into short pieces and up now positive. */
export function trace(path: string): Array<Array<[number, number]>> {
  const lines: Array<Array<[number, number]>> = [];
  let [x, y] = [0, 0];
  const go = (toX: number, toY: number) => { [x, y] = [toX, toY]; lines[lines.length - 1].push([x, -y]); };
  for (const [, letter, rest] of path.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (rest.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (letter === 'M') { lines.push([]); go(n[0], n[1]); }
    else if (letter === 'L') go(n[0], n[1]);
    else if (letter === 'H' || letter === 'h') go(letter === 'h' ? x + n[0] : n[0], y);
    else if (letter === 'V' || letter === 'v') go(x, letter === 'v' ? y + n[0] : n[0]);
    else if (letter === 'Q') {
      const [x0, y0] = [x, y];
      for (let i = 1; i <= 8; i += 1) { const s = i / 8; go((1 - s) ** 2 * x0 + 2 * s * (1 - s) * n[0] + s * s * n[2], (1 - s) ** 2 * y0 + 2 * s * (1 - s) * n[1] + s * s * n[3]); }
    } else if (letter === 'A') {
      // A part of a circle, the shorter way round. One too small for its ends grows, as in SVG.
      const [x0, y0, x1, y1] = [x, y, n[5], n[6]];
      const [dx, dy] = [x1 - x0, y1 - y0];
      const apart = Math.hypot(dx, dy);
      const radius = Math.max(n[0], apart / 2);
      const off = (Math.sqrt(Math.max(0, radius ** 2 - (apart / 2) ** 2)) / apart) * (n[4] ? 1 : -1);
      const [cx, cy] = [(x0 + x1) / 2 - dy * off, (y0 + y1) / 2 + dx * off];
      const start = Math.atan2(y0 - cy, x0 - cx);
      let turn = Math.atan2(y1 - cy, x1 - cx) - start;
      if (n[4] && turn < 0) turn += 2 * Math.PI;
      if (!n[4] && turn > 0) turn -= 2 * Math.PI;
      for (let i = 1; i <= 24; i += 1) go(cx + radius * Math.cos(start + (turn * i) / 24), cy + radius * Math.sin(start + (turn * i) / 24));
    }
  }
  return lines;
}
