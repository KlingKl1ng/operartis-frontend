import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useWidth } from '../../../app-shared/look/useWidth';
import { bandLabelFit, chartScale } from '../domain/chartScale';
import type { TimelineDay } from '../domain/types';
import type { Translator } from '../i18n';
import { outOfStock } from './Strip';

const SPACINGS = [1, 2, 7, 14, 28, 56, 84, 182];

export type StockLine = 'stock' | 'position' | 'S' | 's' | 'demand' | 'arrived';
const LEFT = 58;
const RIGHT = 6;
const TOP = 26;
const BOTTOM = 30;
const round = (value: number) => Math.round(value * 10) / 10;

/** One value per day, as a step that holds for the whole day. */
export function stepPath(values: readonly number[], left: (index: number) => number, y: (value: number) => number, from = 0): string {
  let path = '';
  for (let index = from; index < values.length; index++) path += `${index === from ? `M${round(left(index))} ` : 'V'}${round(y(values[index]))}H${round(left(index + 1))}`;
  return path;
}

/** Bars that stand on zero, as one path. */
const barPath = (values: readonly number[], left: (index: number) => number, slot: number, y: (value: number) => number, share: number, until: number) => {
  const wide = Math.max(0.8, slot * share);
  let path = '';
  for (let index = 0; index <= until; index++) if (values[index] > 0) path += `M${round(left(index) + (slot - wide) / 2)} ${round(y(0))}V${round(y(values[index]))}h${round(wide)}V${round(y(0))}z`;
  return path;
};

