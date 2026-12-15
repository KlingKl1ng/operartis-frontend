// The views without 3D: the plan from above and from the side, the bays on the vehicle, and the small vehicle pictures.
import { useMemo, type ReactNode } from 'react';
import type { Translator } from './i18n';
import { fromAbove, fromSide, type Bay, type Step } from './model';
import type { Container, Item, Load, Placement } from './types';

/** Side picture of a container or truck, drawn to scale in centimetres. The load space starts at x = 0. */
export function VehicleArt({ container, children, className }: { container: Container; children?: ReactNode; className?: string }) {
  const { length_cm: l, height_cm: h, kind } = container;
  const place = (key: string, fallback: number) => container.axles?.groups.find((axle) => axle.key === key)?.position_cm ?? fallback;
  const wheel = (x: number) => (
    <g key={x} transform={`translate(${x} ${h + 72})`}>
      <circle r="50" className="cnt-art-tyre" /><circle r="26" className="cnt-art-hub" /><circle r="8" className="cnt-art-tyre" />
    </g>
  );
  const cab = (front: number, deep: number, high: number) => {
    const bottom = h + 70;
    const top = bottom - high;
    return (
      <g>
        <path className="cnt-art-cab" d={`M${front + deep} ${bottom} V${top + 18} Q${front + deep} ${top} ${front + deep - 18} ${top} H${front + 48} Q${front + 24} ${top} ${front + 18} ${top + 26} L${front} ${top + high * 0.5} V${bottom} Z`} />
        <path className="cnt-art-glass" d={`M${front + deep * 0.62} ${top + 34} H${front + 48} Q${front + 36} ${top + 34} ${front + 32} ${top + 48} L${front + 16} ${top + high * 0.5} H${front + deep * 0.62} Z`} />
        <rect className="cnt-art-frame" x={front - 6} y={bottom - 34} width={deep * 0.5} height="26" rx="6" />
        <rect className="cnt-art-lamp" x={front - 4} y={bottom - 62} width="16" height="20" rx="5" />
      </g>
    );
  };
  if (kind === 'container') {
    return (
      <svg className={className} viewBox={`-12 -12 ${l + 24} ${h + 30}`} aria-hidden="true">
        <rect className="cnt-art-steel" x="0" y="0" width={l} height={h} rx="5" />
        {Array.from({ length: Math.floor(l / 28) }, (_, n) => <rect key={n} className="cnt-art-rib" x={14 + n * 28} y="14" width="12" height={h - 28} />)}
        {children}
        <rect className="cnt-art-frame" x="-4" y={h} width={l + 8} height="12" />
      </svg>
    );
  }
  const semi = kind === 'trailer';
  const steer = place(semi ? 'steer' : 'front', -115);
  const front = semi ? steer - 130 : steer - 95;
  return (
    <svg className={className} viewBox={`${front - 14} -${semi ? 24 : 14} ${l - front + 28} ${h + 150 + (semi ? 10 : 0)}`} aria-hidden="true">
      <rect className="cnt-art-frame" x={semi ? steer : front + 60} y={h + 34} width={semi ? place('drive', 220) - steer + 70 : l - front - 70} height="22" />
      <rect className="cnt-art-frame" x="0" y={h + 8} width={l} height="16" />
      {cab(front, semi ? 215 : 195, semi ? 305 : 265)}
      <rect className="cnt-art-body" x="0" y="0" width={l} height={h + 8} rx="6" />
      {children}
      {semi ? [steer, place('drive', 220), ...[-125, 0, 125].map((d) => place('trailer', l * 0.7) + d)].map(wheel) : [steer, place('rear', l * 0.62)].map(wheel)}
    </svg>
  );
}

const inside = (box: Placement, x: number, v: number, across: 'y' | 'z', size: 'w' | 'h') => x >= box.x && x <= box.x + box.l && v >= box[across] && v <= box[across] + box[size];

interface FlatProps {
  container: Container;
  load: Load | null;
  shown: number;
  steps: Step[];
  items: Map<string, Item>;
  colourOf: (itemId: string) => string;
  selected: string | null;
  onSelect: (itemId: string | null) => void;
  t: Translator;
}

