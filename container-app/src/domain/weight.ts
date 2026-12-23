// Where the weight lies: axle loads, the centre of gravity, and how much is allowed where.
import { millimetres } from './load';
import type { Container, Load, Settings } from './types';

/** As engine.axle_terms: load on a group = tare + W * (a + b * centre), centre in millimetres from the front wall. */
export function axleTerms(container: Container) {
  const axles = container.axles;
  if (!axles) return [];
  const groups = axles.groups;
  const front = (axles.kind === 'rigid' ? groups[0].position_cm : axles.kingpin_cm) * 10;
  const rear = groups[groups.length - 1].position_cm * 10;
  const span = rear - front;
  const forward: [number, number] = [rear / span, -1 / span];
  const backward: [number, number] = [-front / span, 1 / span];
  const steer = axles.steer_share;
  const shares = axles.kind === 'rigid' ? [forward, backward]
    : [[forward[0] * steer, forward[1] * steer], [forward[0] * (1 - steer), forward[1] * (1 - steer)], backward];
  return groups.map((group, index) => ({ key: group.key, tare: group.tare_kg, limit: group.limit_kg, a: shares[index][0], b: shares[index][1] }));
}

/**
 * The most payload allowed with its centre of gravity at a point along the length.
 * Vehicles with axles: the payload and every axle limit. Containers: the payload inside the band around the middle.
 */
export function limitAt(container: Container, settings: Settings, x: number): number {
  const length = millimetres(container).length_mm;
  const terms = axleTerms(container);
  let most = container.payload_kg;
  if (terms.length) {
    for (const term of terms) {
      const share = term.a + term.b * x;
      if (share > 1e-9) most = Math.min(most, Math.max(0, (term.limit - term.tare) / share));
    }
  } else if (Math.abs(x - length / 2) > (length * settings.centre_tolerance_pct) / 100 + 1e-6) {
    most = 0;
  }
  return most;
}

/** The limit at points from the front wall to the doors. */
export function payloadLimit(container: Container, settings: Settings, points = 241): Array<[number, number]> {
  const length = millimetres(container).length_mm;
  return Array.from({ length: points }, (_, k) => {
    const x = (length * k) / (points - 1);
    return [x, limitAt(container, settings, x)];
  });
}

/** An axle counts as over its limit only beyond a rounding error. */
export const isOver = (load: number, limit: number) => load / limit > 1.0001;
const NEAR = 0.95;
export const isNear = (load: number, limit: number) => load / limit > NEAR;

export type WeightState = 'within' | 'near' | 'over';
/** How the weight of a load stands against its limits; null where the rule is off. */
export function weightState(load: Load, settings: Settings): WeightState | null {
  if (!settings.weight_rules) return null;
  if (!load.weight_rules_met) return 'over';
  return load.stages.some((stage) => stage.axles.some((axle) => isNear(axle.load_kg, axle.limit_kg))) ? 'near' : 'within';
}

/** Departure first, then the load after each stop: the way the centre of gravity takes. */
export function weightPath(container: Container, settings: Settings, load: Load) {
  const hasAxles = Boolean(container.axles);
  // Axle limits hold after every stop; the band of a container is checked for the load at departure only, as the engine does.
  return load.stages.filter((stage) => stage.centre_mm !== null && stage.weight_kg > 0).map((stage, index) => ({
    after: stage.after_stop, x: stage.centre_mm as number, kg: stage.weight_kg,
    allowed: (!hasAxles && index > 0) || stage.weight_kg <= limitAt(container, settings, stage.centre_mm as number) + 0.5,
  }));
}

/** How far the centre of gravity lies beside the middle, in centimetres, seen from the doors: above zero to the left. */
export const besideMiddle = (load: Load, container: Container) => (load.centre_across_mm === null ? null : (load.centre_across_mm - container.width_cm * 5) / 10);
