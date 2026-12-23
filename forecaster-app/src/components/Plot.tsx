import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Translator } from '../i18n';
import { areaBetween, leastRange, linePath, lonePoints, moved, niceTicks, resized, valueRange, whole, zoomed, type Value, type Window } from '../../../app-shared/look/scale';
import { useWidth } from '../../../app-shared/look/useWidth';

export type Look = 'actual' | 'tested' | 'forecast' | 'fit' | 'plan' | 'aside';
export interface PlotLine {
  id: string;
  /** Lines of one group are switched on and off together in the legend. */
  group: string;
  label: string;
  /** Another name for single points, such as estimated values. */
  labelAt?: (index: number) => string | null;
  values: Value[];
  /** What is drawn when it differs from what is read, such as a forecast that starts at the last actual value. */
  drawn?: Value[];
  look: Look;
}
export interface PlotBand { id: string; group: string; label: string; values: Array<[number, number] | null>; look: 'wide' | 'narrow' }
export interface PlotMiss { group: string; first: Value[]; second: Value[] }
export interface PlotZone { from: number; to: number; label: string; look: 'train' | 'test' | 'future' }

const LEFT = 62;
const RIGHT = 14;
const TOP = 34;
const BOTTOM = 34;

export interface PlotProps {
  t: Translator;
  label: string;
  /** One written date per position. */
  dates: string[];
  lines: PlotLine[];
  bands?: PlotBand[];
  misses?: PlotMiss[];
  zones?: PlotZone[];
  /** Groups the reader switched off. */
  hidden?: ReadonlySet<string>;
  height?: number;
  /** The part of the history shown; without a setter the chart always shows everything. */
  shown?: Window;
  onShown?: (next: Window) => void;
  domain?: [number, number];
  format: (value: number) => string;
  formatAxis: (value: number) => string;
  /** Draw the forecast lines from left to right when this value changes. */
  drawKey?: string | number;
}

