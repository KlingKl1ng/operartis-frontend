import { useEffect, useRef, useState } from 'react';
import { Download, Undo2, Upload } from 'lucide-react';
import { ERROR_PERSISTENCE, leadTimeMean, ORDER_INTERVALS, POLICIES, policyOf } from '../domain/params';
import type { LeadTimeConfig, LeadTimeType, OpenOrder, Params, Policy, ServiceMeasure } from '../domain/types';
import type { HelpTopic } from '../i18n/help';
import { InfoButton } from './HelpPanel';
import { label as symbols } from './Label';
import { MeasureDropdown } from './MeasureToggle';
import { openOrdersTotal } from './OpenOrders';
import type { TextKey, Translator } from '../i18n';

/** One product's row: what it has of its own, and what applies where it has nothing. */
export interface ParameterRow {
  sku: string;
  own: Partial<Params>;
  /** The values for all products, shown in grey in an empty cell. */
  shared: Params;
  /** The user changed values of this product: its row offers to drop those changes. */
  edited: boolean;
}

/** A change of one cell: the new value, or null to take the product's own value away. */
export type ParameterChange =
  | { key: 'initialStock' | 'backorders' | 'moqValue' | 'orderQuantity' | 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel'; value: number | null }
  | { key: 'leadTimeDays'; value: number | null }
  | { key: 'serviceMeasure'; value: ServiceMeasure | null }
  | { key: 'policy'; value: Policy | null };

interface Column {
  /** 'openOrders' is a list: it has a cell of its own, opened in an editor. */
  key: Exclude<ParameterChange['key'], 'serviceMeasure' | 'policy'> | 'openOrders';
  label: TextKey;
  /** What the column means, where its name does not say it. */
  hint?: TextKey;
  /** The explanation the "i" in its header opens. */
  help?: HelpTopic;
  /** Only for products with this policy; shown while any product has it. */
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
  { key: 'openOrders', label: 'openOrders', hint: 'openOrdersHint', shown: () => undefined, accept: () => null },
  { key: 'backorders', label: 'backorders', hint: 'backordersHint', shown: (params) => params.backorders, accept: (typed) => (typed >= 0 ? typed : null) },
  {
    key: 'leadTimeDays', label: 'leadTimeDays',
    shown: (params) => (params.leadTimeConfig?.type === 'deterministic' ? params.leadTimeConfig.deterministicValue : undefined),
    accept: whole(1, 3650),
  },
  // (r, s, q): the fixed quantity of one order. Empty: the forecast demand of one order interval.
  { key: 'orderQuantity', label: 'orderQuantity', hint: 'orderQuantityHint', policy: 'rsq', empty: 'orderQuantityAuto', shown: (params) => params.orderQuantity || undefined, accept: (typed) => (typed > 0 ? typed : null) },
  { key: 'moqValue', label: 'minOrderQty', shown: (params) => params.moqValue, accept: (typed) => (typed >= 0 ? typed : null) },
  { key: 'reviewPeriod', label: 'reviewPeriod', help: 'reviewPeriod', shown: (params) => params.reviewPeriod, accept: whole(1, 365) },
  // Chosen from a list, as in the sidebar: a whole number of reviews, shown in days.
  { key: 'orderInterval', label: 'orderIntervalDays', help: 'orderInterval', shown: (params) => params.orderInterval, accept: whole(1, 52) },
  { key: 'errorPersistence', label: 'errorPersistence', help: 'errorPersistence', shown: (params) => params.errorPersistence, accept: (typed) => (typed >= 0 && typed < 1 ? typed : null) },
  {
    key: 'serviceLevel', label: 'serviceLevelPercent', help: 'serviceLevel',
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
        if (event.key === 'Escape') {
          // Takes back what was typed into this cell; only the next Escape is for the popup.
          if (draft !== text) event.stopPropagation();
          setDraft(text);
        }
      }}
    />
  );
}

/**
 * The open orders of a row: how many and how much, or a dash. It opens the
 * editor, because a list of orders does not fit a cell. A product without its
 * own shows the default's in grey.
 */
