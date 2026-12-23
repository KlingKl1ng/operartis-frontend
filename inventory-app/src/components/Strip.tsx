import { memo, useMemo, useRef } from 'react';
import { linePath, thinOut, valueRange } from '../../../app-shared/look/scale';
import { useNear } from '../../../app-shared/look/useNear';
import type { ForecastPoint, TimelineDay } from '../domain/types';

const WIDTH = 1000;
const HEIGHT = 46;
const MOST_POINTS = 420;

/** The stretches of days without stock, as [first, last]. */
export function outOfStock(timeline: ReadonlyArray<Pick<TimelineDay, 'stockoutEvent'>>): Array<[number, number]> {
  const stretches: Array<[number, number]> = [];
  timeline.forEach((day, index) => {
    if (!day.stockoutEvent) return;
    const last = stretches.at(-1);
    if (last && last[1] === index - 1) last[1] = index; else stretches.push([index, index]);
  });
  return stretches;
}

/**
 * A product in small. With a run: its stock day by day, red where it ran out. Before that: the demand forecast.
 * It is drawn when its row comes near the screen.
 */
export const Strip = memo(function Strip({ timeline, forecast, working }: { timeline?: TimelineDay[]; forecast: ForecastPoint[]; working?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const near = useNear(ref);
  return <span ref={ref} className={`strip ${working ? 'is-working' : ''}`}>{near && !working && (timeline?.length ? <Stock timeline={timeline} /> : <Demand forecast={forecast} />)}</span>;
});

const Drawing = ({ children }: { children: React.ReactNode }) => <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">{children}</svg>;
const drawn = (values: number[], y: (value: number) => number) => {
  const last = Math.max(1, values.length - 1);
  const kept = thinOut(values, MOST_POINTS);
  return linePath(kept.map((point) => point.value), (index) => (kept[index].index / last) * WIDTH, y);
};

function Stock({ timeline }: { timeline: TimelineDay[] }) {
  const { path, out } = useMemo(() => {
    const stock = timeline.map((day) => Math.max(0, day.invAfterDemand));
    const [, high] = valueRange([stock], true);
    return { path: drawn(stock, (value) => HEIGHT - 5 - (value / (high || 1)) * (HEIGHT - 8)), out: outOfStock(timeline) };
  }, [timeline]);
  const x = (index: number) => (index / timeline.length) * WIDTH;
  return (
    <Drawing>
      <path className="ground" d={`M0 ${HEIGHT - 3}H${WIDTH}`} />
      <path className="line" d={path} />
      {/* At least a few points wide, so that a single day in a year can be seen. */}
      {out.map(([from, to]) => <rect key={from} className="out" x={Math.min(x(from), WIDTH - 5)} width={Math.max(5, x(to + 1) - x(from))} y={HEIGHT - 6} height={6} />)}
    </Drawing>
  );
}

function Demand({ forecast }: { forecast: ForecastPoint[] }) {
  const path = useMemo(() => {
    const values = forecast.map((point) => point.p50);
    const [low, high] = valueRange([values]);
    return drawn(values, (value) => HEIGHT - 4 - ((value - low) / (high - low || 1)) * (HEIGHT - 8));
  }, [forecast]);
  return <Drawing><path className="line is-demand" d={path} /></Drawing>;
}
