import { useEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { calendarDatePattern, formatForecastDate, parseCalendarDateInput, partialCalendarDateInput } from '../domain/format';
import type { Translator } from '../i18n';

/** A date typed the way the reader writes dates; gives YYYY-MM-DD, or '' while it is not a date. */
export function DateInput({ t, label, value, least, onChange, onInvalid }: { t: Translator; label: string; value: string; least?: string; onChange: (value: string) => void; onInvalid?: (invalid: boolean) => void }) {
  const locale = t.numberLocale;
  const [text, setText] = useState(() => formatForecastDate(value, locale));
  const [touched, setTouched] = useState(false);
  const last = useRef(value);
  const lastLocale = useRef(locale);
  useEffect(() => {
    if (value !== last.current || locale !== lastLocale.current) { setText(formatForecastDate(value, locale)); setTouched(false); onInvalid?.(false); }
    last.current = value;
    lastLocale.current = locale;
  }, [value, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const pattern = calendarDatePattern(locale);
  const invalid = parseCalendarDateInput(text, locale) === null;
  const tooEarly = !invalid && !!value && !!least && value < least;
  const message = tooEarly ? t.dialog('End date cannot be before start date.') : invalid && touched ? t('page.date_invalid', { pattern }) : '';
  const edit = (next: string, input?: HTMLInputElement) => {
    const direct = parseCalendarDateInput(next, locale);
    const display = direct ? formatForecastDate(direct, locale) : partialCalendarDateInput(next, locale);
    const parsed = parseCalendarDateInput(display, locale);
    if (input && display !== next) {
      // Separators are added while typing: the caret stays behind the same digit.
      const digits = next.slice(0, input.selectionStart ?? next.length).replace(/\D/g, '').length;
      let caret = 0;
      let seen = 0;
      while (caret < display.length && seen < digits) { if (/\d/.test(display[caret])) seen++; caret++; }
      input.value = display;
      input.setSelectionRange(caret, caret);
    }
    setText(display);
    setTouched(false);
    last.current = parsed ?? '';
    onInvalid?.(parsed === null);
    onChange(parsed ?? '');
  };
  return (
    <span className="date">
      <span className="date-box">
        <input
          type="text"
          inputMode="numeric"
          aria-label={label}
          aria-invalid={invalid || tooEarly || undefined}
          aria-description={message || undefined}
          placeholder={pattern}
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => edit(event.target.value, event.target)}
          onKeyDown={(event) => {
            const input = event.currentTarget;
            const start = input.selectionStart ?? 0;
            if (start !== input.selectionEnd || event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === 'Backspace' && start > 0 && /[-./]/.test(text[start - 1])) input.setSelectionRange(start - 2, start);
            if (event.key === 'Delete' && /[-./]/.test(text[start] || '')) input.setSelectionRange(start, start + 2);
          }}
          onFocus={() => setTouched(false)}
          onBlur={() => { setTouched(true); if (!invalid) setText(formatForecastDate(value, locale)); }}
        />
        <span className="date-pick">
          <CalendarDays size={17} aria-hidden="true" />
          <input type="date" aria-label={t.dialog(`${label} calendar picker`)} lang={locale === 'en-US' ? 'en-CA' : locale} value={value || ''} onClick={(event) => { try { event.currentTarget.showPicker?.(); } catch { /* The browser opens it by itself. */ } }} onChange={(event) => { edit(event.target.value); setText(formatForecastDate(event.target.value, locale)); }} />
        </span>
      </span>
      {message && <small className="is-wrong" role="alert">{message}</small>}
    </span>
  );
}
