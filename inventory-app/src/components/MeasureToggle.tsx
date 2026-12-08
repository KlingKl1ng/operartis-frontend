import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { MEASURE_SYMBOL, SERVICE_MEASURES } from '../domain/params';
import type { ServiceMeasure } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { label as symbols } from './Label';

export const MEASURE_HINT: Record<ServiceMeasure, TextKey> = { cycle: 'measureCycleHint', period: 'measurePeriodHint', fill: 'measureFillHint' };

/**
 * What a service target counts: cycles without a stockout (α_c), days without
 * one (α_p), or demand delivered from stock (β). One choice for all products,
 * set in the sidebar or the parameter table's first row; a product's own in its
 * row of the table. A small button with the chosen symbol, and the three
 * measures with what they count in its list.
 */
export function MeasureDropdown({ value, onChange, up = false, inherited = false, mixed = false, onReset, t }: {
  value: ServiceMeasure;
  onChange: (measure: ServiceMeasure) => void;
  /** Open the list above the button: for the end of the sidebar, where there is no room below. */
  up?: boolean;
  /** A product's row that uses the default's measure: shown in grey, as the table's other inherited values. */
  inherited?: boolean;
  /** The ticked products count different measures: the button shows a dash, and the list ticks none. */
  mixed?: boolean;
  /** A product's own measure can be given up again: the list ends with the way back to the default. */
  onReset?: () => void;
  t: Translator;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    // Escape closes the list only, not the popup the table is in.
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className="inv-measure-dropdown" ref={root}>
      <button
        type="button"
        className={`inv-measure-button ${inherited || mixed ? 'is-inherited' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t('targetMeasure')}: ${mixed ? t('mixedValues') : MEASURE_SYMBOL[value]}`}
        title={mixed ? t('mixedValues') : t(MEASURE_HINT[value])}
        onClick={() => setOpen((current) => !current)}
      >
        {mixed ? '—' : symbols(MEASURE_SYMBOL[value])}
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <span className={`inv-measure-list ${up ? 'is-up' : ''}`} role="listbox" aria-label={t('targetMeasure')}>
          {SERVICE_MEASURES.map((measure) => (
            <button
              key={measure}
              type="button"
              role="option"
              aria-selected={!mixed && measure === value}
              className={!mixed && measure === value ? 'is-active' : ''}
              onClick={() => { onChange(measure); setOpen(false); }}
            >
              <span>{symbols(t(MEASURE_HINT[measure]))}</span>
              {measure === value && !inherited && !mixed && <Check size={13} aria-hidden="true" />}
            </button>
          ))}
          {onReset && !inherited && (
            <button type="button" className="inv-measure-reset" onClick={() => { onReset(); setOpen(false); }}>
              <span>{t('useDefaultValue')}</span>
            </button>
          )}
        </span>
      )}
    </span>
  );
}
