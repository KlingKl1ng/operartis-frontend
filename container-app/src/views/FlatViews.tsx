// The views without 3D: small drawings of every load, the plan from above and from the side, and the bays.
import { memo, useMemo } from 'react';
import type { Palette } from '../domain/colors';
import { fromAbove, fromSide, type Bay, type Step } from '../domain/load';
import type { Container, Item, Load, Placement } from '../domain/types';
import type { Translator } from '../i18n';
import { frameOf, VehicleArt } from './VehicleArt';

/** Boxes from the side as few shapes as possible: neighbours in the drawing order with one colour become one path. */
export function sidePaths(boxes: Placement[], colorOf: (itemId: string) => string, high: number): Array<{ color: string; path: string }> {
  const paths: Array<{ color: string; path: string }> = [];
  for (const box of fromSide(boxes)) {
    const color = colorOf(box.item_id);
    const own = `M${box.x} ${high - box.z - box.h}h${box.l}v${box.h}h${-box.l}z`;
    const last = paths[paths.length - 1];
    if (last?.color === color) last.path += own;
    else paths.push({ color, path: own });
  }
  return paths;
}

/** One load in a small drawing, to scale. */
export const Miniature = memo(function Miniature({ container, boxes, palette }: { container: Container; boxes: Placement[]; palette: Palette }) {
  const paths = useMemo(() => sidePaths(boxes, palette.of, container.height_cm * 10), [boxes, palette, container]);
  return <VehicleArt container={container} plain><g className="art-load" transform="scale(.1)">{paths.map((one, index) => <path key={index} d={one.path} fill={one.color} />)}</g></VehicleArt>;
});

interface Name { step: number; x: number; y: number; sku: string; left: number; top: number; width: number; height: number }
/** The number of a step, with the SKU below it where there is room. Where two names would cover each other, the SKU goes first, then the later name. */
function placeNames(names: Array<{ step: number; x: number; y: number; sku: string }>, type: number): Name[] {
  const placed: Name[] = [];
  for (const name of names) {
    for (const sku of name.sku ? [name.sku, ''] : ['']) {
      const half = sku ? sku.length * type * 0.31 + type * 0.35 : type * 0.95;
      const next = { ...name, sku, left: name.x - half, top: name.y - type * (sku ? 1.25 : 0.75), width: half * 2, height: type * (sku ? 2.55 : 1.5) };
      if (placed.some((one) => one.left < next.left + next.width && next.left < one.left + one.width && one.top < next.top + next.height && next.top < one.top + one.height)) continue;
      placed.push(next);
      break;
    }
  }
  return placed;
}

const inside = (box: Placement, x: number, v: number, across: 'y' | 'z', size: 'w' | 'h') => x >= box.x && x <= box.x + box.l && v >= box[across] && v <= box[across] + box[size];

