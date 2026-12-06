import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { leadTimeMean, MEASURE_SYMBOL } from '../domain/params';
import type { LeadTimeConfig, LeadTimeType, OpenOrder, Params, Policy, ServiceMeasure } from '../domain/types';
import { label as symbols } from './Label';
import { MEASURE_HINT, MeasureDropdown } from './MeasureToggle';
import { openOrdersTotal } from './OpenOrders';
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
  | { key: 'initialStock' | 'backorders' | 'moqValue' | 'orderQuantity' | 'reviewPeriod' | 'serviceLevel'; value: number | null }
  | { key: 'leadTimeDays'; value: number | null }
  | { key: 'serviceMeasure'; value: ServiceMeasure | null };

interface Column {
  /** 'openOrders' is a list: it has a cell of its own, opened in an editor. */
  key: Exclude<ParameterChange['key'], 'serviceMeasure'> | 'openOrders';
  label: TextKey;
  /** What the column means, where its name does not say it. */
  hint?: TextKey;
  /** A fact of each product: there is no default to fall back on. */
  productOnly?: boolean;
  /** Shown only for this policy. */
  policy?: Policy;
  /** What an empty cell means where there is no default either. */
  empty?: TextKey;
  /** The value as shown in the cell (the service level in percent). */
  shown: (params: Partial<Params>) => number | undefined;
  /** What the user typed, as the value to keep; null if it is not acceptable. */
  accept: (typed: number) => number | null;
}

const whole = (low: number, high: number) => (typed: number) => (Number.isInteger(typed) && typed >= low && typed <= high ? typed : null);

