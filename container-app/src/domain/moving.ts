// Moving boxes by hand. The page works out where a box comes to rest; whether the load keeps every rule is for the server to say.
import type { Size } from './load';
import type { BoxPlace, Item, Settings } from './types';

/** Sizes a box may take on the floor of the container, as the engine allows them. */
export function turns(item: Item): Array<[number, number, number]> {
  const [l, w, h] = [item.length_cm, item.width_cm, item.height_cm].map((side) => Math.ceil(side * 10 - 1e-6));
  const all: Array<[number, number, number]> = item.rotation === 'none' ? [[l, w, h]] : item.rotation === 'upright' ? [[l, w, h], [w, l, h]]
    : [[l, w, h], [w, l, h], [l, h, w], [h, l, w], [w, h, l], [h, w, l]];
  return all.filter((size, index) => all.findIndex((other) => other.join() === size.join()) === index);
}

/** Whether a box stands in this one of its positions. */
export const sameTurn = (way: [number, number, number], box: Pick<BoxPlace, 'l' | 'w' | 'h'>) => way[0] === box.l && way[1] === box.w && way[2] === box.h;

const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;

/** Height at which a box with this footprint comes to rest: the top of the highest box below it. */
export function restingHeight(boxes: BoxPlace[], x: number, y: number, l: number, w: number, skip = -1): number {
  let top = 0;
  boxes.forEach((box, index) => {
    if (index !== skip && overlaps(x, x + l, box.x, box.x + box.l) && overlaps(y, y + w, box.y, box.y + box.w)) top = Math.max(top, box.z + box.h);
  });
  return top;
}

/** The box moved to (x, y), or turned, and set down on what is below it; it stays inside the walls. */
export function moved(boxes: BoxPlace[], index: number, size: Size, change: { dx?: number; dy?: number; turn?: [number, number, number] }): BoxPlace {
  const box = boxes[index];
  const [l, w, h] = change.turn ?? [box.l, box.w, box.h];
  const x = Math.max(0, Math.min(size.length_mm - l, box.x + (change.dx ?? 0)));
  const y = Math.max(0, Math.min(size.width_mm - w, box.y + (change.dy ?? 0)));
  return { ...box, x, y, l, w, h, z: restingHeight(boxes, x, y, l, w, index) };
}

/**
 * A place for one more box: on the floor or fully on boxes of one height, inside the container, touching nothing.
 * The lowest place wins, then the one nearest the doors, where goods for the first stop stand.
 */
export function freeSpot(
  boxes: BoxPlace[], item: Item, size: Size, allowed: (spot: BoxPlace) => boolean = () => true,
): BoxPlace | null {
  const xs = [...new Set([0, ...boxes.map((box) => box.x + box.l)])];
  const ys = [...new Set([0, ...boxes.map((box) => box.y + box.w)])];
  let best: BoxPlace | null = null;
  for (const [l, w, h] of turns(item)) {
    const candidatesX = [...xs, size.length_mm - l];
    const candidatesY = [...ys, size.width_mm - w];
    for (const x of candidatesX) {
      if (x < 0 || x + l > size.length_mm) continue;
      for (const y of candidatesY) {
        if (y < 0 || y + w > size.width_mm) continue;
        const z = restingHeight(boxes, x, y, l, w);
        if (z + h > size.height_mm || (best && (z > best.z || (z === best.z && x <= best.x)))) continue;
        let held = z === 0 ? l * w : 0;
        if (z > 0) {
          for (const box of boxes) {
            if (box.z + box.h !== z) continue;
            held += Math.max(0, Math.min(x + l, box.x + box.l) - Math.max(x, box.x)) * Math.max(0, Math.min(y + w, box.y + box.w) - Math.max(y, box.y));
          }
        }
        if (held !== l * w) continue;
        const place: BoxPlace = { item_id: item.id, x, y, z, l, w, h };
        if (allowed(place)) best = place;
      }
    }
  }
  return best;
}

/**
 * Whether a new box may stand at a spot, by the rules the verifier checks between two boxes:
 * no box below it that takes less weight on top, and the order of the stops at the doors.
 * The weight carried through a whole stack is left to the check on the server.
 */
export function spotRules(boxes: BoxPlace[], items: Map<string, Item>, settings: Settings) {
  return (spot: BoxPlace) => {
    const me = items.get(spot.item_id);
    if (!me) return false;
    let later = 0;
    for (const box of boxes) {
      const other = items.get(box.item_id);
      if (!other) continue;
      const alongX = overlaps(spot.x, spot.x + spot.l, box.x, box.x + box.l);
      const alongY = overlaps(spot.y, spot.y + spot.w, box.y, box.y + box.w);
      const alongZ = overlaps(spot.z, spot.z + spot.h, box.z, box.z + box.h);
      if (box.z + box.h === spot.z && alongX && alongY && other.max_top_kg !== null && other.max_top_kg < me.weight_kg) return false;
      if (!settings.unloading_order) continue;
      if (other.stop < me.stop) {
        // Goods of an earlier stop must come out first: nothing of this one between them and the doors, or on top of them.
        if (alongY && ((alongZ && spot.x >= box.x + box.l) || (spot.z >= box.z + box.h && alongX))) return false;
      } else if (other.stop > me.stop) {
        later = Math.max(later, box.x + box.l);
        if (alongY && alongZ && box.x >= spot.x + spot.l) return false;
      }
    }
    return !settings.unloading_order || spot.x + spot.l >= later - settings.reach_cm * 10;
  };
}

/** Units of each enabled item that are on no container of the draft. */
export function notLoaded(items: Item[], loads: BoxPlace[][]): Array<{ item: Item; quantity: number }> {
  const count = new Map<string, number>();
  for (const box of loads.flat()) count.set(box.item_id, (count.get(box.item_id) || 0) + 1);
  return items.filter((item) => item.enabled && item.quantity > (count.get(item.id) || 0)).map((item) => ({ item, quantity: item.quantity - (count.get(item.id) || 0) }));
}
