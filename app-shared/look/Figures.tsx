import type { ReactNode } from 'react';

/** A table of figures that scrolls inside its own frame on a narrow screen. */
export function Figures({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <div className="scroll" tabIndex={0} role="region" aria-label={label}><table className={`figures ${className}`} aria-label={label}>{children}</table></div>;
}
