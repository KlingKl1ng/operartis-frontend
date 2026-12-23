import type { ReactNode } from 'react';
import type { Container } from '../domain/types';
import { cabLines, cabOf, coolerOf, even, FLOOR, underOf, type Cab as CabSize } from '../domain/vehicle';

export interface Frame { left: number; top: number; width: number; height: number }

/** The drawing's edges in centimetres. The load space begins at 0, 0. */
export function frameOf(container: Container): Frame {
  const { length_cm: long, height_cm: high, kind } = container;
  if (kind === 'container') return { left: -12, top: -14, width: long + 24, height: high + 34 };
  const cab = cabOf(container);
  const left = cab.front - 14;
  const top = Math.min(-14, high + FLOOR - cab.roof - cab.spoiler - 8);
  return { left, top, width: underOf(container).end - left + 16, height: high + FLOOR + 4 - top };
}

/** A wheel of one metre. A driven one is hollow, the others show their bolts. */
function Wheel({ x, driven, plain }: { x: number; driven?: boolean; plain: boolean }) {
  return (
    <g transform={`translate(${x} -50)`}>
      <circle className="art-tyre" r="49" />
      <circle className="art-rim" r="29" />
      {driven && <circle className="art-steel" r="23" />}
      {driven && <circle className="art-rim" r="16" />}
      {!plain && <circle className="art-seam" r="23" />}
      {!plain && !driven && <circle className="art-bolts" r="17.5" />}
      {!plain && <circle className="art-seam" r="9" />}
    </g>
  );
}

/** A cab over the engine. It begins at 0, the road is at 0 and up is negative. */
function Cab({ cab, plain }: { cab: CabSize; plain: boolean }) {
  const lines = cabLines(cab);
  const { roof } = cab;
  return (
    <>
      <path className="art-pane" d={lines.arch} />
      {lines.spoiler && <path className="art-cab" d={lines.spoiler} />}
      <path className="art-cab" d={lines.shell} />
      <path className="art-pane" d={lines.screen} />
      <path className="art-pane" d={lines.window} />
      <rect className="art-steel" x="11" y={56 - roof} width="13" height="50" rx="4" />
      {!plain && (
        <>
          <path className="art-seam" d={lines.seams} />
          <path className="art-handle" d={`M24 ${60 - roof}H42M103 -148H115`} />
          <path className="art-pane" d={lines.steps} />
          <path className="art-lamp" d="M1 -84L22 -80Q26 -79 25 -74L22 -64H1Z" />
        </>
      )}
    </>
  );
}

/** What carries the load space: frame, tank, guards and wheels. The road is at 0 and up is negative. */
function Under({ container, plain }: { container: Container; plain: boolean }) {
  const long = container.length_cm;
  const { semi, front, drive, behind, end, leg, tank, guard } = underOf(container);
  const [guardFrom, guardTo] = [guard.from, guard.to];
  const arches = [...new Set([drive, ...behind])];
  return (
    <>
      {semi ? (
        <>
          <path className="art-steel" d={`M${front} -100H${drive + 98}l-6 20H${front}z`} />
          <path className="art-part" d={`M${drive - 95} -100h150l-14 -14h-122z`} />
          <path className="art-steel" d={leg + 60 < end ? `M18 -116H${end}V-87H${leg - 20}l-42 -15H18z` : `M18 -116H${end}v14H18z`} />
          {leg + 60 < behind[0] && <path className="art-leg" d={`M${leg} -87v62M${leg - 12} -23h24`} />}
        </>
      ) : (
        <>
          <path className="art-steel" d={`M${front} -104H${end - 14}v20H${front}z`} />
          <path className="art-part" d={`M0 -116H${long}v8H0z`} />
        </>
      )}
      <rect className="art-part" {...tank} rx="8" />
      {!plain && <path className="art-strap" d={[0.24, 0.76].map((at) => `M${Math.round(tank.x + tank.width * at)} ${tank.y}v${tank.height}`).join('')} />}
      {guardTo - guardFrom > 60 && (
        <>
          {!plain && <path className="art-strap" d={[guardFrom + 22, ...(guardTo - guardFrom > 220 ? [(guardFrom + guardTo) / 2] : []), guardTo - 22].map((x) => `M${x} -87V-44`).join('')} />}
          <path className="art-guard" d={`M${guardFrom} -74H${guardTo}M${guardFrom} -48H${guardTo}`} />
        </>
      )}
      {!plain && <path className="art-arch" d={arches.map((x) => `M${x - 59} -62A59 59 0 0 1 ${x + 59} -62`).join('')} />}
      <path className="art-strap" d={`M${end - 30} -86l14 38`} />
      <path className="art-part" d={`M${end - 26} -52h24v11h-24zM${end - 13} -84h11v15h-11z`} />
      {semi && <Wheel x={drive} driven plain={plain} />}
      {behind.map((x) => <Wheel key={x} x={x} driven={!semi} plain={plain} />)}
    </>
  );
}

