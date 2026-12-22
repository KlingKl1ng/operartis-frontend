import type { Random } from '../../site/random';
import { PIECES, type Problem } from './problem';

/** Tunes when to reorder and how much, by simulating 84 days with the same demand. */
export function createStock(random: Random): Problem {
  const LEAD_TIME = 6;
  const demand = Array.from({ length: PIECES }, (_, day) => Math.round(9 + 3.5 * Math.sin((day / 7) * 6.283) + random.next() * 9));

  interface Policy { reorderAt: number; orderUpTo: number }
  const simulate = ({ reorderAt, orderUpTo }: Policy) => {
    let onHand = orderUpTo * 0.6;
    let orders: { arrives: number; quantity: number }[] = [];
    let daysShort = 0;
    let held = 0;
    /** Stock at the end of each day, below zero for what was missing. */
    const levels: number[] = [];
    for (let day = 0; day < PIECES; day++) {
      for (const order of orders) if (order.arrives === day) onHand += order.quantity;
      orders = orders.filter((order) => order.arrives !== day);
      const onOrder = orders.reduce((sum, order) => sum + order.quantity, 0);
      const missing = Math.max(0, demand[day] - onHand);
      onHand = Math.max(0, onHand - demand[day]);
      if (onHand + onOrder <= reorderAt) orders.push({ arrives: day + LEAD_TIME, quantity: orderUpTo - onHand - onOrder });
      if (missing > 0) daysShort++;
      held += onHand;
      levels.push(missing > 0 ? -missing : onHand);
    }
    return { levels, daysShort, cost: daysShort * 60 + held * 0.12 };
  };

  let policy: Policy = { reorderAt: 14, orderUpTo: 96 };
  let result = simulate(policy);

  return {
    key: 'stock',
    rate: 7,
    reset() {
      policy = { reorderAt: 14, orderUpTo: 96 };
      result = simulate(policy);
    },
    improve() {
      const trial = {
        reorderAt: Math.max(5, policy.reorderAt + (random.next() - 0.4) * 9),
        orderUpTo: Math.min(170, Math.max(40, policy.orderUpTo + (random.next() - 0.5) * 34)),
      };
      if (trial.orderUpTo < trial.reorderAt + 25) return;
      const outcome = simulate(trial);
      if (outcome.cost < result.cost) { policy = trial; result = outcome; }
    },
    reading: () => result.daysShort,
    place(put) {
      const width = 1 / PIECES;
      const scale = 0.74 / 175;
      result.levels.forEach((level, day) => {
        const height = level < 0 ? Math.min(0.18, -level * scale * 1.9) : Math.max(0.004, level * scale);
        put(day, { x: day * width, y: level < 0 ? 0.8 : 0.8 - height, w: width * 0.72, h: height, red: level < 0 ? 1 : 0, light: 1, shape: 'bar' });
      });
    },
    backdrop(draw) { draw.line(0, 0.8, 1, 0.8, 0.5); },
  };
}
