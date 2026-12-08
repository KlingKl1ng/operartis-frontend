// The vertical scale of the simulation chart, worked out once for the whole run
// so the lines do not move while the days are played back.
import type { TimelineDay } from './types';

export interface ChartScale {
  domain: [number, number];
  ticks: number[];
}

/** The smallest of 1, 2, 2.5, 5 × a power of ten that is at least `raw`. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= raw) ?? 10;
  return step * power;
}

/**
 * From zero up to a round number above the highest value of the run. Below zero
 * (a backlog is drawn there) only as much room as the largest backlog needs,
 * with a small minimum so it stays visible. An (r, s, q) policy has no
 * order-up-to level, so `withOrderUpTo` is false there and S is left out.
 */
export function chartScale(timeline: TimelineDay[], withOrderUpTo = true): ChartScale {
  let highest = 0;
  let lowest = 0;
  for (const day of timeline) {
    highest = Math.max(highest, withOrderUpTo ? day.S_t : 0, day.s_t, day.invAfterDemand, day.inventoryPosition, day.actualDemand, day.arrivedQty);
    lowest = Math.min(lowest, day.invAfterDemand, -day.backlog);
  }
  const step = niceStep(Math.max(highest, 1) / 5);
  const top = Math.max(1, Math.ceil(highest / step)) * step;
  const bottom = lowest < 0 ? -Math.max(-lowest * 1.1, top * 0.08) : 0;

  const ticks: number[] = [];
  for (let tick = Math.ceil(bottom / step) * step; tick <= top + step / 1000; tick += step) ticks.push(Math.round(tick * 1000) / 1000 || 0);
  return { domain: [bottom, top], ticks };
}

/**
 * How a band's name is drawn so it stays inside the band: across the top when
 * it fits, turned to run along the band when the band is narrower than the
 * text, and left out when the band is only a sliver.
 */
export function bandLabelFit(bandWidth: number, bandHeight: number, textWidth: number): 'across' | 'along' | 'none' {
  if (bandWidth >= textWidth + 10) return 'across';
  if (bandWidth >= 13 && bandHeight >= textWidth + 10) return 'along';
  return 'none';
}
