// The truck of the 3D picture: it stands where the drawing from the side has it, and never in the way of the goods.
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { cabLines, cabOf, FLOOR, trace, underOf } from '../domain/vehicle';
import type { Container } from '../domain/types';
import { truck } from '../testing/example';
import { buildTruck } from './truck';

const trailer = { ...truck, id: 'trailer136', kind: 'trailer', length_cm: 1362, height_cm: 270, axles: { kind: 'semi', kingpin_cm: 160, steer_share: 0.16, groups: [['steer', -120], ['drive', 220], ['trailer', 930]].map(([key, position_cm]) => ({ key, position_cm, tare_kg: 5000, limit_kg: 9000 })) } } as Container;
const sizes = [truck, trailer].flatMap((vehicle) => [120, 400, 730, 1362, 2000].flatMap((length_cm) => [60, 180, 270].flatMap((height_cm) => [false, true].map((reefer) => ({ ...vehicle, length_cm, height_cm, reefer })))));
const meshes = (group: THREE.Group) => group.children.filter((part): part is THREE.Mesh => part instanceof THREE.Mesh);
const boundsOf = (group: THREE.Group, names?: string[]) => { const box = new THREE.Box3(); for (const mesh of meshes(group)) if (!names || names.includes(mesh.name)) box.expandByObject(mesh); return box; };

describe('the outline of the cab', () => {
  test('a path becomes corners, with up as plus and curves in short pieces', () => {
    expect(trace('M0 -10H20v-5L0 -10Z')).toEqual([[[0, 10], [20, 10], [20, 15], [0, 10]]]);
    expect(trace('M0 0h5M10 0h5')).toHaveLength(2);
    const curve = trace('M0 0Q10 0 10 -10')[0];
    expect(curve[curve.length - 1]).toEqual([10, 10]);
  });
  test('the wheel arch bows up over the wheel, as in the drawing', () => {
    const cab = cabOf(trailer);
    for (const line of [cabLines(cab).arch, cabLines(cab).shell]) {
      const over = trace(line)[0].filter(([x, y]) => Math.abs(x - cab.axle) < 12 && y > 60 && y < 200).map(([, y]) => y);
      expect(over.length).toBeGreaterThan(2);
      for (const y of over) { expect(y).toBeGreaterThan(110); expect(y).toBeLessThan(140); }
    }
  });
});

describe('the truck in 3D', () => {
  test('its wheels stand on the road and its bumper is where the drawing has it', () => {
    for (const vehicle of [truck, trailer]) {
      const group = buildTruck(vehicle, true);
      expect(boundsOf(group).min.y).toBeCloseTo(-FLOOR / 100, 2);
      expect(boundsOf(group, ['cab']).min.x).toBeCloseTo(cabOf(vehicle).front / 100, 2);
      const { behind } = underOf(vehicle);
      expect(boundsOf(group, ['tyre']).max.x).toBeCloseTo((behind[behind.length - 1] + 50) / 100, 2);
    }
  });
  test('whatever the size, nothing stands in the load space and no corner is missing', () => {
    for (const vehicle of sizes) {
      const [l, w, h] = [vehicle.length_cm / 100, vehicle.width_cm / 100, vehicle.height_cm / 100];
      for (const mesh of meshes(buildTruck(vehicle, false))) {
        const at = mesh.geometry.getAttribute('position');
        let inside = 0;
        for (let n = 0; n < at.count; n += 1) {
          const [x, y, z] = [at.getX(n), at.getY(n), at.getZ(n)];
          if (!Number.isFinite(x + y + z)) throw new Error(`${mesh.name}: a corner without a place`);
          if (x > 0.001 && x < l - 0.001 && y > 0.001 && y < h && z > 0.001 && z < w - 0.001) inside += 1;
        }
        expect(inside, `${mesh.name} in ${vehicle.kind} ${vehicle.length_cm} × ${vehicle.height_cm}`).toBe(0);
      }
    }
  });
  test('it stays light: one mesh for each paint and few corners', () => {
    for (const vehicle of [truck, trailer]) {
      const parts = meshes(buildTruck({ ...vehicle, reefer: true }, true));
      expect(new Set(parts.map((mesh) => mesh.name)).size).toBe(parts.length);
      expect(parts.length).toBeLessThanOrEqual(9);
      const triangles = parts.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);
      expect(triangles).toBeGreaterThan(5000);
      expect(triangles).toBeLessThan(70000);
    }
  });
});