/** Two drawings to scale: from above and from the side. Numbers are loading steps. */
export function PlanView({ container, load, shown, steps, items, colourOf, selected, onSelect, t }: FlatProps) {
  const length = container.length_cm * 10;
  const width = container.width_cm * 10;
  const height = container.height_cm * 10;
  const boxes = useMemo(() => load?.placements.slice(0, shown) || [], [load, shown]);
  const type = length / 72; // text height, the same on paper for every container
  const drawing = (kind: 'above' | 'side') => {
    const [across, size, deep] = kind === 'above' ? (['y', 'w', width] as const) : (['z', 'h', height] as const);
    const sorted = kind === 'above' ? fromAbove(boxes) : fromSide(boxes);
    const top = (box: Placement) => (kind === 'above' ? box.y : height - box.z - box.h);
    // A step is labelled where its boxes are on top, so no label sits on other goods.
    const labels = steps.flatMap((step, index) => {
      const own = boxes.slice(step.from, Math.min(step.to, boxes.length));
      if (!own.length) return [];
      const x0 = Math.min(...own.map((box) => box.x));
      const x1 = Math.max(...own.map((box) => box.x + box.l));
      const v0 = Math.min(...own.map((box) => box[across]));
      const v1 = Math.max(...own.map((box) => box[across] + box[size]));
      const [x, v] = [(x0 + x1) / 2, (v0 + v1) / 2];
      const front = [...sorted].reverse().find((box) => inside(box, x, v, across, size));
      const room = x1 - x0;
      if (!front || !own.includes(front) || room < type * 1.8 || v1 - v0 < type * 1.3) return [];
      const sku = items.get(step.item_id)?.sku || '';
      const long = room > type * 0.64 * (sku.length + 1) && v1 - v0 > type * 2.7;
      return [{ index, x, y: kind === 'above' ? v : height - v, sku: long ? sku : '', dim: selected !== null && selected !== step.item_id }];
    });
    const stage = load?.stages[0];
    const range = load?.centre_range_mm;
    const showCentre = load && load.centre_mm !== null;
    return (
      <figure className="cnt-plan">
        <figcaption>{t(kind === 'above' ? 'fromAbove' : 'fromSide')}</figcaption>
        <svg viewBox={`${-type * 2.2} ${-type * 0.6} ${length + type * 4.4} ${deep + type * (kind === 'above' ? 1.2 : 4.6)}`} role="img" aria-label={t(kind === 'above' ? 'fromAbove' : 'fromSide')} onClick={() => onSelect(null)}>
          <rect className="cnt-plan-floor" x="0" y="0" width={length} height={deep} />
          {kind === 'above' && range && showCentre && range[1] - range[0] < length - 1 && <rect className="cnt-plan-band" x={range[0]} y="0" width={range[1] - range[0]} height={deep} />}
          {sorted.map((box, n) => (
            <rect
              key={n} className={`cnt-plan-box ${selected && selected !== box.item_id ? 'is-faded' : ''}`} x={box.x} y={top(box)} width={box.l} height={box[size]} fill={colourOf(box.item_id)}
              onClick={(event) => { event.stopPropagation(); onSelect(box.item_id === selected ? null : box.item_id); }}
            ><title>{`${items.get(box.item_id)?.sku} · ${items.get(box.item_id)?.name}`}</title></rect>
          ))}
          <g className="cnt-plan-labels" fontSize={type}>
            {labels.map((label) => !label.dim && (
              <g key={label.index}>
                <rect x={label.x - (label.sku ? label.sku.length * type * 0.31 + type * 0.3 : type * 0.95)} y={label.y - type * (label.sku ? 1.25 : 0.7)} width={label.sku ? label.sku.length * type * 0.62 + type * 0.6 : type * 1.9} height={type * (label.sku ? 2.5 : 1.4)} rx={type * 0.25} />
                <text x={label.x} y={label.y + (label.sku ? -type * 0.12 : type * 0.36)}>{label.index + 1}</text>
                {label.sku && <text className="is-sku" x={label.x} y={label.y + type * 0.95} fontSize={type * 0.92}>{label.sku}</text>}
              </g>
            ))}
          </g>
          {kind === 'above' && showCentre && range && range[1] - range[0] < length - 1 && range.map((edge) => <line key={edge} className="cnt-plan-limit" x1={edge} x2={edge} y1="0" y2={deep} />)}
          {showCentre && kind === 'above' && (
            <g className={`cnt-plan-centre ${load.weight_rules_met ? '' : 'is-bad'}`} transform={`translate(${load.centre_mm} ${load.centre_across_mm ?? width / 2})`}>
              <circle r={type * 0.85} /><path d={`M${-type * 1.5} 0H${type * 1.5}M0 ${-type * 1.5}V${type * 1.5}`} />
              <title>{t('centreOfGravity')}</title>
            </g>
          )}
          <rect className="cnt-plan-wall" x="0" y="0" width={length} height={deep} />
          <text className="cnt-plan-end" fontSize={type} transform={`translate(${-type * 0.8} ${deep / 2}) rotate(-90)`}>{t('frontWall')}</text>
          <text className="cnt-plan-end" fontSize={type} transform={`translate(${length + type * 1.6} ${deep / 2}) rotate(-90)`}>{t('doors')}</text>
          {kind === 'side' && (
            <g className="cnt-plan-ruler" fontSize={type}>
              {Array.from({ length: Math.floor(length / 1000) + 1 }, (_, m) => (
                <g key={m}><line x1={m * 1000} x2={m * 1000} y1={deep} y2={deep + type * 0.6} />{(m % 2 === 0 || length < 8000) && <text x={m * 1000} y={deep + type * 1.8}>{m} m</text>}</g>
              ))}
              {stage?.axles.filter((axle) => axle.position_mm >= 0 && axle.position_mm <= length).map((axle) => (
                <g key={axle.key} className={axle.load_kg > axle.limit_kg + 1 ? 'is-bad' : ''}>
                  <path className="cnt-plan-axle" d={`M${axle.position_mm} ${deep + type * 2.2} l${type * 0.6} ${type} h${-type * 1.2} Z`} />
                  <text className="is-axle" x={axle.position_mm + type * 0.9} y={deep + type * 3.2} style={{ textAnchor: 'start' }}>{t(`axle_${axle.key}`)} {t.n(axle.load_kg / 1000, 1)} t</text>
                </g>
              ))}
            </g>
          )}
        </svg>
      </figure>
    );
  };
  // Rows as high as their drawings, so both have the same scale and line up.
  const rows = `minmax(0, ${width + type * 1.2}fr) minmax(0, ${height + type * 4.6}fr)`;
  return <div className="cnt-plans" style={{ gridTemplateRows: rows }}>{drawing('above')}{drawing('side')}</div>;
}

