// The truck under and in front of the load space, built from the same lines as the drawing from the side.
// The scene is in metres: x along the vehicle, y up from the load floor, z across, from one side wall to the other.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Container } from '../domain/types';
import { cabLines, cabOf, coolerOf, FLOOR, trace, underOf, type Cab } from '../domain/vehicle';

/** Greys only: colour belongs to the goods. */
const PAINTS = {
  light: { cab: '#d3d8db', trim: '#5f666b', glass: '#30363a', steel: '#666d72', part: '#9aa1a5', dark: '#24282b', tyre: '#1f2326', rim: '#c6cccf', lamp: '#ffffff', seam: '#7b8387' },
  dark: { cab: '#aab1b5', trim: '#474e53', glass: '#15181a', steel: '#5d646a', part: '#868e93', dark: '#1a1d20', tyre: '#131517', rim: '#b4bbbf', lamp: '#f1f3f4', seam: '#4f565b' },
};
type Paint = Exclude<keyof typeof PAINTS.light, 'seam'>;
const SHINE: Record<Paint, THREE.MeshStandardMaterialParameters> = {
  cab: { roughness: 0.5, metalness: 0.1 }, trim: { roughness: 0.8 }, glass: { roughness: 0.18, metalness: 0.35 }, steel: { roughness: 0.75, metalness: 0.15 }, part: { roughness: 0.55, metalness: 0.25 },
  dark: { roughness: 0.95 }, tyre: { roughness: 0.92 }, rim: { roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide }, lamp: { roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.18 },
};

type Three = [number, number, number];

/** Collects shapes by their paint, so that the whole truck is drawn as a handful of meshes. */
class Parts {
  private readonly shapes = new Map<Paint, THREE.BufferGeometry[]>();
  add(paint: Paint, shape: THREE.BufferGeometry, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]) {
    const own = shape.index ? shape.toNonIndexed() : shape;
    if (own !== shape) shape.dispose();
    own.deleteAttribute('uv');
    own.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));
    this.shapes.set(paint, [...(this.shapes.get(paint) ?? []), own]);
  }
  /** A box between two corners, with soft edges where `soft` is given. */
  box(paint: Paint, from: Three, to: Three, soft = 0) {
    const size = to.map((end, n) => Math.abs(end - from[n])) as Three;
    const shape = soft ? new RoundedBoxGeometry(...size, 3, Math.min(soft, ...size.map((side) => side / 2.01))) : new THREE.BoxGeometry(...size);
    this.add(paint, shape, to.map((end, n) => (end + from[n]) / 2) as Three);
  }
  into(group: THREE.Group, dark: boolean) {
    for (const [paint, shapes] of this.shapes) {
      const mesh = new THREE.Mesh(mergeGeometries(shapes), new THREE.MeshStandardMaterial({ color: PAINTS[dark ? 'dark' : 'light'][paint], ...SHINE[paint] }));
      for (const shape of shapes) shape.dispose();
      mesh.name = paint;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
}

/** A height over the road in centimetres, as a height in the scene. */
const up = (cm: number) => (cm - FLOOR) / 100;

/** A line from the side, pulled across from `z0` to `z1`. `soft` rounds its edges; the outline itself keeps its size. */
function pull(line: Array<[number, number]>, front: number, z0: number, z1: number, soft = 0) {
  const shape = new THREE.Shape(line.map(([x, y]) => new THREE.Vector2((front + x) / 100, up(y))));
  const made = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * soft, steps: 1, bevelEnabled: soft > 0, bevelThickness: soft, bevelSize: soft * 0.8, bevelOffset: -soft * 0.8, bevelSegments: 4 });
  made.translate(0, 0, z0 + soft);
  const smooth = toCreasedNormals(made, 0.6);
  if (smooth !== made) made.dispose();
  return smooth;
}

const TYRE: Array<[number, number]> = [[0.29, -0.14], [0.34, -0.15], [0.43, -0.15], [0.475, -0.135], [0.495, -0.11], [0.5, -0.09], [0.5, -0.05], [0.487, -0.045], [0.487, -0.03], [0.5, -0.025], [0.5, 0.025], [0.487, 0.03], [0.487, 0.045], [0.5, 0.05], [0.5, 0.09], [0.495, 0.11], [0.475, 0.135], [0.43, 0.15], [0.34, 0.15], [0.29, 0.14]];
const FACE: Array<[number, number]> = [[0, 0.165], [0.06, 0.165], [0.085, 0.15], [0.092, 0.085], [0.2, 0.075], [0.232, 0.05], [0.25, 0.055], [0.275, 0.125], [0.297, 0.145]];
const HOLLOW: Array<[number, number]> = [[0, 0.09], [0.085, 0.09], [0.105, 0.07], [0.112, -0.03], [0.2, -0.045], [0.235, -0.03], [0.262, 0.1], [0.28, 0.135], [0.297, 0.145]];
const round = (line: Array<[number, number]>) => new THREE.LatheGeometry(line.map(([far, across]) => new THREE.Vector2(far, across)), 44);

