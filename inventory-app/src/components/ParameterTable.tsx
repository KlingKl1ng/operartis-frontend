import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { Params } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** One product's row: what it has of its own, and what applies where it has nothing. */
export interface ParameterRow {
  sku: string;
  own: Partial<Params>;
  /** The values for all products, shown in grey in an empty cell. */
  shared: Params;
}

/** A change of one cell: the new value, or null to take the product's own value away. */
export type ParameterChange =
  | { key: 'initialStock' | 'moqValue' | 'reviewPeriod' | 'serviceLevel'; value: number | null }
  | { key: 'leadTimeDays'; value: number | null };

interface Column {
  key: ParameterChange['key'];
  label: TextKey;
  /** The value as shown in the cell (the service level in percent). */
  shown: (params: Partial<Params>) => number | undefined;
  /** What the user typed, as the value to keep; null if it is not acceptable. */
  accept: (typed: number) => number | null;
}

const whole = (low: number, high: number) => (typed: number) => (Number.isInteger(typed) && typed >= low && typed <= high ? typed : null);

const COLUMNS: Column[] = [
  { key: 'initialStock', label: 'initialStock', shown: (params) => params.initialStock ?? undefined, accept: (typed) => (typed >= 0 ? typed : null) },
  {
    key: 'leadTimeDays', label: 'leadTimeDays',
    shown: (params) => (params.leadTimeConfig?.type === 'deterministic' ? params.leadTimeConfig.deterministicValue : undefined),
    accept: whole(1, 3650),
  },
  { key: 'moqValue', label: 'minOrderQty', shown: (params) => params.moqValue, accept: (typed) => (typed >= 0 ? typed : null) },
  { key: 'reviewPeriod', label: 'reviewPeriod', shown: (params) => params.reviewPeriod, accept: whole(1, 365) },
  {
    key: 'serviceLevel', label: 'serviceLevelPercent',
    shown: (params) => (params.serviceLevel == null ? undefined : Math.round(params.serviceLevel * 1000) / 10),
    accept: (typed) => (typed > 50 && typed < 100 ? typed / 100 : null),
  },
];

const parse = (text: string) => {
  const number = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(number) ? number : null;
};

/**
 * A cell that keeps what is typed until the user leaves it (or presses Enter):
 * a valid number becomes the product's own value, an empty cell takes it away,
 * anything else is dropped.
 */
function Cell({ own, placeholder, missing, column, sku, onChange, label }: {
  own: number | undefined;
  placeholder: string;
  /** Neither the product nor "all products" has a value, and one is needed. */
  missing: boolean;
  column: Column;
  sku: string;
  onChange: (sku: string, change: ParameterChange) => void;
  label: string;
}) {
  const text = own === undefined ? '' : String(own);
  const [draft, setDraft] = useState(text);
  useEffect(() => setDraft(text), [text]);

  const typed = parse(draft);
  const invalid = draft.trim() !== '' && (typed === null || column.accept(typed) === null);
  const commit = () => {
    if (draft.trim() === '') {
      if (own !== undefined) onChange(sku, { key: column.key, value: null } as ParameterChange);
      return;
    }
    const value = typed === null ? null : column.accept(typed);
    if (value === null) setDraft(text);
    else if (typed !== own) onChange(sku, { key: column.key, value } as ParameterChange);
  };

  return (
    <input
      className={`inv-param-cell ${own === undefined ? '' : 'is-own'} ${missing ? 'is-missing' : ''}`}
      type="text"
      inputMode="decimal"
      value={draft}
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={invalid || undefined}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') { setDraft(text); event.currentTarget.blur(); }
      }}
    />
  );
}

/**
 * The planning parameters of every product in one table, for the values a
 * forecast cannot know. Larger lists go through the Excel sheet: download it
 * with the products listed, fill it in, upload it.
 */
export function ParameterTable({ rows, onChange, onOpen, onDownload, onUpload, working, t }: {
  rows: ParameterRow[];
  onChange: (sku: string, change: ParameterChange) => void;
  onOpen: (sku: string) => void;
  onDownload: () => void;
  onUpload: (file: File) => void;
  /** A sheet is being created or read. */
  working: boolean;
  t: Translator;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const withStock = rows.filter((row) => row.own.initialStock != null).length;
  const withoutStock = rows.filter((row) => row.own.initialStock == null && row.shared.initialStock == null).length;

  return (
    <div className="inv-overview">
      <input
        ref={fileInput}
        type="file"
        accept=".xlsx,.csv"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onUpload(file);
        }}
      />
      <div className="inv-overview-head">
        <h2>{t('parameterTableTitle')}</h2>
        <span className={`ops-pill ${withStock === rows.length ? 'is-good' : 'is-warn'}`}>
          {t('ownStockCount', t.format.number(withStock, 0, 0), t.format.number(rows.length, 0, 0))}
        </span>
        {withoutStock > 0 && <span className="ops-pill is-bad">{t('withoutStockCount', t.format.number(withoutStock, 0, 0))}</span>}
        <span className="inv-param-actions">
          <button className="ops-button is-quiet is-small" type="button" onClick={onDownload} disabled={working}>
            <Download size={13} /> {t('downloadSheet')}
          </button>
          <button className="ops-button is-quiet is-small" type="button" onClick={() => fileInput.current?.click()} disabled={working}>
            <Upload size={13} /> {t('uploadSheet')}
          </button>
        </span>
      </div>
      <p className="inv-hint inv-param-hint">{t('parameterTableHint')}</p>
      <div className="inv-table-scroll ops-scroller">
        <table className="inv-table inv-param-table">
          <thead>
            <tr>
              <th>{t('skuId')}</th>
              {COLUMNS.map((column) => <th key={column.key} className="is-number">{t(column.label)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ sku, own, shared }) => (
              <tr key={sku}>
                <td>
                  <div className="inv-cell-sku">
                    <button type="button" onClick={() => onOpen(sku)}>{sku}</button>
                  </div>
                </td>
                {COLUMNS.map((column) => {
                  // A lead time that varies cannot be typed into one cell; it is set on the product's tab.
                  const varies = column.key === 'leadTimeDays' && own.leadTimeConfig !== undefined && own.leadTimeConfig.type !== 'deterministic';
                  const sharedShown = column.shown(shared);
                  return (
                    <td key={column.key} className="is-number">
                      {varies ? (
                        <button type="button" className="inv-param-varies" onClick={() => onOpen(sku)} title={t('leadTimeVariesHint')}>{t('leadTimeVaries')}</button>
                      ) : (
                        <Cell
                          own={column.shown(own)}
                          placeholder={sharedShown !== undefined ? t.format.number(sharedShown, 0, 2) : column.key === 'initialStock' ? '—' : t('leadTimeVaries')}
                          missing={column.key === 'initialStock' && sharedShown === undefined && column.shown(own) === undefined}
                          column={column}
                          sku={sku}
                          onChange={onChange}
                          label={`${sku}: ${t(column.label)}`}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
