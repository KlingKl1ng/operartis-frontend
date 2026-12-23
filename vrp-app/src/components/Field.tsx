import { useEffect, useState, type KeyboardEvent } from 'react';

/**
 * A value that is taken over when the field is left or Enter is pressed. Escape brings the old value back, and so does
 * a text that cannot be read as a value. A text left as it was keeps the value exactly, also where it is shown rounded.
 */
export function Field<T>({ label, value, write, read, onCommit, className, numeric, wrong }: {
  label: string;
  value: T;
  write: (value: T) => string;
  /** The typed text as a value, or null when it cannot be one. */
  read: (text: string) => T | null;
  onCommit: (value: T) => void;
  className?: string;
  numeric?: boolean;
  /** The value itself is at odds with another one. */
  wrong?: boolean;
}) {
  const written = write(value);
  const [text, setText] = useState(written);
  useEffect(() => setText(written), [written]);
  const typed = text === written ? value : read(text);
  const commit = () => {
    if (text === written) return;
    if (typed === null) { setText(written); return; }
    // Typed differently but read as the same value: 9:0 and 09:00.
    if (write(typed) === written) setText(written);
    onCommit(typed);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
    // Escape gives up what was typed first; only then it closes the window around the field.
    else if (event.key === 'Escape' && text !== written) { event.preventDefault(); setText(written); }
  };
  return <input type="text" inputMode={numeric ? 'decimal' : undefined} autoComplete="off" className={className} aria-label={label} aria-invalid={typed === null || wrong || undefined} value={text} onChange={(event) => setText(event.target.value)} onBlur={commit} onKeyDown={onKeyDown} />;
}