/** The big chart: actual values, forecasts, what the forecast missed, and bands, on one time line. */
export function Plot({ t, label, dates, lines, bands = [], misses = [], zones = [], hidden, height = 380, shown, onShown, domain, format, formatAxis, drawKey }: PlotProps) {
  const [frame, width] = useWidth<HTMLDivElement>(900);
  const clip = useId();
  const view = shown ?? whole(dates.length);
  const [at, setAt] = useState<number | null>(null);
  const drag = useRef<{ x: number; from: Window; moved: boolean } | null>(null);
  const isShown = (group: string) => !hidden?.has(group);
  const plotWidth = Math.max(40, width - LEFT - RIGHT);
  const plotHeight = height - TOP - BOTTOM;
  const span = Math.max(1, view.end - view.start);
  const x = (index: number) => LEFT + ((index - view.start) / span) * plotWidth;

  const visibleLines = lines.filter((line) => isShown(line.group));
  const visibleBands = bands.filter((band) => isShown(band.group));
  const range = useMemo(() => domain ?? valueRange([
    ...visibleLines.map((line) => line.values.slice(view.start, view.end + 1)),
    ...visibleBands.flatMap((band) => { const part = band.values.slice(view.start, view.end + 1); return [part.map((pair) => pair?.[0]), part.map((pair) => pair?.[1])]; }),
  ]), [domain, lines, bands, hidden, view.start, view.end]); // eslint-disable-line react-hooks/exhaustive-deps
  const y = (value: number) => TOP + plotHeight - ((value - range[0]) / (range[1] - range[0] || 1)) * plotHeight;
  const ticksY = niceTicks(range[0], range[1], Math.max(2, Math.round(plotHeight / 64)));

  const longest = dates.reduce((most, date) => Math.max(most, date.length), 0);
  const every = Math.max(1, Math.ceil((longest * 8 + 30) / (plotWidth / span)));
  const ticksX: number[] = [];
  // From the last date backwards; one that would touch its neighbour is left out.
  const anchorOf = (index: number) => (index === view.end ? 'end' : x(index) - LEFT < longest * 4 ? 'start' : 'middle');
  let free = Infinity;
  for (let index = view.end; index >= view.start; index -= every) {
    const size = (dates[index]?.length ?? 0) * 7.4;
    const left = x(index) - { end: size, middle: size / 2, start: 0 }[anchorOf(index)];
    if (left + size > free) continue;
    ticksX.push(index);
    free = left - 16;
  }

  const indexAt = (clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return null;
    return Math.max(view.start, Math.min(view.end, Math.round(view.start + ((clientX - box.left - LEFT) / plotWidth) * span)));
  };

  // Ctrl or a pinch on the trackpad zooms, sideways scrolling moves; plain scrolling stays with the page.
  const latest = useRef({ view, onShown, length: dates.length, plotWidth, span });
  latest.current = { view, onShown, length: dates.length, plotWidth, span };
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      const now = latest.current;
      if (!now.onShown) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const box = element.getBoundingClientRect();
        const around = Math.max(0, Math.min(1, (event.clientX - box.left - LEFT) / now.plotWidth));
        now.onShown(zoomed(now.view, event.deltaY < 0 ? 0.88 : 1.14, around, now.length));
      } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && now.span < now.length - 1) {
        event.preventDefault();
        const by = Math.round((event.deltaX / now.plotWidth) * now.span) || Math.sign(event.deltaX);
        now.onShown(moved(now.view, by, now.length));
      }
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [frame]);

  // Two fingers zoom and move on a touch screen; one finger scrolls the page or reads a value.
  const fingers = useRef(new Map<number, number>());
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    fingers.current.set(event.pointerId, event.clientX);
    if (event.pointerType === 'mouse' && event.button === 0 && onShown && span < dates.length - 1) {
      drag.current = { x: event.clientX, from: view, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setAt(indexAt(event.clientX));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (fingers.current.size === 2 && fingers.current.has(event.pointerId) && onShown) {
      const before = [...fingers.current.values()];
      fingers.current.set(event.pointerId, event.clientX);
      const after = [...fingers.current.values()];
      const gapBefore = Math.max(12, Math.abs(before[0] - before[1]));
      const gapAfter = Math.max(12, Math.abs(after[0] - after[1]));
      const box = event.currentTarget.getBoundingClientRect();
      const around = Math.max(0, Math.min(1, ((after[0] + after[1]) / 2 - box.left - LEFT) / plotWidth));
      if (Math.abs(gapAfter - gapBefore) > 1) onShown(zoomed(view, gapBefore / gapAfter, around, dates.length));
      return;
    }
    if (drag.current && onShown) {
      const by = Math.round(((drag.current.x - event.clientX) / plotWidth) * span);
      if (by) drag.current.moved = true;
      onShown(moved(drag.current.from, by, dates.length));
      setAt(null);
      return;
    }
    setAt(indexAt(event.clientX));
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId);
    drag.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const step = event.shiftKey ? 10 : 1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? step : -step;
      const next = Math.max(0, Math.min(dates.length - 1, (at ?? (direction > 0 ? view.start - 1 : view.end + 1)) + direction));
      setAt(next);
      if (onShown && (next < view.start || next > view.end)) onShown(moved(view, next < view.start ? next - view.start : next - view.end, dates.length));
    } else if (event.key === 'Home') { event.preventDefault(); setAt(view.start); }
    else if (event.key === 'End') { event.preventDefault(); setAt(view.end); }
    else if (event.key === 'Escape' && at != null) { event.stopPropagation(); setAt(null); }
    else if ((event.key === '+' || event.key === '=') && onShown) { event.preventDefault(); onShown(zoomed(view, 0.75, 0.5, dates.length)); }
    else if (event.key === '-' && onShown) { event.preventDefault(); onShown(zoomed(view, 1.33, 0.5, dates.length)); }
  };

  const reading = at == null || at < view.start || at > view.end ? null : {
    index: at,
    values: visibleLines.flatMap((line) => { const value = line.values[at]; return typeof value === 'number' && Number.isFinite(value) ? [{ id: line.id, look: line.look, label: line.labelAt?.(at) || line.label, text: format(value) }] : []; }),
    bands: visibleBands.flatMap((band) => { const pair = band.values[at]; return pair ? [{ id: band.id, look: band.look, label: band.label, text: `${format(pair[0])} – ${format(pair[1])}` }] : []; }),
  };
  const readings = reading ? [...reading.values, ...reading.bands] : [];
  const canZoomIn = !!onShown && span > leastRange(dates.length);
  const canZoomOut = !!onShown && span < dates.length - 1;
  const tipLeft = reading ? x(reading.index) : 0;

  return (
    <div
      ref={frame}
      className={`plot ${drag.current ? 'is-dragged' : ''} ${canZoomOut ? 'can-move' : ''}`}
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={label}
      aria-description={t('page.chart_keys')}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={() => setAt(null)}
      onDoubleClick={() => onShown?.(whole(dates.length))}
      onBlur={() => setAt(null)}
    >
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          <clipPath id={clip}><rect x={LEFT} y={0} width={plotWidth + 1} height={height} /></clipPath>
          <pattern id={`${clip}-miss`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" className="miss-ground" /><rect width="2" height="6" className="miss-line" /></pattern>
        </defs>
        <g clipPath={`url(#${clip})`}>
          {zones.map((zone) => {
            const from = Math.max(LEFT, x(zone.from - 0.5));
            const to = Math.min(LEFT + plotWidth, x(zone.to + 0.5));
            if (to - from < 1) return null;
            return (
              <g key={`${zone.look}-${zone.from}`} className={`zone is-${zone.look}`}>
                <rect x={from} y={TOP - 8} width={to - from} height={plotHeight + 8} />
                <line x1={from} x2={to} y1={TOP - 8} y2={TOP - 8} />
                {to - from > zone.label.length * 7.4 && <text x={from + 1} y={TOP - 16}>{zone.label}</text>}
              </g>
            );
          })}
        </g>
        {ticksY.map((tick) => (
          <g key={tick} className="tick">
            <line x1={LEFT} x2={LEFT + plotWidth} y1={y(tick)} y2={y(tick)} className={tick === 0 ? 'is-zero' : undefined} />
            <text x={LEFT - 10} y={y(tick)} dy=".34em" textAnchor="end">{formatAxis(tick)}</text>
          </g>
        ))}
        {ticksX.map((index) => (
          <text key={index} className="tick-x" x={x(index)} y={height - 9} textAnchor={anchorOf(index)}>{dates[index]}</text>
        ))}
        <g clipPath={`url(#${clip})`}>
          {visibleBands.map((band) => <path key={band.id} className={`band is-${band.look}`} d={areaBetween(band.values.map((pair) => pair?.[0]), band.values.map((pair) => pair?.[1]), x, y)} />)}
          {visibleBands.flatMap((band) => lonePoints(band.values.map((pair) => pair?.[0])).map((index) => <line key={`${band.id}-${index}`} className={`band-stick is-${band.look}`} x1={x(index)} x2={x(index)} y1={y(band.values[index]![0])} y2={y(band.values[index]![1])} />))}
          {misses.filter((miss) => isShown(miss.group)).map((miss, index) => <path key={index} className="miss" fill={`url(#${clip}-miss)`} d={areaBetween(miss.first, miss.second, x, y)} />)}
          {misses.filter((miss) => isShown(miss.group)).flatMap((miss, order) => miss.first.map((_, index) => index).filter((index) => typeof miss.first[index] === 'number' && typeof miss.second[index] === 'number' && !(typeof miss.first[index - 1] === 'number' && typeof miss.second[index - 1] === 'number') && !(typeof miss.first[index + 1] === 'number' && typeof miss.second[index + 1] === 'number')).map((index) => <line key={`${order}-${index}`} className="miss-stick" x1={x(index)} x2={x(index)} y1={y(miss.first[index] as number)} y2={y(miss.second[index] as number)} />))}
          {visibleLines.map((line) => (line.look === 'aside'
            ? <g key={line.id}>{line.values.map((value, index) => (typeof value === 'number' ? <circle key={index} className="line is-aside" cx={x(index)} cy={y(value)} r="4.5" /> : null))}</g>
            : (
              <g key={`${line.id}-${line.look === 'forecast' || line.look === 'tested' ? drawKey ?? '' : ''}`}>
                <path className={`line is-${line.look}`} d={linePath(line.drawn ?? line.values, x, y)} pathLength={drawKey != null && (line.look === 'forecast' || line.look === 'tested') ? 1 : undefined} data-draw={drawKey != null && (line.look === 'forecast' || line.look === 'tested') ? '' : undefined} />
                {lonePoints(line.drawn ?? line.values).map((index) => <circle key={index} className={`dot is-${line.look}`} cx={x(index)} cy={y((line.drawn ?? line.values)[index] as number)} r="4" />)}
              </g>
            )))}
          {reading && <line className="cross" x1={x(reading.index)} x2={x(reading.index)} y1={TOP - 8} y2={TOP + plotHeight} />}
          {reading && visibleLines.map((line) => { const value = line.values[reading.index]; return typeof value === 'number' && Number.isFinite(value) ? <circle key={line.id} className={`dot is-${line.look} is-read`} cx={x(reading.index)} cy={y(value)} r="4.5" /> : null; })}
        </g>
      </svg>
      {reading && readings.length > 0 && (
        <div className="plot-tip" style={width < 600 ? (tipLeft > width / 2 ? { left: 0 } : { right: 0 }) : tipLeft > width * 0.55 ? { right: width - tipLeft + 14 } : { left: tipLeft + 14 }}>
          <strong>{dates[reading.index]}</strong>
          <ul>{readings.map((entry) => <li key={entry.id}><i className={`key is-${entry.look}`} /><span>{entry.label}</span><b>{entry.text}</b></li>)}</ul>
        </div>
      )}
      <p className="sr" aria-live="polite">{reading ? `${dates[reading.index]}: ${readings.map((entry) => `${entry.label} ${entry.text}`).join(', ')}` : ''}</p>
      {onShown && (
        <div className="plot-zoom">
          {canZoomOut && <button type="button" className="plain" onClick={() => onShown(whole(dates.length))}>{t('page.zoom_all')}</button>}
          <button type="button" className="square" disabled={!canZoomOut} aria-label={t('charts.zoom_out')} title={t('charts.zoom_out')} onClick={() => onShown(zoomed(view, 1.33, 0.5, dates.length))}><Minus size={17} /></button>
          <button type="button" className="square" disabled={!canZoomIn} aria-label={t('charts.zoom_in')} title={t('charts.zoom_in')} onClick={() => onShown(zoomed(view, 0.75, 0.5, dates.length))}><Plus size={17} /></button>
        </div>
      )}
    </div>
  );
}