/** The two wheels of an axle with the beam between them. A driven axle has two tyres on each side and a hollow face. */
function axle(parts: Parts, x: number, wide: number, driven: boolean) {
  const y = up(50);
  for (const side of [-1, 1]) {
    const turn: Three = [(side * Math.PI) / 2, 0, 0];
    const z = side < 0 ? 0.17 : wide - 0.17;
    parts.add('tyre', round(TYRE), [x, y, z], turn);
    parts.add('rim', round(driven ? HOLLOW : FACE), [x, y, z], turn);
    // The brake drum closes the rim from the inside.
    parts.add('dark', new THREE.CylinderGeometry(0.285, 0.285, 0.08, 28), [x, y, z - side * 0.1], turn);
    if (driven) parts.add('tyre', round(TYRE), [x, y, z - side * 0.33], turn);
    if (!driven) {
      for (let n = 0; n < 10; n += 1) {
        const around = (n * Math.PI) / 5;
        parts.add('steel', new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), [x + 0.165 * Math.cos(around), y + 0.165 * Math.sin(around), z + side * 0.09], turn);
      }
    }
  }
  parts.add('steel', new THREE.CylinderGeometry(0.07, 0.07, wide - 0.5, 14), [x, y, wide / 2], [Math.PI / 2, 0, 0]);
}

/** A curved sheet over a wheel. */
function mudguard(parts: Parts, x: number, z0: number, z1: number) {
  const arc = (radius: number, back: boolean) => Array.from({ length: 19 }, (_, n) => { const at = Math.PI * (0.06 + (0.88 * (back ? 18 - n : n)) / 18); return [x * 100 + radius * Math.cos(at), 52 + radius * Math.sin(at)] as [number, number]; });
  parts.add('trim', pull([...arc(60, false), ...arc(57, true)], 0, z0, z1));
}

function buildCab(parts: Parts, cab: Cab, wide: number) {
  const lines = cabLines(cab);
  const { front, deep, roof, axle: wheel } = cab;
  const [z0, z1] = [0.01, wide - 0.01];
  const x = (cm: number) => (front + cm) / 100;
  parts.add('cab', pull(trace(lines.shell)[0], front, z0, z1, 0.09));
  if (lines.spoiler) parts.add('cab', pull(trace(lines.spoiler)[0], front, z0 + 0.1, z1 - 0.1, 0.07));
  // Behind the arches: the engine, so nobody looks through.
  parts.box('dark', [x(24), up(46), 0.42], [x(deep - 8), up(120), wide - 0.42]);

  // Windscreen, on the slope of the front, and the visor over it.
  const [low, high] = [[4.6, 164], [26, roof - 42]];
  const slope = Math.atan2(high[1] - low[1], high[0] - low[0]);
  const long = Math.hypot(high[0] - low[0], high[1] - low[1]) / 100;
  parts.add('glass', new RoundedBoxGeometry(long, 0.05, wide - 0.3, 3, 0.02), [x((low[0] + high[0]) / 2), up((low[1] + high[1]) / 2), wide / 2], [0, 0, slope]);
  parts.add('trim', new RoundedBoxGeometry(0.2, 0.03, wide - 0.34, 2, 0.012), [x(17), up(roof - 41), wide / 2], [0, 0, 0.42]);
  // Grille, bumper and lights.
  parts.box('dark', [x(-1.2), up(94), wide * 0.2], [x(6), up(146), wide * 0.8], 0.02);
  for (let n = 0; n < 4; n += 1) parts.box('part', [x(-2.6), up(100 + n * 11.5), wide * 0.22], [x(4), up(104.5 + n * 11.5), wide * 0.78], 0.012);
  parts.box('dark', [x(-1), up(40), wide * 0.26], [x(6), up(58), wide * 0.74], 0.02);
  for (const side of [0, 1]) {
    const z = (from: number) => (side ? wide - from : from);
    parts.box('lamp', [x(-0.8), up(65), z(0.075)], [x(16), up(82), z(0.5)], 0.05);
    parts.box('part', [x(-0.8), up(44), z(0.16)], [x(8), up(54), z(0.4)], 0.03);
  }

  // Both flanks: window, seams, handle, steps and mirror.
  const seams: number[] = [];
  for (const side of [0, 1]) {
    const face = side ? z1 : z0;
    const out = side ? 1 : -1;
    const [near, far] = [face - out * 0.02, face + out * 0.006].sort((a, b) => a - b);
    parts.add('glass', pull(trace(lines.window)[0], front, near, far));
    for (const step of trace(lines.steps)) parts.add('dark', pull(step, front, near, far));
    parts.box('trim', [x(103), up(146), face - out * 0.01], [x(116), up(149.5), face + out * 0.03], 0.012);
    for (const line of trace(lines.seams)) for (let n = 1; n < line.length; n += 1) for (const [px, py] of [line[n - 1], line[n]]) seams.push(x(Math.max(px, 8)), up(py), face + out * 0.004);
    parts.box('trim', [x(12), up(roof - 106), face + out * 0.1], [x(25), up(roof - 56), face + out * 0.32], 0.045);
    for (const h of [roof - 61, roof - 101]) parts.box('trim', [x(20), up(h - 1.5), face - out * 0.05], [x(24), up(h + 1.5), face + out * 0.14]);
  }
  axle(parts, x(wheel), wide, false);
  return seams;
}

