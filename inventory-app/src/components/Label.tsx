import type { ReactNode } from 'react';

/**
 * Text for an upper-cased label. Greek symbols (α, β, σ, λ) are kept as
 * written: upper-casing would turn α into Α, which reads as a Latin A. An
 * index written as "α_c" is set as a subscript.
 */
export function label(text: string): ReactNode {
  return text.split(/([α-ω]+(?:_[a-z])?)/).map((part, index) => {
    if (index % 2 === 0) return part;
    const [symbol, sub] = part.split('_');
    return <span key={index} className="inv-greek">{symbol}{sub && <sub>{sub}</sub>}</span>;
  });
}