/** A container or truck from the side, to scale, one unit for one centimetre. `children` are drawn in the load space,
    which then shows as if its wall were cut away. `plain` leaves out what is too fine for a small picture. */
export function VehicleArt({ container, children, className = '', label, plain = false }: { container: Container; children?: ReactNode; className?: string; label?: string; plain?: boolean }) {
  const { length_cm: long, height_cm: high, kind, reefer } = container;
  const frame = frameOf(container);
  const box = `${frame.left} ${frame.top} ${frame.width} ${frame.height}`;
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  if (kind === 'container') {
    const castings = [[-10, -11], [long - 8, -11], [-10, high + 5], [long - 8, high + 5]];
    return (
      <svg className={`art ${className}`} viewBox={box} {...named}>
        <path className="art-post" d={`M-9 -10H${long + 9}V${high + 16}H-9z`} />
        <rect className="art-body" width={long} height={high} />
        {!children && (reefer
          ? <path className="art-rib" d={even(0, long, 116).map((x) => `M${x} 0V${high}`).join('')} />
          : <path className="art-wave" d={[0, ...even(0, long, 28)].map((x) => `M${x + 10} 7h5l3 6V${high - 13}l-3 6h-5l-3 -6V13z`).join('')} />)}
        {children}
        <rect className="art-line" width={long} height={high} />
        {!plain && long < 700 && <path className="art-pane" d={`M${long / 2 - 120} ${high + 5}h36v8h-36zM${long / 2 + 84} ${high + 5}h36v8h-36z`} />}
        <path className="art-cast" d={castings.map(([x, y]) => `M${x} ${y}h18v12h-18z`).join('')} />
        {!plain && <path className="art-pane" d={castings.map(([x, y]) => `M${x + 6} ${y + 4}h6v4h-6z`).join('')} />}
      </svg>
    );
  }
  const semi = kind === 'trailer';
  const cab = cabOf(container);
  const road = high + FLOOR;
  const seams = semi && !reefer ? even(0, long, 62) : even(0, long, semi ? 230 : 245);
  const cooler = coolerOf(container);
  return (
    <svg className={`art ${className}`} viewBox={box} {...named}>
      <path className="art-road" d={`M${frame.left} ${road}h${frame.width}`} />
      <g transform={`translate(0 ${road})`}><Under container={container} plain={plain} /></g>
      {cooler > 0 && <path className="art-part" d={`M-6 6H-20Q-30 6 -30 16V${cooler}H-6z`} />}
      <rect className="art-wall" x="-6" y="-7" width={long + 12} height={high + 12} rx="3" />
      <rect className="art-body" width={long} height={high} />
      {!children && <path className="art-rib" d={seams.map((x) => `M${x} 0V${high}`).join('')} />}
      {!children && semi && !reefer && <path className="art-buckle" d={seams.map((x) => `M${x} ${high - 24}V${high + 6}`).join('')} />}
      {children}
      <rect className="art-line" width={long} height={high} />
      <g transform={`translate(${cab.front} ${road})`}>
        <Cab cab={cab} plain={plain} />
        <Wheel x={cab.axle} plain={plain} />
      </g>
    </svg>
  );
}
