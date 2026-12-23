import type { ReactNode } from 'react';

/**
 * A word of the sentence that can be changed. It is a button for the keyboard and for screen readers, but not a
 * <button>: browsers draw that as a block, so a long one would not wrap with the rest of the sentence.
 */
export function Word({ title, open, disabled, file, wrong, onClick, children }: {
  title: string;
  /** Says whether the settings it opens (#setup) are open; leave it out where it opens a window. */
  open?: boolean;
  disabled?: boolean; file?: boolean; wrong?: boolean; onClick: () => void; children: ReactNode;
}) {
  const act = () => { if (!disabled) onClick(); };
  return (
    <span
      role="button"
      tabIndex={0}
      className={`word${file ? ' is-file' : ''}${wrong ? ' is-wrong' : ''}`}
      title={title}
      aria-expanded={open}
      aria-controls={open === undefined ? undefined : 'setup'}
      aria-disabled={disabled || undefined}
      onClick={act}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); act(); } }}
    >{children}</span>
  );
}