/** The whole history in small, with the part shown above marked. Drag the part or its ends. */
export function Lens({ t, dates, values, future, shown, onShown }: { t: Translator; dates: string[]; values: Value[]; future: Value[]; shown: Window; onShown: (next: Window) => void }) {
  const [frame, width] = useWidth<HTMLDivElement>(900);
  const length = dates.length;
  const last = Math.max(1, length - 1);
  const x = (index: number) => (index / last) * width;
  const [low, high] = valueRange([values, future]);
  const y = (value: number) => 36 - ((value - low) / (high - low || 1)) * 32;
  const hold = useRef<{ what: 'start' | 'end' | 'all'; x: number; from: Window } | null>(null);
  const grab = (what: 'start' | 'end' | 'all') => (event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    hold.current = { what, x: event.clientX, from: shown };
  };
  const pull = (event: PointerEvent<HTMLElement>) => {
    const held = hold.current;
    if (!held) return;
    const by = ((event.clientX - held.x) / Math.max(1, width)) * last;
    onShown(held.what === 'all' ? moved(held.from, Math.round(by), length) : resized(held.from, held.what, held.from[held.what] + by, length));
  };
  const release = () => { hold.current = null; };
  const keys = (side: 'start' | 'end') => (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -length, End: length }[event.key];
    if (!step) return;
    event.preventDefault();
    onShown(resized(shown, side, shown[side] + step, length));
  };
  if (length < 12) return null;
  return (
    <div className="lens" ref={frame} role="group" aria-label={t('page.zoom_window')}>
      <svg width={width} height={40} aria-hidden="true">
        <path className="line is-actual" d={linePath(values, x, y)} />
        <path className="line is-forecast" d={linePath(future, x, y)} />
      </svg>
      <span className="lens-off" style={{ left: 0, width: x(shown.start) }} />
      <span className="lens-off" style={{ left: x(shown.end), right: 0 }} />
      <span className="lens-part" style={{ left: x(shown.start), width: Math.max(8, x(shown.end) - x(shown.start)) }} onPointerDown={grab('all')} onPointerMove={pull} onPointerUp={release} onPointerCancel={release} />
      {(['start', 'end'] as const).map((side) => (
        <span
          key={side}
          className="lens-end"
          role="slider"
          tabIndex={0}
          aria-label={t(side === 'start' ? 'page.zoom_start' : 'page.zoom_end')}
          aria-valuemin={0}
          aria-valuemax={length - 1}
          aria-valuenow={shown[side]}
          aria-valuetext={dates[shown[side]]}
          style={{ left: x(shown[side]) }}
          onKeyDown={keys(side)}
          onPointerDown={grab(side)}
          onPointerMove={pull}
          onPointerUp={release}
          onPointerCancel={release}
        />
      ))}
    </div>
  );
}