function OpenOrdersCell({ own, fallback, name, onEdit, t }: {
  /** The row's own orders; undefined for a product that uses the default. */
  own: OpenOrder[] | undefined;
  /** The default a product falls back on; undefined in the default row itself. */
  fallback: OpenOrder[] | undefined;
  name: string;
  onEdit: () => void;
  t: Translator;
}) {
  const orders = own ?? fallback;
  const count = orders?.length ?? 0;
  return (
    <span className="inv-param-lt">
      <button
        type="button"
        className={`inv-param-leadtime ${!own ? 'is-inherited' : count || fallback?.length ? '' : 'is-empty'}`}
        onClick={onEdit}
        title={t('openOrdersEdit')}
        aria-label={`${name}: ${t('openOrders')}, ${count ? `${t.format.number(count, 0, 0)} ${t('orders')}, ${t.format.number(openOrdersTotal(orders), 0, 2)}` : t('openOrdersNone')}${own ? '' : ` (${t('defaultRow')})`}`}
      >
        {/* None of its own, against a default that has some, reads 0; otherwise a dash. */}
        {count > 0 ? (
          <>
            <small>{t.format.number(count, 0, 0)} {t('orders')}</small>
            <b>{t.format.number(openOrdersTotal(orders), 0, 2)}</b>
          </>
        ) : <b>{own && fallback?.length ? 0 : '—'}</b>}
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

/**
 * A setting chosen from a list (the order interval, the error persistence). A
 * product without its own shows the default's in grey; with its own, the list
 * ends with the way back to the default.
 */
function SelectCell({ value, inherited, options, label, onChange, resettable, t }: {
  value: number;
  inherited: boolean;
  options: Array<{ value: number; label: string }>;
  label: string;
  /** The new value, or null to give the product's own value up. */
  onChange: (value: number | null) => void;
  /** A product's row, not the defaults: its own value can be given up. */
  resettable: boolean;
  t: Translator;
}) {
  // The value in force is always in the list, also one that is not among the usual choices.
  const all = options.some((option) => option.value === value) ? options : [...options, { value, label: String(value) }].sort((a, b) => a.value - b.value);
  return (
    <select
      className={`inv-param-select ${inherited ? 'is-inherited' : 'is-own'}`}
      value={String(value)}
      aria-label={label}
      onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
    >
      {all.map((option) => <option key={option.value} value={String(option.value)}>{option.label}</option>)}
      {resettable && !inherited && <option value="">{t('useDefaultValue')}</option>}
    </select>
  );
}

/**
 * The policy of a row. A product without its own shows the default's in grey;
 * with its own, the list ends with the way back to the default.
 */
function PolicyCell({ value, inherited, label, onChange, resettable, t }: {
  value: Policy;
  inherited: boolean;
  label: string;
  onChange: (policy: Policy | null) => void;
  resettable: boolean;
  t: Translator;
}) {
  return (
    <select
      className={`inv-param-select inv-param-policy ${inherited ? 'is-inherited' : 'is-own'}`}
      value={value}
      aria-label={label}
      title={t(value === 'rsq' ? 'policyRsqHint' : 'policyRsSHint')}
      onChange={(event) => onChange(event.target.value === '' ? null : policyOf(event.target.value))}
    >
      {POLICIES.map((policy) => <option key={policy} value={policy}>{t(policy === 'rsq' ? 'policyRsq' : 'policyRsS')}</option>)}
      {resettable && !inherited && <option value="">{t('useDefaultValue')}</option>}
    </select>
  );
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
export function ParameterTable({ rows, shared, onSharedChange, onEditLeadTime, onEditOpenOrders, onChange, onDiscard, onOpen, onDownload, onUpload, onHelp, highlight, reportPersistence, working, t }: {
  rows: ParameterRow[];
  /** The defaults: what a product without a value of its own runs with. They are the table's first row. */
  shared: Params;
  onSharedChange: (change: ParameterChange) => void;
  /** Open the lead-time editor for a product, or (null) for the default: a lead time that varies does not fit a cell. */
  onEditLeadTime: (sku: string | null) => void;
  /** Open the editor of a product's open orders, or (null) of the default's. */
  onEditOpenOrders: (sku: string | null) => void;
  onChange: (sku: string, change: ParameterChange) => void;
  /** Drop what the user changed for a product: it runs with its file values and the defaults again. */
  onDiscard: (sku: string) => void;
  onOpen: (sku: string) => void;
  onDownload: () => void;
  onUpload: (file: File) => void;
  /** Open the explanation of a setting. */
  onHelp?: (topic: HelpTopic) => void;
  /** The product the table was opened for, from its page: its row is marked and brought into view. */
  highlight?: string | null;
  /** The error persistence measured on the forecast run the input came from, offered beside the usual choices. */
  reportPersistence?: number | null;
  /** A sheet is being created or read. */
  working: boolean;
  t: Translator;
}) {
  // The columns of the policies the products run with: the order quantity only while a product has (r, s, q).
  const policyOfRow = (row: ParameterRow) => row.own.policy ?? shared.policy;
  const columns = COLUMNS.filter((column) => !column.policy || column.policy === shared.policy || rows.some((row) => policyOfRow(row) === column.policy));
  const fileInput = useRef<HTMLInputElement>(null);
  const marked = useRef<HTMLTableRowElement | null>(null);
  const withStock = rows.filter((row) => row.own.initialStock != null).length;
  const withoutStock = rows.filter((row) => row.own.initialStock == null && row.shared.initialStock == null).length;

  useEffect(() => {
    marked.current?.scrollIntoView({ block: 'center' });
  }, [highlight]);

  // The defaults row stays frozen just under the header, whose height depends on the language and the info buttons.
  const table = useRef<HTMLTableElement>(null);
  useEffect(() => {
    const node = table.current;
    const head = node?.tHead;
    if (!node || !head) return undefined;
    const measure = () => node.style.setProperty('--inv-param-head', `${head.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(head);
    return () => observer.disconnect();
  }, []);

  /** The choices of a list column; the order interval in days, for the row's own review period. */
  const choices = (key: 'orderInterval' | 'errorPersistence', reviewPeriod: number) => (
    key === 'orderInterval'
      ? ORDER_INTERVALS.map((reviews) => ({ value: reviews, label: t.format.number(reviews * reviewPeriod, 0, 0) }))
      : [...new Set([...ERROR_PERSISTENCE, ...(reportPersistence != null ? [reportPersistence] : [])])]
        .sort((a, b) => a - b)
        .map((share) => ({ value: share, label: t.format.number(share, 0, 2) }))
  );
  const isList = (key: Column['key']): key is 'orderInterval' | 'errorPersistence' => key === 'orderInterval' || key === 'errorPersistence';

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
          <button className="inv-dialog-button is-small" type="button" onClick={onDownload} disabled={working}>
            <Download size={13} /> {t('downloadSheet')}
          </button>
          <button className="inv-dialog-button is-small" type="button" onClick={() => fileInput.current?.click()} disabled={working}>
            <Upload size={13} /> {t('uploadSheet')}
          </button>
        </span>
      </div>
      <p className="inv-hint inv-param-hint">{t('parameterTableHint')}</p>
      <div className="inv-table-scroll ops-scroller">
        <table ref={table} className="inv-table inv-param-table">
          <thead>
            <tr>
              <th>{t('skuId')}</th>
              <th title={t('policyColumnHint')}><span className="inv-param-th">{t('policy')}{onHelp && <InfoButton topic="policy" name={t('policy')} onOpen={onHelp} t={t} />}</span></th>
              {columns.map((column) => (
                <th key={column.key} className="is-number" title={column.hint ? t(column.hint) : undefined}>
                  <span className="inv-param-th">
                    {symbols(t(column.label))}
                    {column.help && onHelp && <InfoButton topic={column.help} name={t(column.label)} onOpen={onHelp} t={t} />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* The defaults, each above the column it applies to: the grey figures below are these. */}
            <tr className="inv-param-default-row">
              <td>
                <div className="inv-param-default-name">
                  <strong>{t('defaultRow')}</strong>
                </div>
              </td>
              <td>
                <PolicyCell value={shared.policy} inherited={false} label={`${t('defaultRow')}: ${t('policy')}`} onChange={(policy) => policy && onSharedChange({ key: 'policy', value: policy })} resettable={false} t={t} />
              </td>
              {columns.map((column) => (
                <td key={column.key} className="is-number">
                  {column.key === 'openOrders' ? (
                    <OpenOrdersCell own={shared.openOrders} fallback={undefined} name={t('defaultRow')} onEdit={() => onEditOpenOrders(null)} t={t} />
                  ) : column.key === 'leadTimeDays' ? (
                    <LeadTimeCell
                      config={shared.leadTimeConfig}
                      fallback={undefined}
                      column={column as NumericColumn}
                      name={t('defaultRow')}
                      onEdit={() => onEditLeadTime(null)}
                      t={t}
                    />
                  ) : isList(column.key) ? (
                    <SelectCell
                      value={column.shown(shared) ?? 0}
                      inherited={false}
                      options={choices(column.key, shared.reviewPeriod)}
                      label={`${t('defaultRow')}: ${t(column.label)}`}
                      onChange={(value) => onSharedChange({ key: column.key as 'orderInterval', value })}
                      resettable={false}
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
            {rows.map(({ sku, own, shared: fallback, edited }) => {
              const rowPolicy = own.policy ?? fallback.policy;
              return (
              <tr key={sku} className={sku === highlight ? 'is-highlighted' : undefined} ref={sku === highlight ? (node) => { marked.current = node; } : undefined}>
                <td>
                  <div className="inv-cell-sku">
                    <button type="button" onClick={() => onOpen(sku)}>{sku}</button>
                    {/* The user's changes to this product can be dropped as a whole. */}
                    {edited && (
                      <button type="button" className="inv-param-undo" onClick={() => onDiscard(sku)} title={t('discardChangesHint')} aria-label={`${sku}: ${t('discardChangesHint')}`}>
                        <Undo2 size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </td>
                <td>
                  <PolicyCell value={rowPolicy} inherited={own.policy === undefined} label={`${sku}: ${t('policy')}`} onChange={(policy) => onChange(sku, { key: 'policy', value: policy })} resettable t={t} />
                </td>
                {columns.map((column) => {
                  const sharedShown = column.shown(fallback);
                  return (
                    <td key={column.key} className="is-number">
                      {column.policy && column.policy !== rowPolicy ? (
                        // A setting of another policy: it does not apply to this product.
                        <span className="inv-param-none" title={t('notForPolicy', t(rowPolicy === 'rsq' ? 'policyRsq' : 'policyRsS'))} aria-label={t('notForPolicy', t(rowPolicy === 'rsq' ? 'policyRsq' : 'policyRsS'))}>—</span>
                      ) : column.key === 'openOrders' ? (
                        <OpenOrdersCell own={own.openOrders} fallback={fallback.openOrders} name={sku} onEdit={() => onEditOpenOrders(sku)} t={t} />
                      ) : column.key === 'leadTimeDays' ? (
                        <LeadTimeCell
                          config={own.leadTimeConfig}
                          fallback={fallback.leadTimeConfig}
                          column={column as NumericColumn}
                          name={sku}
                          onEdit={() => onEditLeadTime(sku)}
                          t={t}
                        />
                      ) : isList(column.key) ? (
                        <SelectCell
                          value={column.shown(own) ?? column.shown(fallback) ?? 0}
                          inherited={column.shown(own) === undefined}
                          options={choices(column.key, own.reviewPeriod ?? fallback.reviewPeriod)}
                          label={`${sku}: ${t(column.label)}`}
                          onChange={(value) => onChange(sku, { key: column.key as 'orderInterval', value })}
                          resettable
                          t={t}
                        />
                      ) : column.key === 'serviceLevel' ? (
                        <span className="inv-param-lt">
                          {/* What the product's target counts: the default's in grey, or its own. */}
                          <MeasureDropdown
                            value={own.serviceMeasure ?? fallback.serviceMeasure}
                            inherited={own.serviceMeasure === undefined}
                            onChange={(measure) => onChange(sku, { key: 'serviceMeasure', value: measure })}
                            onReset={() => onChange(sku, { key: 'serviceMeasure', value: null })}
                            t={t}
                          />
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
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
