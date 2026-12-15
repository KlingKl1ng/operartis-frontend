// Load distribution diagram: the payload against the position of its centre of gravity, with the area the rules allow.
import { useState } from 'react';
import type { Translator } from './i18n';
import { limitAt, millimetres, payloadLimit } from './model';
import type { Container, Load, Settings } from './types';

const W = 300, H = 178;
const LEFT = 36, RIGHT = 10, TOP = 10, BOTTOM = 34;

export function LoadDiagram({ container, settings, load, t }: { container: Container; settings: Settings; load: Load; t: Translator }) {
  const [hover, setHover] = useState<number | null>(null);
  const length = millimetres(container).length_mm;
  const top = container.payload_kg * 1.12;
  const sx = (mm: number) => LEFT + ((W - LEFT - RIGHT) * mm) / length;
  const sy = (kg: number) => H - BOTTOM - ((H - TOP - BOTTOM) * kg) / top;
  const hasAxles = Boolean(container.axles);
  const outline = payloadLimit(container, settings);
  const area = `M${sx(0)},${sy(0)} ` + outline.map(([x, kg]) => `L${sx(x).toFixed(1)},${sy(kg).toFixed(1)}`).join(' ') + ` L${sx(length)},${sy(0)} Z`;

  // Departure first, then the load after each stop: the path the centre of gravity takes.
  // Axle limits hold after every stop; the band of a container is checked for the load at departure only, as the engine does.
  const points = load.stages.filter((stage) => stage.centre_mm !== null && stage.weight_kg > 0).map((stage, index) => ({
    stage, x: stage.centre_mm as number, kg: stage.weight_kg,
    legal: (!hasAxles && index > 0) || stage.weight_kg <= limitAt(container, settings, stage.centre_mm as number) + 0.5,
  }));
  const step = length < 9000 ? 1000 : 2000;
  const ticks = Array.from({ length: Math.floor(length / step) + 1 }, (_, k) => k * step);
  // Round steps of a ton: 1, 2 or 5 times a power of ten, about three of them up to the payload.
  const rough = container.payload_kg / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const unit = [1, 2, 5, 10].map((factor) => factor * power).find((value) => value >= rough) ?? 10 * power;
  const tons = Array.from({ length: Math.floor(container.payload_kg / unit) + 1 }, (_, k) => k * unit);
  const label = (index: number) => {
    const stage = points[index].stage;
    return stage.after_stop ? t('afterStop', stage.after_stop) : t('depart');
  };
  const shown = hover === null ? null : points[hover];
  const legal = points.every((point) => point.legal);
  // The payload line is labelled where the grid has no label.
  const payloadLabel = !tons.includes(container.payload_kg);

  return (
    <figure className="cnt-diagram">
      <figcaption>
        <strong>{t('diagramTitle')}</strong>
        <small>{t(hasAxles ? 'diagramAxlesHint' : 'diagramCentreHint')}</small>
      </figcaption>
      <div className="cnt-diagram-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('diagramAria', t.n(load.weight_kg / 1000, 1), t.n((load.centre_mm ?? 0) / 1000, 2), t(legal ? 'withinLimits' : 'overLimit'))}>
          {tons.map((kg) => (
            <g key={kg} className="cnt-diagram-grid">
              <line x1={LEFT} x2={W - RIGHT} y1={sy(kg)} y2={sy(kg)} />
              <text x={LEFT - 5} y={sy(kg) + 3} textAnchor="end">{t.n(kg / 1000, kg % 1000 ? (kg % 100 ? 2 : 1) : 0)}</text>
            </g>
          ))}
          {ticks.map((mm) => <text key={mm} className="cnt-diagram-tick" x={sx(mm)} y={H - BOTTOM + 12} textAnchor="middle">{t.n(mm / 1000)}</text>)}
          <text className="cnt-diagram-axis" x={LEFT} y={TOP - 1}>t</text>
          <text className="cnt-diagram-axis" x={(LEFT + W - RIGHT) / 2} y={H - 6} textAnchor="middle">{t('diagramX')}</text>
          <path className="cnt-diagram-area" d={area} />
          <line className="cnt-diagram-payload" x1={LEFT} x2={W - RIGHT} y1={sy(container.payload_kg)} y2={sy(container.payload_kg)} />
          {payloadLabel && <text className="cnt-diagram-tick" x={W - RIGHT} y={sy(container.payload_kg) - 3} textAnchor="end">{t('payload')} {t.n(container.payload_kg / 1000, 1)} t</text>}
          {points.length > 1 && <polyline className="cnt-diagram-path" points={points.map((point) => `${sx(point.x)},${sy(point.kg)}`).join(' ')} />}
          {points.map((point, index) => (
            <g key={point.stage.after_stop} className={`cnt-diagram-point ${point.legal ? '' : 'is-bad'} ${index === 0 ? 'is-first' : ''}`}
              onPointerEnter={() => setHover(index)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(index)} onBlur={() => setHover(null)} tabIndex={0}>
              <circle className="cnt-diagram-hit" cx={sx(point.x)} cy={sy(point.kg)} r={11} />
              <circle cx={sx(point.x)} cy={sy(point.kg)} r={index === 0 ? 5 : 4} />
            </g>
          ))}
        </svg>
        {shown && (
          <div className="cnt-diagram-tip" style={{ left: `${(100 * sx(shown.x)) / W}%`, top: `${(100 * sy(shown.kg)) / H}%` }}>
            <strong>{label(hover as number)}</strong>
            <span>{t('diagramTip', t.n(shown.kg), t.n(shown.x / 1000, 2), t.n(limitAt(container, settings, shown.x)))}</span>
          </div>
        )}
      </div>
      <ul className="cnt-diagram-legend">
        <li><i className="is-area" />{t('diagramAllowed')}</li>
        <li><i className="is-first" />{t('depart')}</li>
        {points.length > 1 && <li><i className="is-path" />{t('diagramStops')}</li>}
      </ul>
    </figure>
  );
}
