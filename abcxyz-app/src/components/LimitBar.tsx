import { useMemo } from 'react';
import { Choice } from '../../../app-shared/look/ui';
import { moveLimit, type Axis } from '../domain/classes';
import type { Limits } from '../domain/types';

/**
 * One axis of the classes as a bar with its two limits. The bar is drawn on the reader's own data: every item is a
 * line at its place, so one sees what a limit takes in or leaves out.
 */
export function LimitBar({ axis, limits, onChange, letters, names, write, marks, presetsLabel, presetName }: {
  axis: Axis;
  limits: Limits;
  onChange: (limits: Limits) => void;
  letters: [string, string, string];
  /** What the two handles are called. */
  names: [string, string];
  write: (value: number) => string;
  marks: readonly number[];
  presetsLabel: string;
  presetName: (low: number, high: number) => string;
}) {
  const low = limits[axis.low.key];
  const high = limits[axis.high.key];
  const at = (value: number) => `${(value / axis.max) * 100}%`;
  // Lines closer than a pixel are drawn once.
  const lines = useMemo(() => [...new Set(marks.filter((mark) => mark <= axis.max).map((mark) => Math.round((mark / axis.max) * 1000)))].map((x) => `M${x} 0V40`).join(''), [marks, axis.max]);
  const zones: Array<[string, number, number]> = [[letters[0], 0, low], [letters[1], low, high], [letters[2], high, axis.max]];
  return (
    <div className={`limit is-${axis.low.key}`}>
      <div className="limit-bar">
        {zones.map(([letter, from, to]) => <i key={letter} className={`is-${letter}`} style={{ left: at(from), width: at(to - from) }} />)}
        <svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path d={lines} /></svg>
        {([['low', low], ['high', high]] as const).map(([which, value], index) => (
          <input key={which} type="range" min={0} max={axis.max} step={axis.step} value={value} aria-label={names[index]} aria-valuetext={write(value)} onChange={(event) => onChange(moveLimit(limits, axis, which, Number(event.target.value)))} />
        ))}
      </div>
      <p className="limit-zones" aria-hidden="true">{zones.map(([letter, from, to]) => <b key={letter} style={{ width: at(to - from) }}><span>{letter}</span></b>)}</p>
      <Choice label={presetsLabel} value={`${low}/${high}`} options={axis.presets.map(([one, two]) => ({ value: `${one}/${two}`, label: presetName(one, two) }))} onChange={(preset) => { const [one, two] = preset.split('/').map(Number); onChange({ ...limits, [axis.low.key]: one, [axis.high.key]: two }); }} />
    </div>
  );
}
