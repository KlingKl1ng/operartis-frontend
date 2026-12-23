import type { ReactNode } from 'react';

/** A text with its symbols: an index written as "α_c" is set as a subscript. */
export function label(text: string): ReactNode {
  return text.split(/([α-ω]+_[a-z])/).map((part, index) => {
    if (index % 2 === 0) return part;
    const [symbol, sub] = part.split('_');
    return <span key={index}>{symbol}<sub>{sub}</sub></span>;
  });
}
