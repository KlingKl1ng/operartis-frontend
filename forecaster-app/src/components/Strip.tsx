import { memo, useRef } from 'react';
import { useNear } from '../../../app-shared/look/useNear';
import { areaBetween, linePath, thinOut, valueRange, type Value } from '../../../app-shared/look/scale';

/** One item as a small line on the time line all items share. */
export interface StripData {
  /** Positions on the shared time line. */
  length: number;
  actual: Value[];
  tested: Value[];
  forecast: Value[];
  band: Array<[number, number] | null>;
}

const WIDTH = 1000;
const HEIGHT = 46;
const MOST_POINTS = 420;

/** The line is drawn when its row comes near the screen, so a file with thousands of items opens at once. */
export const Strip = memo(function Strip({ data, fresh, working }: { data: StripData | null; fresh?: boolean; working?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const near = useNear(ref);
  return <span ref={ref} className={`strip ${working ? 'is-working' : ''}`}>{near && data && <Lines data={data} fresh={fresh} />}</span>;
});

function Lines({ data, fresh }: { data: StripData; fresh?: boolean }) {
  const last = Math.max(1, data.length - 1);
  const x = (index: number) => (index / last) * WIDTH;
  const [low, high] = valueRange([data.actual, data.tested, data.forecast]);
  const y = (value: number) => Math.max(1, Math.min(HEIGHT - 1, HEIGHT - 3 - ((value - low) / (high - low || 1)) * (HEIGHT - 6)));
  const path = (values: Value[]) => {
    const kept = thinOut(values, MOST_POINTS);
    return linePath(kept.map((point) => point.value), (index) => x(kept[index].index), y);
  };
  // The forecast starts where the history ends, so the eye can follow one line.
  const start = data.forecast.findIndex((value) => value != null);
  const joined = start > 0 && data.actual[start - 1] != null ? data.forecast.map((value, index) => (index === start - 1 ? data.actual[start - 1] : value)) : data.forecast;
  const testStart = data.tested.findIndex((value) => value != null);
  const tested = testStart > 0 && data.actual[testStart - 1] != null ? data.tested.map((value, index) => (index === testStart - 1 ? data.actual[testStart - 1] : value)) : data.tested;
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" className={fresh ? 'is-fresh' : undefined}>
      <path className="band is-wide" d={areaBetween(data.band.map((pair) => pair?.[0]), data.band.map((pair) => pair?.[1]), x, y)} />
      <path className="miss" d={areaBetween(data.actual.map((value, index) => (tested[index] == null ? null : value)), tested, x, y)} />
      <path className="line is-actual" d={path(data.actual)} />
      <path className="line is-tested" d={linePath(tested, x, y)} />
      <path className="line is-forecast" pathLength={1} d={linePath(joined, x, y)} />
    </svg>
  );
}
