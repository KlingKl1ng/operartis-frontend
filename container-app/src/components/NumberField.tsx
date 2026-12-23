import { useState } from 'react';
import { readNumber, writeNumber } from '../../../app-shared/look/numbers';
import type { Translator } from '../i18n';

/** What is typed as a number: null for an empty field, NaN for a text that is none. */
export const typedNumber = (text: string, lang: Translator['lang']) => (text.trim() === '' ? null : readNumber(text, lang) ?? NaN);

/** A number inside a window that is taken over as a whole. The text stays as it was typed; zero is shown as empty. */
export function NumberField({ t, value, label, wrong, placeholder, showZero, first, onChange }: {
  t: Translator; value: number | null; label: string; wrong?: boolean; placeholder?: string; showZero?: boolean; first?: boolean; onChange: (value: number | null) => void;
}) {
  const [text, setText] = useState(() => (value === null || (value === 0 && !showZero) ? '' : writeNumber(value, t.numberLocale)));
  return (
    <input
      type="text" inputMode="decimal" autoComplete="off" data-first={first || undefined} aria-label={label} aria-invalid={wrong || undefined} placeholder={placeholder} value={text}
      onChange={(event) => { setText(event.target.value); onChange(typedNumber(event.target.value, t.lang)); }}
    />
  );
}
