import { useState } from 'react';
import { niceTicks } from '../../../app-shared/look/scale';
import { useWidth } from '../../../app-shared/look/useWidth';
import { millimetres } from '../domain/load';
import { limitAt, payloadLimit, weightPath } from '../domain/weight';
import type { Container, Load, Settings } from '../domain/types';
import type { Translator } from '../i18n';

const HEIGHT = 206;
const EDGE = { left: 34, right: 8, top: 18, bottom: 44 };

/** The payload against the place of its centre of gravity, with the area the rules allow, and the way it takes from stop to stop. */
export function Diagram({ t, container, settings, load }: { t: Translator; container: Container; settings: Settings; load: Load }) {
  const [ref, width] = useWidth<HTMLDivElement>(360);
  const [at, setAt] = useState<number | null>(null);
  const long = millimetres(container).length_mm;
  const top = container.payload_kg * 1.08;
  const bottom = HEIGHT - EDGE.bottom;
  const x = (mm: number) => EDGE.left + ((width - EDGE.left - EDGE.right) * mm) / long;
  const y = (kg: number) => bottom - ((bottom - EDGE.top) * kg) / top;
  const area = `M${x(0)} ${y(0)}${payloadLimit(container, settings, 961).map(([mm, kg]) => `L${x(mm).toFixed(1)} ${y(kg).toFixed(1)}`).join('')}L${x(long)} ${y(0)}Z`;
  const path = weightPath(container, settings, load);
  const name = (after: number) => (after ? t('weight.after', { number: t.number(after) }) : t('weight.departure'));
  const tons = niceTicks(0, container.payload_kg, 3);
  const metres = Array.from({ length: Math.floor(long / (long < 9000 ? 1000 : 2000)) + 1 }, (_, k) => k * (long < 9000 ? 1000 : 2000));
  const allowed = path.every((point) => point.allowed);
  const point = at === null ? null : path[at];
  return (
    <figure className="diagram">
      <figcaption><h4>{t('weight.chart')}</h4><p className="note">{t(container.axles ? 'weight.chart_axles' : 'weight.chart_middle')}</p></figcaption>
      <div className="plot" ref={ref}>
        <svg width={width} height={HEIGHT} role="img" aria-label={t('weight.chart_label', { tons: t.number(load.weight_kg / 1000, 1, 1), metres: t.metres(load.centre_mm ?? 0), state: t(allowed ? 'weight.within' : 'weight.over') })}>
          <path className="diagram-area" d={area} />
          <g className="tick">
            {tons.map((kg) => <g key={kg}><line className={kg ? undefined : 'is-zero'} x1={EDGE.left} x2={width - EDGE.right} y1={y(kg)} y2={y(kg)} /><text x={EDGE.left - 7} y={y(kg) + 4.5} textAnchor="end">{t.number(kg / 1000, 0, 2)}</text></g>)}
            {metres.map((mm) => <text key={mm} x={x(mm)} y={bottom + 18} textAnchor="middle">{t.number(mm / 1000)}</text>)}
            <text x={EDGE.left - 7} y={EDGE.top - 8} textAnchor="end">t</text>
            <text x={(EDGE.left + width - EDGE.right) / 2} y={HEIGHT - 5} textAnchor="middle">{t('weight.chart_x')}</text>
          </g>
          <line className="diagram-most" x1={EDGE.left} x2={width - EDGE.right} y1={y(container.payload_kg)} y2={y(container.payload_kg)} />
          <text className="tick-x" x={width - EDGE.right} y={y(container.payload_kg) - 5} textAnchor="end">{t('weight.payload', { tons: t.number(container.payload_kg / 1000, 0, 1) })}</text>
          {path.length > 1 && <polyline className="diagram-path" points={path.map((one) => `${x(one.x)},${y(one.kg)}`).join(' ')} />}
          {/* Departure last, so that no later point covers it. */}
          {path.map((one, index) => ({ one, index })).reverse().map(({ one, index }) => (
            <g key={one.after} className={`diagram-point ${index === 0 ? 'is-first' : ''} ${one.allowed ? '' : 'is-over'}`} tabIndex={0} role="img" aria-label={`${name(one.after)}: ${t('weight.chart_tip', { kg: t.number(one.kg), metres: t.metres(one.x) })}`}
              onPointerEnter={() => setAt(index)} onPointerLeave={() => setAt(null)} onFocus={() => setAt(index)} onBlur={() => setAt(null)}>
              <circle className="is-reach" cx={x(one.x)} cy={y(one.kg)} r={14} />
              <circle cx={x(one.x)} cy={y(one.kg)} r={index === 0 ? 6 : 4.5} />
            </g>
          ))}
        </svg>
        {point && (
          <div className="plot-tip" style={{ top: 'auto', bottom: HEIGHT - y(point.kg) + 14, ...(x(point.x) < width / 2 ? { left: Math.max(0, x(point.x) - 40) } : { right: Math.max(0, width - x(point.x) - 40) }) }}>
            <strong>{name(point.after)}</strong>
            <p>{t('weight.chart_tip', { kg: t.number(point.kg), metres: t.metres(point.x) })}<br />{t('weight.chart_here', { kg: t.number(limitAt(container, settings, point.x)) })}</p>
          </div>
        )}
      </div>
      <ul className="keys">
        <li><i className="key is-allowed" />{t('weight.chart_allowed')}</li>
        <li><i className="key is-first" />{t('weight.depart')}</li>
        {path.length > 1 && <li><i className="key is-stops" />{t('weight.chart_stops')}</li>}
      </ul>
    </figure>
  );
}