/** The vehicle from the side with one card per bay: how full, what, how heavy. */
export function BaysView({ container, load, bays, selectedBay, onBay, colourOf, t }: {
  container: Container; load: Load | null; bays: Bay[]; selectedBay: number | null; onBay: (bay: number | null) => void; colourOf: (itemId: string) => string; t: Translator;
}) {
  const semi = container.kind === 'trailer';
  const steer = container.axles?.groups[0].position_cm ?? -115;
  // The same frame as VehicleArt, to lay the cards exactly over the load space.
  const [left, top, wide, high] = container.kind === 'container'
    ? [-12, -12, container.length_cm + 24, container.height_cm + 30]
    : [(semi ? steer - 130 : steer - 95) - 14, semi ? -24 : -14, 0, container.height_cm + 150 + (semi ? 10 : 0)];
  const full = wide || container.length_cm - left + 14;
  const share = (value: number, of: number) => `${(100 * value) / of}%`;
  return (
    <div className="cnt-bays">
      {load && (
        <p className="cnt-bays-figure"><strong>{t.n(load.weight_pct)} %</strong><span>{t('ofPayload')}<br />{t.n(load.weight_kg)} / {t.n(container.payload_kg)} kg</span></p>
      )}
      <div className="cnt-bays-vehicle" style={{ aspectRatio: `${full} / ${high}` }}>
        <VehicleArt container={container} />
        <div className="cnt-bays-cards" style={{ left: share(-left, full), top: share(-top, high), width: share(container.length_cm, full), height: share(container.height_cm, high) }}>
          {bays.map((bay) => {
            const first = bay.lines[0];
            return (
              <button key={bay.number} type="button" className={selectedBay === bay.number ? 'is-active' : ''} aria-pressed={selectedBay === bay.number} onClick={() => onBay(selectedBay === bay.number ? null : bay.number)}>
                <span className="cnt-bay-head"><b>B.{String(bay.number).padStart(2, '0')}</b><em>{t.n(bay.fill)} %</em></span>
                <span className="cnt-bay-text">
                  {first ? <><strong><i style={{ background: colourOf(first.item.id) }} />{first.item.sku}</strong><small>{bay.lines.length > 1 ? t('moreItems', bay.lines.length - 1) : first.item.name}</small><small>{t.n(bay.weight)} kg</small></> : <small>{t('bayEmpty')}</small>}
                </span>
                <span className="cnt-bay-bar"><i style={{ width: `${Math.min(100, bay.fill)}%` }} /></span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
