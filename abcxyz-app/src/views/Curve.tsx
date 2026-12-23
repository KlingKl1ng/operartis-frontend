import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useWidth } from '../../../app-shared/look/useWidth';
import { ABC } from '../domain/classes';
import { curveParts, cutAt, cutOf, type Cut, type Point } from '../domain/pareto';
import type { Item, Limits } from '../domain/types';
import type { Translator } from '../i18n';

const LEFT = 52;
const RIGHT = 12;
const TOP = 30;
const BOTTOM = 52;
const TICKS = [0, 20, 40, 60, 80, 100];

/** How much of the value the most valuable items carry. A place on the curve opens the list of the items up to there. */
export function Curve({ t, items, limits, onCut }: { t: Translator; items: Item[]; limits: Limits; onCut: (cut: Cut) => void }) {
  const [frame, width] = useWidth<HTMLDivElement>(560);
  const hint = useId();
  const [at, setAt] = useState<number | null>(null);
  const height = Math.max(300, Math.min(540, width * 0.98));
  const wide = Math.max(40, width - LEFT - RIGHT);
  const high = height - TOP - BOTTOM;
  const x = (share: number) => LEFT + (share / 100) * wide;
  const y = (share: number) => TOP + high - (share / 100) * high;
  const parts = useMemo(() => curveParts(items, limits.a, limits.b), [items, limits.a, limits.b]);
  const path = (points: Point[]) => points.map((point, index) => `${index ? 'L' : 'M'}${x(point.items).toFixed(1)} ${y(point.value).toFixed(1)}`).join('');
  const area = parts.A.length ? `${path(parts.A)}V${y(0)}H${x(0)}Z` : '';

  // One item can carry more than all of A may; then the picture speaks of that one.
  const top = Math.max(1, items.filter((item) => item.abc === 'A').length);
  const cut = at == null ? null : cutOf(items, at);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(cutAt(items, ((event.clientX - box.left - LEFT) / wide) * 100)?.count ?? null);
  };
  const onKey = (event: KeyboardEvent) => {
    const now = at ?? top;
    const page = Math.max(1, Math.round(items.length / 10));
    const to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, PageUp: now + page, PageDown: now - page, Home: 1, End: items.length }[event.key];
    if (to != null) { event.preventDefault(); setAt(cutOf(items, to)?.count ?? null); }
    if ((event.key === 'Enter' || event.key === ' ') && cut) { event.preventDefault(); onCut(cut); }
  };
  // The class of the curve is written under it wherever there is room.
  const spans = ABC.map((letter) => ({ letter, from: parts[letter][0]?.items ?? 0, to: parts[letter].at(-1)?.items ?? 0 })).filter(({ from, to }) => ((to - from) / 100) * wide > 20);
  const ends = ([['A', limits.a], ['B', limits.b]] as const).flatMap(([letter, value]) => { const point = parts[letter].at(-1); return point && point.value === value ? [{ letter, value, items: point.items }] : []; });
  const said = cut ? `${t('curve.tip_top', { share: t.percent(cut.items, 0, 1) })} ${t('curve.tip_value', { share: t.percent(cut.value, 0, 2) })}` : t('curve.title');
  return (
    <section className="curve-part" aria-labelledby="curve-title">
      <header className="part-head"><h3 id="curve-title">{t('curve.title')}</h3></header>
      <p className="curve-lead">{t(top > 1 ? 'curve.lead' : 'curve.lead_one', { items: t.number(top), total: t.number(items.length), share: t.percent(items[top - 1]?.cumPct ?? 0, 0, 1) })}</p>
      <div ref={frame} className="plot curve" style={{ height }} role="slider" tabIndex={0} aria-label={t('curve.title')} aria-describedby={hint} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={cut?.count ?? top} aria-valuetext={said}
        onPointerDown={move} onPointerMove={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onClick={() => { if (cut) onCut(cut); }} onKeyDown={onKey}>
        <svg width={width} height={height} aria-hidden="true">
          {TICKS.map((tick) => (
            <g key={tick} className="tick">
              <line className={tick ? undefined : 'is-zero'} x1={LEFT} x2={LEFT + wide} y1={y(tick)} y2={y(tick)} />
              <text x={LEFT - 9} y={y(tick)} dy=".34em" textAnchor="end">{t.percent(tick)}</text>
              <text x={x(tick)} y={TOP + high + 20} textAnchor={tick === 100 ? 'end' : 'middle'}>{t.percent(tick)}</text>
            </g>
          ))}
          <text className="axis-name" x={0} y={13}>{t('curve.y')}</text>
          <text className="axis-name" x={LEFT + wide} y={height - 6} textAnchor="end">{t('curve.x')}</text>
          <path className="curve-area" d={area} />
          <g className="curve-limit">
            {ends.map((end) => <path key={end.letter} d={`M${LEFT} ${y(end.value)}H${x(end.items)}V${y(0)}`} />)}
          </g>
          {ABC.map((letter) => <path key={letter} className={`line is-${letter}`} d={path(parts[letter])} />)}
          <g className="curve-limit">
            {ends.map((end) => x(end.items) - LEFT > 40 && width - x(end.items) > 120 && <text key={end.letter} x={x(end.items) + 10} y={y(end.value) + 20}>{t('curve.limit', { code: end.letter, value: t.percent(end.value) })}</text>)}
          </g>
          {spans.map(({ letter, from, to }) => <text key={letter} className="curve-letter" x={x((from + to) / 2)} y={y(0) - 10} textAnchor="middle">{letter}</text>)}
          {cut && <g><line className="cross" x1={x(cut.items)} x2={x(cut.items)} y1={y(cut.value)} y2={y(0)} /><circle className="dot" cx={x(cut.items)} cy={y(cut.value)} r={6} /></g>}
        </svg>
        {cut && (
          <div className="plot-tip" style={cut.items < 50 ? { left: Math.min(x(cut.items) + 14, width - 230), top: y(Math.min(cut.value, 74)) + 24 } : { right: width - x(cut.items) + 14, top: y(Math.min(cut.value, 74)) + 24 }}>
            <p><b>{t('curve.tip_top', { share: t.percent(cut.items, 0, 1) })}</b><br />{t('curve.tip_value', { share: t.percent(cut.value, 0, 2) })}</p>
            {cut.next && [limits.a, limits.b].some((limit) => cut.value <= limit && cut.next!.value > limit) && <p>{t('curve.tip_next', { share: t.percent(cut.next.value, 0, 2) })}</p>}
            <p className="curve-click">{t('curve.tip_click', { items: t.items(cut.count) })}</p>
          </div>
        )}
      </div>
      <p id={hint} className="sr">{t('curve.keys')}</p>
    </section>
  );
}
