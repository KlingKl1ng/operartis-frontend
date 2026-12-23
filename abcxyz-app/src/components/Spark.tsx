import { memo } from 'react';
import { linePath, thinOut, valueRange } from '../../../app-shared/look/scale';

const WIDTH = 1000;
const HEIGHT = 46;

/** The demand of one item over its periods, from zero up, and its average: the further the line strays, the higher the variation. */
export const Spark = memo(function Spark({ values }: { values: number[] }) {
  if (!values.length) return <span className="strip" />;
  const line = values.length === 1 ? [values[0], values[0]] : values;
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const [low, high] = valueRange([line], true);
  const y = (value: number) => HEIGHT - 3 - ((value - low) / (high - low || 1)) * (HEIGHT - 6);
  const kept = thinOut(line, 420);
  return (
    <span className="strip">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="line is-average" d={`M0 ${y(average)}H${WIDTH}`} />
        <path className="line" d={linePath(kept.map((point) => point.value), (index) => (kept[index].index / (line.length - 1)) * WIDTH, y)} />
      </svg>
    </span>
  );
});