/** Two drawings to scale, from above and from the side. The numbers are loading steps. */
export function PlanView({ t, container, load, boxes: all, shown, steps, items, palette, selected, onSelect }: {
  t: Translator; container: Container; load: Load | null; boxes: Placement[]; shown: number; steps: Step[]; items: ReadonlyMap<string, Item>; palette: Palette; selected: string | null; onSelect: (item: string | null) => void;
}) {
  const long = container.length_cm * 10;
  const wide = container.width_cm * 10;
  const high = container.height_cm * 10;
  const boxes = useMemo(() => all.slice(0, shown), [all, shown]);
  const type = long / 68; // the height of the letters, the same on paper for every container
  const drawing = (kind: 'above' | 'side') => {
    const [across, size, deep] = kind === 'above' ? (['y', 'w', wide] as const) : (['z', 'h', high] as const);
    const sorted = kind === 'above' ? fromAbove(boxes) : fromSide(boxes);
    const top = (box: Placement) => (kind === 'above' ? box.y : high - box.z - box.h);
    // A step is named where its boxes are in front, so no name stands on other goods.
    const names = placeNames(steps.flatMap((step, index) => {
      const own = boxes.slice(step.from, Math.min(step.to, boxes.length));
      if (!own.length || (selected !== null && selected !== step.item_id)) return [];
      const [x0, x1] = [Math.min(...own.map((box) => box.x)), Math.max(...own.map((box) => box.x + box.l))];
      const [v0, v1] = [Math.min(...own.map((box) => box[across])), Math.max(...own.map((box) => box[across] + box[size]))];
      const [x, v] = [(x0 + x1) / 2, (v0 + v1) / 2];
      const front = [...sorted].reverse().find((box) => inside(box, x, v, across, size));
      const room = x1 - x0;
      if (!front || !own.includes(front) || room < type * 1.8 || v1 - v0 < type * 1.3) return [];
      const sku = items.get(step.item_id)?.sku ?? '';
      const fits = room > type * 0.64 * (sku.length + 1) && v1 - v0 > type * 2.7;
      return [{ step: index + 1, x, y: kind === 'above' ? v : high - v, sku: fits ? sku : '' }];
    }), type);
    const range = load?.centre_range_mm;
    const band = kind === 'above' && load && load.centre_mm !== null && range && range[1] - range[0] < long - 1 ? range : null;
    const title = t(kind === 'above' ? 'desk.above' : 'desk.side');
    return (
      <figure>
        <figcaption>{title}</figcaption>
        <svg viewBox={`${-type * 2.2} ${-type * 0.6} ${long + type * 4.4} ${deep + type * (kind === 'above' ? 1.2 : 4.6)}`} role="img" aria-label={title} onClick={() => onSelect(null)}>
          <rect className="plan-floor" width={long} height={deep} />
          {band && <rect className="plan-band" x={band[0]} width={band[1] - band[0]} height={deep} />}
          {sorted.map((box, index) => {
            const item = items.get(box.item_id);
            return (
              <rect key={index} className={`plan-box ${selected && selected !== box.item_id ? 'is-back' : ''}`} x={box.x} y={top(box)} width={box.l} height={box[size]} fill={palette.of(box.item_id)}
                onClick={(event) => { event.stopPropagation(); onSelect(box.item_id); }}><title>{`${item?.sku} · ${item?.name}`}</title></rect>
            );
          })}
          <g className="plan-names" fontSize={type}>
            {names.map((name) => (
              <g key={name.step}>
                <rect x={name.left} y={name.top} width={name.width} height={name.height} />
                <text x={name.x} y={name.y + (name.sku ? -type * 0.12 : type * 0.36)}>{name.step}</text>
                {name.sku && <text className="is-sku" x={name.x} y={name.y + type * 0.95} fontSize={type * 0.9}>{name.sku}</text>}
              </g>
            ))}
          </g>
          {band?.map((edge) => <line key={edge} className="plan-limit" x1={edge} x2={edge} y1="0" y2={deep} />)}
          {kind === 'above' && load && load.centre_mm !== null && (
            <g className={`plan-centre ${load.weight_rules_met ? '' : 'is-over'}`} transform={`translate(${load.centre_mm} ${load.centre_across_mm ?? wide / 2})`}>
              <circle r={type * 0.85} /><path d={`M${-type * 1.5} 0H${type * 1.5}M0 ${-type * 1.5}V${type * 1.5}`} /><title>{t('weight.centre')}</title>
            </g>
          )}
          <rect className="plan-wall" width={long} height={deep} />
          <text className="plan-end" fontSize={type} transform={`translate(${-type * 0.8} ${deep / 2}) rotate(-90)`}>{t('desk.front')}</text>
          <text className="plan-end" fontSize={type} transform={`translate(${long + type * 1.6} ${deep / 2}) rotate(-90)`}>{t('desk.doors')}</text>
          {kind === 'side' && (
            <g className="plan-ruler" fontSize={type}>
              {Array.from({ length: Math.floor(long / 1000) + 1 }, (_, m) => (
                <g key={m}><line x1={m * 1000} x2={m * 1000} y1={deep} y2={deep + type * 0.6} />{(m % 2 === 0 || long < 8000) && <text x={m * 1000} y={deep + type * 1.8}>{t.number(m)} m</text>}</g>
              ))}
              {load?.stages[0]?.axles.filter((axle) => axle.position_mm >= 0 && axle.position_mm <= long).map((axle) => (
                <g key={axle.key} className={`plan-axle ${axle.load_kg > axle.limit_kg + 1 ? 'is-over' : ''}`}>
                  <path d={`M${axle.position_mm} ${deep + type * 2.2} l${type * 0.6} ${type} h${-type * 1.2} Z`} />
                  <text x={axle.position_mm + type * 0.9} y={deep + type * 3.2}>{t(`weight.axle_${axle.key}`)} {t.number(axle.load_kg / 1000, 1, 1)} t</text>
                </g>
              ))}
            </g>
          )}
        </svg>
      </figure>
    );
  };
  // Rows as high as their drawings, so both have the same scale and line up.
  return <div className="plans" style={{ gridTemplateRows: `minmax(0,${wide + type * 1.2}fr) minmax(0,${high + type * 4.6}fr)` }}>{drawing('above')}{drawing('side')}</div>;
}

const NAMED = 3;
/** The load space cut into bays: each filled as high as it is full, with what stands in it. */
export function BaysView({ t, container, bays, chosen, palette, onBay }: { t: Translator; container: Container; bays: Bay[]; chosen: number | null; palette: Palette; onBay: (bay: number | null) => void }) {
  const frame = frameOf(container);
  const { length_cm: long, height_cm: high } = container;
  const each = long / bays.length;
  return (
    <div className="bays" style={{ '--left': `${(-100 * frame.left) / frame.width}%`, '--wide': `${(100 * long) / frame.width}%`, '--count': bays.length } as React.CSSProperties}>
      <VehicleArt container={container}>
        {bays.map((bay) => {
          let floor = high;
          return (
            <g key={bay.number} className={chosen && chosen !== bay.number ? 'is-back' : undefined}>
              {bay.lines.map((line) => { const tall = (high * line.fill) / 100; floor -= tall; return <rect key={line.item.id} className="bay-fill" x={(bay.number - 1) * each + 5} width={each - 10} y={floor} height={tall} fill={palette.of(line.item.id)} />; })}
              {bay.number > 1 && <path className="bay-edge" d={`M${(bay.number - 1) * each} 0V${high}`} />}
            </g>
          );
        })}
      </VehicleArt>
      <ul>
        {bays.map((bay) => (
          <li key={bay.number}>
            <button type="button" aria-pressed={chosen === bay.number} onClick={() => onBay(chosen === bay.number ? null : bay.number)}>
              <span>{t('desk.bay', { number: t.number(bay.number) })}</span><strong>{t.percent(bay.fill)}</strong>
              {bay.lines.length ? (
                <>
                  {bay.lines.slice(0, NAMED).map((line) => <small key={line.item.id}><i className="mark" style={{ background: palette.of(line.item.id) }} />{line.item.sku}</small>)}
                  {bay.lines.length > NAMED && <small>{t('desk.bay_more', { count: t.number(bay.lines.length - NAMED) })}</small>}
                  <small className="bay-kg">{t.number(bay.weight)} kg</small>
                </>
              ) : <small>{t('desk.bay_empty')}</small>}
            </button>
          </li>
        ))}
      </ul>
      <p className="note">{t('desk.bay_note')}</p>
    </div>
  );
}
