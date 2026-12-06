import type { ReactNode } from 'react';

/**
 * Text for an upper-cased label. Greek symbols (α, β, σ, λ) are kept as
 * written: upper-casing would turn α into Α, which reads as a Latin A. An
 * index written as "α_c" is set as a subscript. A one-letter symbol in
 * brackets, "(q)" or "(S)", keeps its case too: q and Q are different things.
 */
export function label(text: string): ReactNode {
  return text.split(/([α-ω]+(?:_[a-z])?|\([A-Za-z]\))/).map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('(')) return <span key={index} className="inv-greek">{part}</span>;
    const [symbol, sub] = part.split('_');
    return <span key={index} className="inv-greek">{symbol}{sub && <sub>{sub}</sub>}</span>;
  });
}