function buildUnder(parts: Parts, container: Container, wide: number) {
  const { semi, front, drive, behind, leg, end, guard, tank } = underOf(container);
  const long = container.length_cm / 100;
  const x = (cm: number) => cm / 100;
  const middle = wide / 2;
  const beams = (path: string, apart: number, thick: number) => { for (const z of [middle - apart, middle + apart]) parts.add('steel', pull(trace(path)[0], 0, z - thick / 2, z + thick / 2)); };
  if (semi) {
    beams(`M${front} -100H${drive + 98}L${drive + 92} -80H${front}Z`, 0.4, 0.09);
    beams(leg + 60 < end ? `M18 -116H${end}V-87H${leg - 20}L${leg - 62} -102H18Z` : `M18 -116H${end}V-102H18Z`, 0.56, 0.12);
    parts.box('part', [x(drive - 88), up(100), middle - 0.45], [x(drive + 48), up(113), middle + 0.45], 0.03);
    if (leg + 60 < behind[0]) {
      for (const z of [middle - 0.75, middle + 0.75]) {
        parts.box('part', [x(leg - 5), up(23), z - 0.05], [x(leg + 5), up(114), z + 0.05]);
        parts.box('part', [x(leg - 14), up(19), z - 0.11], [x(leg + 14), up(24), z + 0.11]);
      }
      parts.box('steel', [x(leg - 3), up(60), middle - 0.75], [x(leg + 3), up(66), middle + 0.75]);
    }
  } else {
    beams(`M${front} -104H${end - 14}V-84H${front}Z`, 0.4, 0.09);
  }
  // Cross members, and the rail around the load floor.
  for (let at = semi ? 60 : 30; at < Math.min(end, long * 100) - 20; at += 110) parts.box('steel', [x(at), up(106), 0.06], [x(at + 7), up(113), wide - 0.06]);
  for (const [z0, z1] of [[-0.03, 0.03], [wide - 0.03, wide + 0.03]]) parts.box('part', [-0.03, up(104), z0], [long + 0.03, up(120), z1]);
  for (const at of [-0.03, long - 0.02]) parts.box('part', [at, up(104), 0], [at + 0.05, up(120), wide]);

  for (const side of [0, 1]) {
    const z = (from: number) => (side ? wide - from : from);
    // Tank on both sides, with its straps.
    parts.box('part', [x(tank.x), up(-tank.y - tank.height), z(0.06)], [x(tank.x + tank.width), up(-tank.y), z(0.66)], 0.09);
    for (const part of [0.24, 0.76]) { const at = tank.x + tank.width * part; parts.box('steel', [x(at - 3), up(-tank.y - tank.height - 0.8), z(0.052)], [x(at + 3), up(-tank.y + 0.8), z(0.668)], 0.09); }
    if (guard.to - guard.from > 60) {
      for (const h of [44, 70]) parts.box('part', [x(guard.from), up(h), z(0.04)], [x(guard.to), up(h + 9), z(0.075)], 0.012);
      for (const at of [guard.from + 22, ...(guard.to - guard.from > 220 ? [(guard.from + guard.to) / 2] : []), guard.to - 22]) parts.box('steel', [x(at - 2.5), up(43), z(0.075)], [x(at + 2.5), up(106), z(0.12)]);
    }
    const sheet = (at: number, deep: number) => { const [a, b] = [z(0.01), z(deep)].sort((m, n) => m - n); mudguard(parts, x(at), a, b); };
    for (const at of behind) sheet(at, semi ? 0.36 : 0.7);
    if (semi) sheet(drive, 0.7);
    parts.box('trim', [x(end - 7), up(70), z(0.12)], [x(end + 1), up(84), z(0.52)], 0.02);
    parts.box('steel', [x(end - 22), up(46), z(0.62)], [x(end - 16), up(100), z(0.7)]);
  }
  parts.box('part', [x(end - 24), up(41), 0.06], [x(end - 12), up(52), wide - 0.06], 0.015);
  if (semi) axle(parts, x(drive), wide, true);
  for (const at of behind) axle(parts, x(at), wide, !semi);
}

/** Everything of a truck except the walls around the goods. */
export function buildTruck(container: Container, dark: boolean): THREE.Group {
  const group = new THREE.Group();
  const parts = new Parts();
  const wide = container.width_cm / 100;
  const seams = buildCab(parts, cabOf(container), wide);
  buildUnder(parts, container, wide);
  const cooler = coolerOf(container);
  if (cooler > 0) {
    const top = container.height_cm / 100;
    parts.box('part', [-0.31, top - cooler / 100, wide * 0.12], [-0.05, top - 0.06, wide * 0.88], 0.07);
    parts.box('dark', [-0.32, top - cooler / 100 + 0.1, wide * 0.3], [-0.2, top - 0.16, wide * 0.7], 0.03);
  }
  parts.into(group, dark);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(seams, 3));
  group.add(new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: PAINTS[dark ? 'dark' : 'light'].seam })));
  return group;
}