const COLUMNS: Column[] = [
  { key: 'initialStock', label: 'initialStock', hint: 'initialStockHint', shown: (params) => params.initialStock ?? undefined, accept: (typed) => (typed >= 0 ? typed : null) },
  { key: 'openOrders', label: 'openOrders', hint: 'openOrdersHint', productOnly: true, shown: () => undefined, accept: () => null },
  { key: 'backorders', label: 'backorders', hint: 'backordersHint', productOnly: true, shown: (params) => params.backorders || undefined, accept: (typed) => (typed >= 0 ? typed : null) },
  {
    key: 'leadTimeDays', label: 'leadTimeDays',
    shown: (params) => (params.leadTimeConfig?.type === 'deterministic' ? params.leadTimeConfig.deterministicValue : undefined),
    accept: whole(1, 3650),
  },
  // (r, s, q): the fixed quantity of one order. Empty: the forecast demand of one order interval.
  { key: 'orderQuantity', label: 'orderQuantity', hint: 'orderQuantityHint', policy: 'rsq', empty: 'orderQuantityAuto', shown: (params) => params.orderQuantity || undefined, accept: (typed) => (typed > 0 ? typed : null) },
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
type NumericColumn = Column & { key: ParameterChange['key'] };

function Cell({ own, placeholder, missing, required, column, sku, onChange, label }: {
  own: number | undefined;
  placeholder: string;
  /** Neither the product nor "all products" has a value, and one is needed. */
  missing: boolean;
  /** The value cannot be taken away (a default every product may fall back on): an emptied cell shows it again. */
  required?: boolean;
  column: NumericColumn;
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
      if (required) setDraft(text);
      else if (own !== undefined) onChange(sku, { key: column.key, value: null } as ParameterChange);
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
 * The open orders of a row: how many and how much, or a dash. It opens the
 * editor, because a list of orders does not fit a cell.
 */
function OpenOrdersCell({ orders, name, onEdit, t }: { orders: OpenOrder[] | undefined; name: string; onEdit: () => void; t: Translator }) {
  const count = orders?.length ?? 0;
  return (
    <span className="inv-param-lt">
      <button
        type="button"
        className={`inv-param-leadtime ${count ? '' : 'is-empty'}`}
        onClick={onEdit}
        title={t('openOrdersEdit')}
        aria-label={`${name}: ${t('openOrders')}, ${count ? `${t.format.number(count, 0, 0)} ${t('orders')}, ${t.format.number(openOrdersTotal(orders), 0, 2)}` : t('openOrdersNone')}`}
      >
        {count > 0 ? (
          <>
            <small>{t.format.number(count, 0, 0)} {t('orders')}</small>
            <b>{t.format.number(openOrdersTotal(orders), 0, 2)}</b>
          </>
        ) : <b>—</b>}
      </button>
    </span>
  );
}

const LEAD_TIME_KIND: Record<LeadTimeType, TextKey> = {
  deterministic: 'deterministicFixed', value: 'customDiscrete', poisson: 'poisson', binomial: 'binomial', uniform: 'discreteUniform',
};

/**
 * A lead time in days, whatever its type: the fixed value, the range of a
 * uniform one, otherwise the expected value marked "≈".
 */
export function leadTimeDays(config: LeadTimeConfig, t: Translator): string {
  if (config.type === 'deterministic') return t.format.number(config.deterministicValue, 0, 0);
  if (config.type === 'uniform') return `${t.format.number(config.uniformMin, 0, 0)}–${t.format.number(config.uniformMax, 0, 0)}`;
  return `≈ ${t.format.number(leadTimeMean(config), 0, 1)}`;
}

/** A product's measure as a symbol before its service level: grey where it is the default's. */
function MeasureMark({ measure, own, t }: { measure: ServiceMeasure; own: boolean; t: Translator }) {
  return <span className={`inv-param-measure ${own ? '' : 'is-inherited'}`} title={t(MEASURE_HINT[measure])}>{symbols(MEASURE_SYMBOL[measure])}</span>;
}

/**
 * The lead-time cell of a row: its type and its days ("Fixed 14", "Discrete
 * Uniform 7–21"). A lead time is more than a number, so the cell is not typed
 * into: a click opens the editor, where it is made fixed or varying. A product
 * without its own shows the default's in grey.
 */
function LeadTimeCell({ config, fallback, column, name, onEdit, t }: {
  /** The row's own lead time; undefined for a product that uses the default. */
  config: LeadTimeConfig | undefined;
  /** The default a product falls back on; undefined in the default row itself. */
  fallback: LeadTimeConfig | undefined;
  column: NumericColumn;
  /** The row's name, for labels. */
  name: string;
  onEdit: () => void;
  t: Translator;
}) {
  const shown = config ?? fallback;
  const kind = shown ? t(LEAD_TIME_KIND[shown.type]) : '';
  const days = shown ? leadTimeDays(shown, t) : '—';
  return (
    <span className="inv-param-lt">
      <button
        type="button"
        className={`inv-param-leadtime ${config ? '' : 'is-inherited'}`}
        onClick={onEdit}
        title={t('leadTimeEdit')}
        aria-label={`${name}: ${t(column.label)}, ${kind} ${days}${config ? '' : ` (${t('defaultRow')})`}`}
      >
        {kind && <small>{kind}</small>}
        <b>{days}</b>
      </button>
    </span>
  );
}

/**
 * The planning parameters of every product in one table, for the values a
 * forecast cannot know. Larger lists go through the Excel sheet: download it
 * with the products listed, fill it in, upload it.
 */
export function ParameterTable({ rows, shared, onSharedChange, onEditLeadTime, onEditOpenOrders, onChange, onOpen, onDownload, onUpload, working, t }: {
  rows: ParameterRow[];
  /** The defaults: what a product without a value of its own runs with. They are the table's first row. */
  shared: Params;
  onSharedChange: (change: ParameterChange) => void;
  /** Open the lead-time editor for a product, or (null) for the default: a lead time that varies does not fit a cell. */
  onEditLeadTime: (sku: string | null) => void;
  /** Open the editor of a product's open orders. */
  onEditOpenOrders: (sku: string) => void;
  onChange: (sku: string, change: ParameterChange) => void;
  onOpen: (sku: string) => void;
  onDownload: () => void;
  onUpload: (file: File) => void;
  /** A sheet is being created or read. */
  working: boolean;
  t: Translator;
}) {
  // The columns of the policy the input runs with.
  const columns = COLUMNS.filter((column) => !column.policy || column.policy === shared.policy);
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
              {columns.map((column) => <th key={column.key} className="is-number" title={column.hint ? t(column.hint) : undefined}>{symbols(t(column.label))}</th>)}
            </tr>
          </thead>
          <tbody>
            {/* The defaults, each above the column it applies to: the grey figures below are these. */}
            <tr className="inv-param-default-row">
              <td>
                <div className="inv-param-default-name">
                  <strong>{t('defaultRow')}</strong>
                  <span>{t('defaultRowHint')}</span>
                </div>
              </td>
              {columns.map((column) => (
                <td key={column.key} className="is-number">
                  {column.productOnly ? (
                    // No default: every product has its own, or none.
                    <span className="inv-param-none" title={t('perProductOnly')}>{t('perProductShort')}</span>
                  ) : column.key === 'leadTimeDays' ? (
                    <LeadTimeCell
                      config={shared.leadTimeConfig}
                      fallback={undefined}
                      column={column as NumericColumn}
                      name={t('defaultRow')}
                      onEdit={() => onEditLeadTime(null)}
                      t={t}
                    />
                  ) : (
                    <span className="inv-param-lt">
                      {/* What the target counts, for all products: the same setting as in the sidebar. */}
                      {column.key === 'serviceLevel' && (
                        <MeasureDropdown value={shared.serviceMeasure} onChange={(measure) => onSharedChange({ key: 'serviceMeasure', value: measure })} t={t} />
                      )}
                      <Cell
                        own={column.shown(shared)}
                        placeholder={column.empty ? t(column.empty) : '—'}
                        missing={false}
                        required={column.key !== 'initialStock' && column.key !== 'orderQuantity'}
                        column={column as NumericColumn}
                        sku=""
                        onChange={(_sku, change) => onSharedChange(change)}
                        label={`${t('defaultRow')}: ${t(column.label)}`}
                      />
                    </span>
                  )}
                </td>
              ))}
            </tr>
            {rows.map(({ sku, own, shared: fallback }) => (
              <tr key={sku}>
                <td>
                  <div className="inv-cell-sku">
                    <button type="button" onClick={() => onOpen(sku)}>{sku}</button>
                  </div>
                </td>
                {columns.map((column) => {
                  const sharedShown = column.shown(fallback);
                  return (
                    <td key={column.key} className="is-number">
                      {column.key === 'openOrders' ? (
                        <OpenOrdersCell orders={own.openOrders} name={sku} onEdit={() => onEditOpenOrders(sku)} t={t} />
                      ) : column.key === 'leadTimeDays' ? (
                        <LeadTimeCell
                          config={own.leadTimeConfig}
                          fallback={fallback.leadTimeConfig}
                          column={column as NumericColumn}
                          name={sku}
                          onEdit={() => onEditLeadTime(sku)}
                          t={t}
                        />
                      ) : column.key === 'serviceLevel' ? (
                        <span className="inv-param-lt">
                          <MeasureMark measure={own.serviceMeasure ?? fallback.serviceMeasure} own={own.serviceMeasure !== undefined} t={t} />
                          <Cell
                            own={column.shown(own)}
                            placeholder={sharedShown !== undefined ? t.format.number(sharedShown, 0, 2) : '—'}
                            missing={false}
                            column={column as NumericColumn}
                            sku={sku}
                            onChange={onChange}
                            label={`${sku}: ${t(column.label)}`}
                          />
                        </span>
                      ) : (
                        <Cell
                          own={column.shown(own)}
                          placeholder={sharedShown !== undefined ? t.format.number(sharedShown, 0, 2) : column.empty ? t(column.empty) : '—'}
                          missing={column.key === 'initialStock' && sharedShown === undefined && column.shown(own) === undefined}
                          column={column as NumericColumn}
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
