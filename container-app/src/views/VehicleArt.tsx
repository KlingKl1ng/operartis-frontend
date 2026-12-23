import type { ReactNode } from 'react';
import type { Container } from '../domain/types';

export interface Frame { left: number; top: number; width: number; height: number }

const place = (container: Container, key: string, usual: number) => container.axles?.groups.find((axle) => axle.key === key)?.position_cm ?? usual;

/** The drawing's edges in centimetres. The load space begins at 0, 0. */
export function frameOf(container: Container): Frame {
  const { length_cm: long, height_cm: high, kind } = container;
  if (kind === 'container') return { left: -10, top: -10, width: long + 20, height: high + 24 };
  const front = kind === 'trailer' ? place(container, 'steer', -115) - 130 : place(container, 'front', -115) - 95;
  const top = kind === 'trailer' ? -44 : -34;
  return { left: front - 12, top, width: long - front + 24, height: high + 126 - top };
}

/** A container or truck from the side, to scale, one unit for one centimetre. `children` are drawn in the load space. */
export function VehicleArt({ container, children, className = '', label }: { container: Container; children?: ReactNode; className?: string; label?: string }) {
  const { length_cm: long, height_cm: high, kind } = container;
  const frame = frameOf(container);
  const box = `${frame.left} ${frame.top} ${frame.width} ${frame.height}`;
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  if (kind === 'container') {
    return (
      <svg className={`art ${className}`} viewBox={box} {...named}>
        <rect className="art-body" width={long} height={high} />
        <path className="art-rib" d={Array.from({ length: Math.ceil(long / 40) - 1 }, (_, n) => `M${(n + 1) * 40} 0V${high}`).join('')} />
        {children}
        <rect className="art-line" width={long} height={high} />
        <path className="art-dark" d={`M-4 ${high}h${long + 8}v10h${-long - 8}z`} />
      </svg>
    );
  }
  const semi = kind === 'trailer';
  const steer = semi ? place(container, 'steer', -115) : place(container, 'front', -115);
  const [front, deep, tall] = semi ? [steer - 130, 215, 305] : [steer - 95, 195, 265];
  const floor = high + 74;
  const roof = floor - tall;
  const wheels = semi ? [steer, place(container, 'drive', 220), ...[-125, 0, 125].map((from) => place(container, 'trailer', long * 0.7) + from)] : [steer, place(container, 'rear', long * 0.62)];
  return (
    <svg className={`art ${className}`} viewBox={box} {...named}>
      <path className="art-dark" d={`M0 ${high + 4}h${long}v16h${-long}zM${semi ? steer : front + 60} ${high + 40}h${semi ? place(container, 'drive', 220) - steer + 60 : long - front - 80}v18h${-(semi ? place(container, 'drive', 220) - steer + 60 : long - front - 80)}z`} />
      <path className="art-dark" d={`M${front + deep} ${floor}V${roof}H${front + 40}L${front} ${roof + tall * 0.5}V${floor}Z`} />
      <path className="art-glass" d={`M${front + deep * 0.6} ${roof + 30}H${front + 52}L${front + 20} ${roof + tall * 0.48}H${front + deep * 0.6}Z`} />
      <rect className="art-body" width={long} height={high} />
      {children}
      <rect className="art-line" width={long} height={high} />
      {wheels.map((x) => <g key={x}><circle className="art-wheel" cx={x} cy={high + 74} r="47" /><circle className="art-hub" cx={x} cy={high + 74} r="17" /></g>)}
    </svg>
  );
}