/** One simulated run: the stock day by day up to the day it is played to, with the levels it is steered by. */
export function StockPlot({ t, timeline, day, dayName, warmup, fixedLot, hidden, label, onDay }: {
  t: Translator;
  timeline: TimelineDay[];
  /** The day the run is played to. */
  day: number;
  dayName: (index: number) => string;
  /** The number of days at the start that do not count. */
  warmup: number;
  /** An (r, s, q) policy has no order-up-to level. */
  fixedLot: boolean;
  hidden: ReadonlySet<StockLine>;
  label: string;
  /** A click takes the run to that day. */
  onDay: (index: number) => void;
}) {
  const [frame, width] = useWidth<HTMLDivElement>(900);
  const clip = useId();
  const [at, setAt] = useState<number | null>(null);
  const height = width < 600 ? 320 : 420;
  const plotWidth = Math.max(40, width - LEFT - RIGHT);
  const plotHeight = height - TOP - BOTTOM;
  const slot = plotWidth / timeline.length;
  // The scale is that of the whole run, so the lines do not move while the days are played.
  const { domain: [low, high], ticks } = useMemo(() => chartScale(timeline, !fixedLot), [timeline, fixedLot]);
  const left = (index: number) => LEFT + index * slot;
  const y = (value: number) => TOP + plotHeight - ((value - low) / (high - low || 1)) * plotHeight;
  const shows = (line: StockLine) => !hidden.has(line);
  const values = useMemo(() => ({
    stock: timeline.map((entry) => entry.invAfterDemand), position: timeline.map((entry) => entry.inventoryPosition),
    S: timeline.map((entry) => entry.S_t), s: timeline.map((entry) => entry.s_t),
    demand: timeline.map((entry) => entry.actualDemand), arrived: timeline.map((entry) => entry.arrivedQty),
  }), [timeline]);
  const played = (line: StockLine) => values[line].slice(0, day + 1);
  const out = useMemo(() => outOfStock(timeline.slice(0, day + 1)), [timeline, day]);
  // The levels ahead of the day are known; what happens there is not.
  const ahead = useMemo(() => ({ s: stepPath(values.s, left, y, day), S: stepPath(values.S, left, y, day) }), [values, day, width, low, high, height]); // eslint-disable-line react-hooks/exhaustive-deps

  // Whole weeks between the named days, or round steps in a very long run.
  const spacing = SPACINGS.find((days) => days * slot >= 96) ?? 364;
  const named = timeline.map((_, index) => index).filter((index) => index % spacing === 0 && left(index) + 90 < width);
  const warmupWidth = warmup * slot;
  const warmupText = t('run.warmup');
  const warmupFit = bandLabelFit(warmupWidth, plotHeight, warmupText.length * 7.4);

  const indexAt = (clientX: number) => {
    const box = frame.current!.getBoundingClientRect();
    return Math.max(0, Math.min(timeline.length - 1, Math.floor((clientX - box.left - LEFT) / slot)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    const step = { ArrowRight: 1, ArrowLeft: -1, PageDown: 7, PageUp: -7, Home: -timeline.length, End: timeline.length }[event.key];
    if (step) { event.preventDefault(); setAt(Math.max(0, Math.min(timeline.length - 1, (at ?? day) + step))); }
    else if (event.key === 'Enter' && at !== null) { event.preventDefault(); onDay(at); }
    else if (event.key === 'Escape' && at !== null) { event.preventDefault(); setAt(null); }
  };

  const read = at === null ? null : timeline[at];
  const happened = at !== null && at <= day;
  const readings: Array<{ line: StockLine | 'backlog'; name: string; value: number }> = !read ? [] : [
    ...(happened && shows('stock') ? [{ line: 'stock' as const, name: t('run.on_hand'), value: read.invAfterDemand }] : []),
    ...(happened && shows('position') ? [{ line: 'position' as const, name: t('run.position'), value: read.inventoryPosition }] : []),
    ...(shows('S') && !fixedLot ? [{ line: 'S' as const, name: t('run.S'), value: read.S_t }] : []),
    ...(shows('s') ? [{ line: 's' as const, name: t('run.s'), value: read.s_t }] : []),
    ...(happened && shows('demand') && !read.isDecisionDay ? [{ line: 'demand' as const, name: t('run.demand'), value: read.actualDemand }] : []),
    ...(happened && shows('arrived') && read.arrivedQty > 0 ? [{ line: 'arrived' as const, name: t('run.arrived'), value: read.arrivedQty }] : []),
    ...(happened && read.backlog > 0 ? [{ line: 'backlog' as const, name: t('run.backlog'), value: read.backlog }] : []),
  ];
  const notes = !read ? [] : [
    ...(read.isDecisionDay ? [t('run.decision')] : []), ...(read.isReviewDay && !read.isDecisionDay ? [t('run.review')] : []),
    ...(happened && read.stockoutEvent ? [t('run.out')] : []), ...(at! < warmup ? [warmupText] : []),
  ];
  const tipAt = at === null ? 0 : left(at) + slot / 2;

  return (
    <div
      ref={frame}
      className="plot stock-plot"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={label}
      aria-description={t('run.keys')}
      onKeyDown={onKeyDown}
      onPointerMove={(event: PointerEvent) => setAt(indexAt(event.clientX))}
      onPointerDown={(event: PointerEvent) => setAt(indexAt(event.clientX))}
      onPointerLeave={() => setAt(null)}
      onClick={(event) => onDay(indexAt(event.clientX))}
      onBlur={() => setAt(null)}
    >
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          <clipPath id={clip}><rect x={LEFT} y={0} width={plotWidth + 1} height={height} /></clipPath>
          <pattern id={`${clip}-owed`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" className="owed-ground" /><rect width="2" height="6" className="owed-line" /></pattern>
        </defs>
        {warmup > 0 && (
          <g className="warmup">
            <rect x={LEFT} y={TOP} width={Math.min(plotWidth, warmupWidth)} height={plotHeight} />
            {warmupFit === 'across' && <text x={LEFT + 6} y={TOP - 8}>{warmupText}</text>}
          </g>
        )}
        {ticks.map((tick) => (
          <g key={tick} className="tick">
            <line x1={LEFT} x2={LEFT + plotWidth} y1={y(tick)} y2={y(tick)} className={tick === 0 ? 'is-zero' : undefined} />
            <text x={LEFT - 10} y={y(tick)} dy=".34em" textAnchor="end">{t.number(tick, 0, 1)}</text>
          </g>
        ))}
        {named.map((index) => <text key={index} className="tick-x" x={left(index)} y={height - 8}>{dayName(index)}</text>)}
        <g clipPath={`url(#${clip})`}>
          {shows('demand') && <path className="bars is-demand" d={barPath(values.demand, left, slot, y, 0.72, day)} />}
          {shows('arrived') && <path className="bars is-arrived" d={barPath(values.arrived, left, slot, y, 0.72, day)} />}
          {low < 0 && out.map(([from, to]) => <path key={from} fill={`url(#${clip}-owed)`} d={`${stepPath(timeline.slice(from, to + 1).map((entry) => -entry.backlog), (index) => left(from + index), y)}V${round(y(0))}H${round(left(from))}Z`} />)}
          {shows('S') && !fixedLot && <path className="level is-S is-ahead" d={ahead.S} />}
          {shows('s') && <path className="level is-s is-ahead" d={ahead.s} />}
          {shows('position') && <path className="line is-position" d={stepPath(played('position'), left, y)} />}
          {shows('S') && !fixedLot && <path className="level is-S" d={stepPath(played('S'), left, y)} />}
          {shows('s') && <path className="level is-s" d={stepPath(played('s'), left, y)} />}
          {shows('stock') && <path className="line is-stock" d={stepPath(played('stock').map((value) => Math.max(0, value)), left, y)} />}
          {out.map(([from, to]) => <rect key={from} className="out" x={left(from)} width={Math.max(3, left(to + 1) - left(from))} y={y(0) - 3} height={6} />)}
          {day < timeline.length - 1 && <line className="now" x1={left(day + 1)} x2={left(day + 1)} y1={TOP} y2={TOP + plotHeight} />}
          {read && <rect className="reading" x={left(at!)} y={TOP} width={Math.max(1.5, slot)} height={plotHeight} />}
        </g>
        {/* Inside the band, so above the lines that cross it. */}
        {warmup > 0 && warmupFit === 'along' && <g className="warmup is-along"><text transform={`translate(${LEFT + warmupWidth / 2 + 5} ${TOP + 8}) rotate(-90)`} textAnchor="end">{warmupText}</text></g>}
      </svg>
      {read && (
        <div className="plot-tip" style={width < 600 ? (tipAt > width / 2 ? { left: 0 } : { right: 0 }) : tipAt > width * 0.55 ? { right: width - tipAt + 14 } : { left: tipAt + 14 }}>
          <strong>{dayName(at!)} · {t.date(read.date)}</strong>
          <ul>{readings.map((entry) => <li key={entry.line}><i className={`key is-${entry.line}`} /><span>{entry.name}</span><b>{t.number(entry.value)}</b></li>)}</ul>
          {notes.length > 0 && <p>{notes.join(' · ')}</p>}
        </div>
      )}
      <p className="sr" aria-live="polite">{read ? `${dayName(at!)}, ${t.date(read.date)}: ${[...readings.map((entry) => `${entry.name} ${t.number(entry.value)}`), ...notes].join(', ')}` : ''}</p>
    </div>
  );
}
