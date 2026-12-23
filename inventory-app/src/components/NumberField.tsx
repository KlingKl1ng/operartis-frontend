import { useEffect, useState, type KeyboardEvent } from 'react';
import { typedNumber } from '../domain/openOrders';

const written = (value: number | null | undefined) => (value == null ? '' : String(value));

/**
 * A number that is taken over when the field is left or Enter is pressed. Escape brings the old value back, and so
 * does a value that is not accepted. Emptied, it gives null where `clearable`, else the old value comes back.
 */
export function NumberField({ label, value, placeholder, accept, onCommit, clearable, disabled, className, id }: {
  label: string;
  value: number | null | undefined;
  placeholder?: string;
  /** The typed number as the value to keep, or null when it is not acceptable. */
  accept: (typed: number) => number | null;
  onCommit: (value: number | null) => void;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  const [text, setText] = useState(written(value));
  useEffect(() => setText(written(value)), [value]);
  const typed = typedNumber(text);
  const kept = typed === null ? null : accept(typed);
  const wrong = text.trim() !== '' && kept === null;
  const commit = () => {
    if (text === written(value)) return;
    if (wrong || (text.trim() === '' && !clearable)) { setText(written(value)); return; }
    onCommit(kept);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
    // Escape gives up what was typed first; only then it closes the window around the field.
    else if (event.key === 'Escape' && text !== written(value)) { event.preventDefault(); setText(written(value)); }
  };
  return <input id={id} type="text" inputMode="decimal" autoComplete="off" className={className} aria-label={label} aria-invalid={wrong || undefined} placeholder={placeholder} value={text} disabled={disabled} onChange={(event) => setText(event.target.value)} onBlur={commit} onKeyDown={onKeyDown} />;
}
