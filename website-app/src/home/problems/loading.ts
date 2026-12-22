import type { Random } from '../../site/random';
import { PIECES, pieceNumbers, type Problem } from './problem';

/** 84 boxes seen from the side. Changes the loading order and keeps it when the load gets shorter. */
export function createLoading(random: Random): Problem {
  const HEIGHT = 20;
  const boxes = Array.from({ length: PIECES }, () => ({ w: 2 + random.below(5), h: 2 + random.below(6) }));
  const area = boxes.reduce((sum, box) => sum + box.w * box.h, 0);

  /** Loads the boxes in this order: each at the front-most place it fits (`tight`), or simply stacked one after another. */
  const pack = (order: number[], tight: boolean) => {
    const front: number[] = Array(HEIGHT).fill(0); // how far each height level is filled
    const places: { x: number; y: number }[] = Array(PIECES);
    const reach = (y: number, h: number) => Math.max(...front.slice(y, y + h));
    let length = 0;
    let stack = 0;
    for (const index of order) {
      const { w, h } = boxes[index];
      let y = 0;
      let x = Infinity;
      if (tight) {
        for (let level = 0; level + h <= HEIGHT; level++) {
          const at = reach(level, h);
          if (at < x) { x = at; y = level; }
        }
      } else {
        if (stack + h > HEIGHT) stack = 0;
        y = stack;
        stack += h;
        x = reach(y, h);
      }
      front.fill(x + w, y, y + h);
      places[index] = { x, y };
      length = Math.max(length, x + w);
    }
    const uneven = front.reduce((sum, level) => sum + (length - level), 0);
    return { places, length, cost: length * 40 + uneven };
  };

  let order = pieceNumbers();
  let best = pack(order, false);
  let first = best.length;
  let tight = false;

  return {
    key: 'loading',
    rate: 5,
    reset() {
      order = random.shuffle(pieceNumbers());
      best = pack(order, false);
      first = best.length;
      tight = false;
    },
    improve() {
      if (!tight) { // the first attempt: the same order, packed properly
        const packed = pack(order, true);
        if (packed.cost < best.cost) best = packed;
        tight = true;
        return;
      }
      const trial = order.slice();
      const i = random.below(PIECES);
      const j = random.below(PIECES);
      [trial[i], trial[j]] = [trial[j], trial[i]];
      const packed = pack(trial, true);
      if (packed.cost <= best.cost) { best = packed; order = trial; }
    },
    reading: () => Math.round((1 - area / (best.length * HEIGHT)) * 100),
    place(put) {
      const across = 1 / first;
      const up = 0.62 / HEIGHT;
      best.places.forEach(({ x, y }, index) => {
        const { w, h } = boxes[index];
        put(index, { x: x * across, y: 0.81 - (y + h) * up, w: w * across, h: h * up, red: 0, light: 0.74 + (index % 5) * 0.065, shape: 'box' });
      });
    },
    backdrop(draw) {
      draw.waste(0, 0.19, best.length / first, 0.62);
      draw.frame(0, 0.19, 1, 0.62, 0.5);
    },
  };
}
