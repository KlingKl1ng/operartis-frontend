import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, FolderOpen, Lock, LockOpen, Plus, Save, Table2, Trash2, Undo2, Upload } from 'lucide-react';
import { SectionLabel } from '../../../app-shared/ui';
import { ERROR_PERSISTENCE, leadTimeMean, leadTimeProbabilitySum, leadTimeValuesValid, ORDER_INTERVALS, POLICIES, policyOf, REVIEW_PERIODS, SERVICE_LEVEL } from '../domain/params';
import type { LeadTimeConfig, LeadTimeType, Params } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { label as upper } from './Label';
import { InfoButton } from './HelpPanel';
import { MeasureDropdown } from './MeasureToggle';
import { openOrdersTotal } from './OpenOrders';
import type { HelpTopic } from '../i18n/help';

/**
 * A number box that lets the user type freely (including clearing it) and
 * reports a value only when the text is a valid number within the limits.
 */
export function NumberField({
  value,
  onCommit,
  min,
  max,
  step = 1,
  integer = false,
  disabled,
  invalid,
  ariaLabel,
}: {
  value: number;
  onCommit: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    // Follow outside changes (another product, a file load) unless the box already shows that number.
    setDraft((current) => (Number(current) === value ? current : String(value)));
  }, [value]);

  const accept = (text: string): number | null => {
    if (text.trim() === '') return null;
    const parsed = integer ? parseInt(text, 10) : parseFloat(text);
    if (!Number.isFinite(parsed)) return null;
    if (min !== undefined && parsed < min) return null;
    if (max !== undefined && parsed > max) return null;
    return parsed;
  };

  return (
    <input
      className="ops-input"
      type="number"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={draft}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={invalid || accept(draft) === null || undefined}
      onChange={(event) => {
        setDraft(event.target.value);
        const next = accept(event.target.value);
        if (next !== null) onCommit(next);
      }}
      onBlur={() => setDraft(String(value))}
    />
  );
}

/** A number box that may stay empty: an empty box reports null, "no value given". */
function OptionalNumberField({ value, onCommit, min, disabled, placeholder, title, ariaLabel }: {
  value: number | null;
  onCommit: (value: number | null) => void;
  min?: number;
  disabled?: boolean;
  placeholder?: string;
  title?: string;
  ariaLabel?: string;
}) {
  const text = value == null ? '' : String(value);
  const [draft, setDraft] = useState(text);
  useEffect(() => {
    setDraft((current) => ((current.trim() === '' ? null : Number(current)) === value ? current : text));
  }, [value, text]);
  const accept = (typed: string): number | null | undefined => {
    if (typed.trim() === '') return null;
    const parsed = parseFloat(typed);
    return Number.isFinite(parsed) && (min === undefined || parsed >= min) ? parsed : undefined;
  };
  return (
    <input
      className="ops-input"
      type="number"
      inputMode="decimal"
      value={draft}
      min={min}
      disabled={disabled}
      placeholder={placeholder}
      title={title}
      aria-label={ariaLabel}
      aria-invalid={accept(draft) === undefined || undefined}
      onChange={(event) => {
        setDraft(event.target.value);
        const next = accept(event.target.value);
        if (next !== undefined) onCommit(next);
      }}
      onBlur={() => setDraft(text)}
    />
  );
}

/**
 * How a value that comes from the file is shown: 'file' on the overview, where it
 * differs per product; 'locked' or 'open' for the one product whose tab is showing.
 */
type FileLock = 'file' | 'locked' | 'open' | undefined;

function LockMark({ lock, t }: { lock: FileLock; t: Translator }) {
  if (!lock) return null;
  return lock === 'open'
    ? <LockOpen size={10} className="inv-lock-open" aria-label={t('fromFile')} />
    : <Lock size={10} aria-label={t(lock === 'file' ? 'fromFile' : 'locked')} />;
}

/** Stands in for a value that the file gives per product. */
function FromFile({ t }: { t: Translator }) {
  return <input className="ops-input" value={t('fromFile')} disabled readOnly />;
}

/** The parameters a product can have of its own, as the form groups them. */
export type OriginField = 'policy' | 'initialStock' | 'moq' | 'orderQuantity' | 'leadTime' | 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel';

/** For one product: which values are its own, and how one goes back to the value for all products. */
export interface ProductOrigin {
  own: (field: OriginField) => boolean;
  onReset: (field: OriginField) => void;
}

/**
 * On a product's form, says where a value comes from: the product's own, or
 * the one for all products. An own value that is not locked can be given up.
 */
function OriginMark({ field, origin, locked, t }: { field: OriginField; origin?: ProductOrigin; locked?: boolean; t: Translator }) {
  if (!origin) return null;
  if (!origin.own(field)) return <em className="inv-origin" title={t('originSharedHint')}>{t('originShared')}</em>;
  return (
    <em className="inv-origin is-own" title={t('originOwnHint')}>
      {t('originOwn')}
      {!locked && (
        <button type="button" title={t('useSharedValue')} aria-label={t('useSharedValue')} onClick={(event) => { event.preventDefault(); origin.onReset(field); }}>
          <Undo2 size={11} />
        </button>
      )}
    </em>
  );
}

function Field({ label, lock, t, origin, hint, info, children }: { label: string; lock?: FileLock; t?: Translator; origin?: ReactNode; hint?: string; info?: ReactNode; children: ReactNode }) {
  return (
    <label className="ops-field" title={hint}>
      <span>
        {upper(label)}
        {info}
        {t && <LockMark lock={lock} t={t} />}
        {origin}
      </span>
      {children}
    </label>
  );
}

const LEAD_TIME_TYPES: Array<{ type: LeadTimeType; label: TextKey }> = [
  { type: 'deterministic', label: 'deterministicFixed' },
  { type: 'value', label: 'customDiscrete' },
  { type: 'poisson', label: 'poisson' },
  { type: 'binomial', label: 'binomial' },
  { type: 'uniform', label: 'discreteUniform' },
];

export function LeadTimeEditor({ config, onChange, lock, origin, t }: { config: LeadTimeConfig; onChange: (config: LeadTimeConfig) => void; lock: FileLock; origin?: ReactNode; t: Translator }) {
  const disabled = lock === 'locked';
  const set = (patch: Partial<LeadTimeConfig>) => onChange({ ...config, ...patch });
  // A fixed lead time and a Poisson one state their days themselves.
  const expected = config.type === 'binomial' || config.type === 'uniform' || config.type === 'value' ? leadTimeMean(config) : null;

  return (
    <div className="inv-leadtime">
      <div className="ops-field-label">
        {t('leadTime')}
        <LockMark lock={lock} t={t} />
        {origin}
      </div>
      {/* A type that needs one number shares its row with it. */}
      <div className={config.type === 'deterministic' || config.type === 'poisson' ? 'inv-grid-2' : undefined}>
        <Field label={t('type')}>
          <select className="ops-select" value={config.type} disabled={disabled} onChange={(event) => set({ type: event.target.value as LeadTimeType })}>
            {LEAD_TIME_TYPES.map((item) => <option key={item.type} value={item.type}>{t(item.label)}</option>)}
          </select>
        </Field>
        {config.type === 'deterministic' && (
          <Field label={t('valueDays')}>
            <NumberField value={config.deterministicValue} min={1} integer disabled={disabled} onCommit={(deterministicValue) => set({ deterministicValue })} />
          </Field>
        )}
        {config.type === 'poisson' && (
          <Field label="λ">
            <NumberField value={config.poissonLambda} min={0.1} step={0.5} disabled={disabled} onCommit={(poissonLambda) => set({ poissonLambda })} />
          </Field>
        )}
      </div>

      {config.type === 'value' && (
        <div className="inv-value-list">
          <div className="inv-value-list-head">
            <span>{t('valueDays')}</span>
            <span>{t('probability')}</span>
            <span />
          </div>
          {config.values.map((item, index) => (
            <div className="inv-value-row" key={index}>
              <NumberField
                value={item.value}
                min={1}
                integer
                disabled={disabled}
                ariaLabel={t('valueDays')}
                onCommit={(value) => set({ values: config.values.map((entry, position) => (position === index ? { ...entry, value } : entry)) })}
              />
              <NumberField
                value={item.probability}
                min={0}
                max={1}
                step={0.05}
                disabled={disabled}
                ariaLabel={t('probability')}
                onCommit={(probability) => set({ values: config.values.map((entry, position) => (position === index ? { ...entry, probability } : entry)) })}
              />
              <button
                className="ops-icon-button inv-small-icon"
                type="button"
                disabled={disabled || config.values.length <= 1}
                aria-label={t('remove')}
                title={t('remove')}
                onClick={() => set({ values: config.values.filter((_, position) => position !== index) })}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          <div className="inv-value-list-foot">
            <button className="ops-button is-quiet is-small" type="button" disabled={disabled} onClick={() => set({ values: [...config.values, { value: 14, probability: 0 }] })}>
              <Plus size={13} /> {t('add')}
            </button>
            <span className={leadTimeValuesValid(config) ? 'inv-sum' : 'inv-sum is-bad'} title={leadTimeValuesValid(config) ? undefined : t('valueListInvalid')}>
              {t('probabilitySum')}: {t.format.number(leadTimeProbabilitySum(config) * 100, 0, 1)}%
            </span>
          </div>
        </div>
      )}

      {config.type === 'binomial' && (
        <div className="inv-grid-2">
          <Field label="n">
            <NumberField value={config.binomialN} min={1} integer disabled={disabled} onCommit={(binomialN) => set({ binomialN })} />
          </Field>
          <Field label="p">
            <NumberField value={config.binomialP} min={0} max={1} step={0.05} disabled={disabled} onCommit={(binomialP) => set({ binomialP })} />
          </Field>
        </div>
      )}

      {config.type === 'uniform' && (
        <div className="inv-grid-2">
          <Field label={t('minDays')}>
            <NumberField value={config.uniformMin} min={1} max={config.uniformMax} integer disabled={disabled} onCommit={(uniformMin) => set({ uniformMin })} />
          </Field>
          <Field label={t('maxDays')}>
            <NumberField value={config.uniformMax} min={config.uniformMin} integer disabled={disabled} onCommit={(uniformMax) => set({ uniformMax })} />
          </Field>
        </div>
      )}

      {expected !== null && (
        <p className="inv-hint">{t('expectedValueDays')} {t.format.number(expected, 0, 1)} {t('days')}</p>
      )}
    </div>
  );
}

function Slider({
  value,
  onChange,
  min,
  max,
  step,
  presets,
  format,
  valueLabel,
  disabled,
  ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  presets: readonly number[];
  format: (value: number) => string;
  /** The set value in figures, shown at the end of the slider. */
  valueLabel?: string;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <div className="inv-slider">
      <div className="inv-slider-row">
        <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-label={ariaLabel} onChange={(event) => onChange(parseFloat(event.target.value))} />
        {valueLabel && <b className="inv-field-value">{valueLabel}</b>}
      </div>
      <div className="inv-presets">
        {presets.map((preset) => (
          <button key={preset} type="button" className={Math.abs(preset - value) < 1e-9 ? 'is-active' : ''} disabled={disabled} onClick={() => onChange(preset)}>
            {format(preset)}
          </button>
        ))}
      </div>
    </div>
  );
}

const PERSISTENCE_LABEL: Record<number, TextKey> = { 0: 'persistenceNone', 0.3: 'persistenceLow', 0.5: 'persistenceMedium', 0.7: 'persistenceHigh' };
const REVIEW_LABEL: Record<number, TextKey> = { 1: 'daily', 7: 'weekly', 14: 'biWeekly', 30: 'monthly' };
/** A number of days in words where there is a word for it: "Weekly", otherwise "21 days". */
const daysLabel = (days: number, t: Translator) => (REVIEW_LABEL[days] ? t(REVIEW_LABEL[days]) : `${t.format.number(days, 0, 0)} ${t('days')}`);

type FieldFlags = { initialStock: boolean; leadTime: boolean; reviewPeriod: boolean; moq: boolean; serviceLevel: boolean };

export interface SidebarProps {
  t: Translator;
  filename: string | null;
  productCount: number;
  forecastDays: number;
  /** The saved input the page shows, if it was saved or opened from the library. */
  saved: { name: string; versionNumber: number } | null;
  /** The parameters differ from what was saved. */
  dirty: boolean;
  /** Products that have no stock figure, their own or the one for all products. */
  missingStock: number;
  saving: boolean;
  onSave: () => void;
  /** Open the input data popup: the saved inputs, and the three ways to start a new one. */
  onOpenLibrary: () => void;
  /** Open the popup with the parameters of every product. */
  onOpenParameters: () => void;
  busy: boolean;
  hasFile: boolean;
  /** The policy parameters below the source card. */
  form: ParameterFormProps;
}

export interface ParameterFormProps {
  t: Translator;
  /** The product whose parameters are shown; null means the values for all products. */
  product: string | null;
  /** For a product: which values are its own. Without it the form shows no origin marks. */
  origin?: ProductOrigin;
  /**
   * Which values the form shows: all of them (one product), or only the policy
   * settings that are normally the same for all products (the sidebar). The
   * defaults for product data are the first row of the parameter table.
   */
  fields?: 'all' | 'policy';
  params: Params;
  onParamsChange: (patch: Partial<Params>) => void;
  /** What an empty stock box shows (the form for all products): the figures are given per product. */
  stockPlaceholder?: string;
  /** For a product: open the popup that lists its open orders. */
  onEditOpenOrders?: () => void;
  /** Open the explanation of a setting. */
  onHelp?: (topic: HelpTopic) => void;
  /** The parameters the uploaded file gives; they differ per product. */
  fileFields: FieldFlags;
  /** The error persistence estimated from the forecast report's past forecast errors, if it has any. */
  reportPersistence: number | null;
  /** Those of them that are locked until the user unlocks a product. */
  lockedFields: FieldFlags;
  /** The product's file values were unlocked for editing. */
  unlocked: boolean;
  /** The product runs with values of its own. */
  edited: boolean;
  onUnlock: () => void;
  onDiscardChanges: () => void;
  /** The sidebar on the overview: the settings whose values differ between the ticked products. */
  mixed?: Partial<Record<MixedKey, boolean>>;
  /** Which products the settings apply to, said above them. */
  scope?: string;
  /** No products to apply the settings to: they are shown, but cannot be changed. */
  disabled?: boolean;
}

/** The sidebar settings that apply to the ticked products, and so can differ between them. */
export type MixedKey = 'policy' | 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel' | 'serviceMeasure';

/**
 * The policy parameters as a form: the values for all products (in the sidebar),
 * or the ones of a single product (in its popup), where each value says whether
 * it is the product's own.
 */
export function ParameterForm(props: ParameterFormProps) {
  const { t, params, fileFields, unlocked, edited, product, origin } = props;
  const fields = props.fields ?? 'all';
  const showData = fields !== 'policy';
  // On a product's form: whether a value is the product's own or the shared one.
  const mark = (field: OriginField, locked?: boolean) => <OriginMark field={field} origin={origin} locked={locked} t={t} />;
  // Where the ticked products differ, a list shows "Mixed" until a value is picked for all of them.
  const mixed = props.mixed ?? {};
  const mixedOption = (key: MixedKey) => (mixed[key] ? <option value="" disabled hidden>{t('mixedValues')}</option> : null);
  const shownFileFields: Array<keyof FieldFlags> = [
    ...(showData ? ['initialStock', 'moq', 'leadTime'] as const : []),
    'reviewPeriod', 'serviceLevel',
  ];
  const anyFromFile = shownFileFields.some((field) => fileFields[field]);
  // In the sidebar every setting takes a full row, so its name and its reach fit on one line.
  const pair = fields === 'policy' ? 'inv-stack' : 'inv-grid-2';
  const anyLocked = (Object.keys(fileFields) as Array<keyof FieldFlags>).some((field) => fileFields[field] && props.lockedFields[field]);
  const lock = (field: keyof FieldFlags): FileLock => (
    !fileFields[field] ? undefined : !product ? 'file' : props.lockedFields[field] && !unlocked ? 'locked' : 'open'
  );
  const fixed = (field: keyof FieldFlags) => lock(field) === 'locked' || lock(field) === 'file';
  // The "i" after a setting's name, where the page offers its explanation.
  const info = (topic: HelpTopic, name: string) => (props.onHelp ? <InfoButton topic={topic} name={name} onOpen={props.onHelp} t={t} /> : null);
  const perProduct = (field: keyof FieldFlags) => lock(field) === 'file';

  return (
    <>
        {/* The policy first: it decides which settings below apply. */}
        <Field label={t('policy')} info={info('policy', t('policy'))} origin={mark('policy')}>
          <select
            className="ops-select"
            value={mixed.policy ? '' : params.policy}
            title={mixed.policy ? undefined : t(params.policy === 'rsq' ? 'policyRsqHint' : 'policyRsSHint')}
            onChange={(event) => props.onParamsChange({ policy: policyOf(event.target.value) })}
          >
            {mixedOption('policy')}
            {POLICIES.map((policy) => <option key={policy} value={policy}>{t(policy === 'rsq' ? 'policyRsq' : 'policyRsS')}</option>)}
          </select>
        </Field>
        {!product && anyFromFile && (
          <div className="inv-lock-hint">
            <Lock size={12} />
            <span>{t('fileValuesHint')}</span>
          </div>
        )}
        {product && (anyLocked || edited) && (
          <div className={`inv-lock-hint ${unlocked || edited ? 'is-open' : ''}`}>
            {unlocked || !anyLocked ? <LockOpen size={12} /> : <Lock size={12} />}
            <span>{t(unlocked ? 'unlockedHint' : anyLocked ? 'lockedHint' : 'editedHint')}</span>
            {anyLocked && !unlocked && (
              <button className="ops-button is-quiet is-small" type="button" onClick={props.onUnlock} title={t('unlockValuesHint')}>{t('unlockValues')}</button>
            )}
            {(unlocked || edited) && (
              <button className="ops-button is-quiet is-small" type="button" onClick={props.onDiscardChanges} title={t('discardChangesHint')}>{t('discardChanges')}</button>
            )}
          </div>
        )}

        {showData && (
        <>
        <div className="inv-grid-2">
          <Field label={t('initialStock')} lock={lock('initialStock')} t={t} origin={mark('initialStock', fixed('initialStock'))}>
            {perProduct('initialStock')
              ? <FromFile t={t} />
              : <OptionalNumberField value={params.initialStock} min={0} disabled={fixed('initialStock')} placeholder={props.stockPlaceholder ?? '—'} title={product ? undefined : t('perProduct')} onCommit={(initialStock) => props.onParamsChange({ initialStock })} />}
          </Field>
          <Field label={t('minOrderQty')} lock={lock('moq')} t={t} origin={mark('moq', fixed('moq'))}>
            {perProduct('moq')
              ? <FromFile t={t} />
              : <NumberField value={params.moqValue} min={0} disabled={fixed('moq')} onCommit={(moqValue) => props.onParamsChange({ moqValue })} />}
          </Field>
        </div>

        {/* (r, s, q): the fixed quantity of one order. Empty, the order interval sets it. */}
        {params.policy === 'rsq' && (
          <Field label={t('orderQuantity')} hint={t('orderQuantityHint')} origin={mark('orderQuantity')}>
            <OptionalNumberField value={params.orderQuantity > 0 ? params.orderQuantity : null} min={0} placeholder={t('orderQuantityAuto')} ariaLabel={t('orderQuantity')} onCommit={(quantity) => props.onParamsChange({ orderQuantity: quantity ?? 0 })} />
          </Field>
        )}

        {/*
          The rest of the product's state next to its stock: what it owes and what is on its way. Only a product
          has it. Both are quantities like the stock; the orders behind the second one are listed in a popup.
        */}
        {product && (
          <div className="inv-grid-2">
            <Field label={t('backorders')} hint={t('backordersHint')}>
              <NumberField value={params.backorders} min={0} ariaLabel={t('backorders')} onCommit={(backorders) => props.onParamsChange({ backorders })} />
            </Field>
            <Field label={t('openOrders')} hint={t('openOrdersHint')}>
              <button type="button" className="ops-input inv-field-button" title={t('openOrdersEdit')} onClick={props.onEditOpenOrders}>
                <b>{t.format.number(openOrdersTotal(params.openOrders), 0, 2)}</b>
                {params.openOrders.length > 0 && <small>{t.format.number(params.openOrders.length, 0, 0)} {t('orders')}</small>}
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </Field>
          </div>
        )}

        {perProduct('leadTime') ? (
          <div className="inv-leadtime">
            <div className="ops-field-label">
              {t('leadTime')}
              <LockMark lock="file" t={t} />
            </div>
            <FromFile t={t} />
          </div>
        ) : (
          <LeadTimeEditor config={params.leadTimeConfig} lock={lock('leadTime')} origin={mark('leadTime', fixed('leadTime'))} t={t} onChange={(leadTimeConfig) => props.onParamsChange({ leadTimeConfig })} />
        )}
        </>
        )}

        <div className={pair}>
          <Field label={t('reviewPeriodShort')} info={info('reviewPeriod', t('reviewPeriodShort'))} lock={lock('reviewPeriod')} t={t} origin={perProduct('reviewPeriod') ? null : mark('reviewPeriod', fixed('reviewPeriod'))}>
            {perProduct('reviewPeriod') ? <FromFile t={t} /> : (
              <select className="ops-select" value={mixed.reviewPeriod ? '' : params.reviewPeriod} disabled={fixed('reviewPeriod')} onChange={(event) => props.onParamsChange({ reviewPeriod: parseInt(event.target.value, 10) })}>
                {mixedOption('reviewPeriod')}
                {/* A period read from the file that is not one of the four choices is still shown. */}
                {[...new Set([...REVIEW_PERIODS, params.reviewPeriod])].sort((a, b) => a - b).map((days) => (
                  <option key={days} value={days}>{daysLabel(days, t)}</option>
                ))}
              </select>
            )}
          </Field>
          {/* How often to order: a whole number of reviews, shown in days. It sets the order size, the gap between s and S. */}
          <Field label={t('orderInterval')} info={info('orderInterval', t('orderInterval'))} lock={undefined} t={t} origin={mark('orderInterval')}>
            <select className="ops-select" value={mixed.orderInterval ? '' : params.orderInterval} title={t('orderIntervalHint')} onChange={(event) => props.onParamsChange({ orderInterval: parseInt(event.target.value, 10) })}>
              {mixedOption('orderInterval')}
              {/* Where the review period R differs per product, the interval cannot be given in days. */}
              {[...new Set([...ORDER_INTERVALS, params.orderInterval])].sort((a, b) => a - b).map((reviews) => (
                <option key={reviews} value={reviews}>
                  {perProduct('reviewPeriod') || mixed.reviewPeriod ? `${t.format.number(reviews, 0, 0)} × R` : daysLabel(reviews * params.reviewPeriod, t)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* How strongly a day's forecast error carries over into the next day. */}
        <Field label={t('errorPersistence')} info={info('errorPersistence', t('errorPersistence'))} lock={undefined} t={t} origin={mark('errorPersistence')}>
          <select className="ops-select" value={mixed.errorPersistence ? '' : params.errorPersistence} title={t('errorPersistenceHint')} onChange={(event) => props.onParamsChange({ errorPersistence: parseFloat(event.target.value) })}>
            {mixedOption('errorPersistence')}
            {[...new Set([...ERROR_PERSISTENCE, params.errorPersistence, ...(props.reportPersistence != null ? [props.reportPersistence] : [])])].sort((a, b) => a - b).map((share) => (
              <option key={share} value={share}>
                {share === props.reportPersistence ? t('persistenceFromReport') : PERSISTENCE_LABEL[share] ? t(PERSISTENCE_LABEL[share]) : t('persistenceOwn')}
                {share > 0 || share === props.reportPersistence ? ` (${t.format.number(share, 0, 2)})` : ''}
              </option>
            ))}
          </select>
        </Field>

        <div className="ops-field">
          <span>
            {upper(t('targetServiceLevelPlain'))}
            {info('serviceLevel', t('targetServiceLevelPlain'))}
            {/* What the target counts: cycles without a stockout (α_c), days without one (α_p), or demand delivered from stock (β). */}
            <MeasureDropdown value={params.serviceMeasure} mixed={mixed.serviceMeasure} onChange={(serviceMeasure) => props.onParamsChange({ serviceMeasure })} up t={t} />
            <LockMark lock={lock('serviceLevel')} t={t} />
            {perProduct('serviceLevel') ? null : mark('serviceLevel', fixed('serviceLevel'))}
          </span>
          {perProduct('serviceLevel') ? <FromFile t={t} /> : (
            <Slider
              value={Math.round(params.serviceLevel * 1000) / 10}
              min={SERVICE_LEVEL.min}
              max={SERVICE_LEVEL.max}
              step={SERVICE_LEVEL.step}
              presets={SERVICE_LEVEL.presets}
              format={(value) => `${t.format.number(value, 0, 1)}%`}
              valueLabel={mixed.serviceLevel ? t('mixedValues') : `${t.format.fixed(params.serviceLevel * 100, 1)}%`}
              disabled={fixed('serviceLevel')}
              ariaLabel={t('targetServiceLevel')}
              onChange={(value) => props.onParamsChange({ serviceLevel: value / 100 })}
            />
          )}
        </div>
    </>
  );
}

export function Sidebar(props: SidebarProps) {
  const { t } = props;
  const { product } = props.form;

  return (
    <>
      <section>
        <SectionLabel>{t('dataSource')}</SectionLabel>
        {/* As in the other modules: the name opens the data popup, a status says whether anything is missing, the buttons sit below. */}
        <div className={`inv-source-card ${props.filename ? 'is-loaded' : ''}`}>
          {props.filename ? (
            <>
              <div className="inv-source-file">
                <button className="inv-source-name" type="button" onClick={props.onOpenLibrary} disabled={props.busy} title={`${props.saved?.name ?? props.filename} · ${t('inputData')}`}>
                  {props.saved?.name ?? props.filename}
                </button>
                {props.missingStock > 0 ? (
                  <button className="inv-source-status is-warning" type="button" onClick={props.onOpenParameters} title={t('stockMissingCount', t.format.number(props.missingStock, 0, 0))}>
                    {t('actionRequired')}
                  </button>
                ) : (
                  <span className="inv-source-status">{t('inputReady')}</span>
                )}
                <span className={`inv-source-meta ${props.saved && !props.dirty ? '' : 'is-unsaved'}`}>
                  {!props.saved ? t('notSaved') : props.dirty ? `${t('versionNumber', props.saved.versionNumber)} · ${t('unsavedChanges')}` : t('savedVersion', props.saved.versionNumber)}
                </span>
                <span className="inv-source-meta">
                  {t.format.number(props.productCount, 0, 0)} {t('products')} · {t.format.number(props.forecastDays, 0, 0)} {t('days')}
                </span>
              </div>
              <div className="inv-source-actions">
                <button className="inv-source-action" type="button" onClick={props.onOpenLibrary} disabled={props.busy} title={t('inputData')} aria-label={t('inputData')}>
                  <FolderOpen size={15} aria-hidden="true" />
                </button>
                <button className="inv-source-action" type="button" onClick={props.onOpenParameters} title={t('parameterTableTitle')} aria-label={t('parameterTableTitle')}>
                  <Table2 size={15} aria-hidden="true" />
                </button>
                <button className="inv-source-action" type="button" onClick={props.onSave} disabled={props.busy || props.saving || (props.saved !== null && !props.dirty)} title={t('save')} aria-label={t('save')}>
                  <Save size={15} aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <button className="inv-source-empty" type="button" onClick={props.onOpenLibrary} disabled={props.busy}>
              <Upload size={32} />
              <span>{t('chooseData')}</span>
            </button>
          )}
        </div>
      </section>

      {/* Like the other modules, the settings appear once there is data to apply them to. */}
      {props.hasFile && (
      <>
        {/*
          As in the forecaster: the settings under a thin rule, in a soft box, the policy first. Remounted
          per product so a half-typed number never carries over to another product.
        */}
        <section className="inv-config-section" key={product ?? ''}>
          <SectionLabel>{t('parameters')}</SectionLabel>
          <div className="inv-config-box">
            {/* What the settings below act on: the ticked products, or the product whose page is showing. */}
            {props.form.scope && <p className={`inv-param-scope ${props.form.disabled ? 'is-empty' : ''}`} role="status">{props.form.scope}</p>}
            <fieldset className="inv-param-fieldset" disabled={props.form.disabled}>
              <ParameterForm {...props.form} />
            </fieldset>
          </div>
        </section>
      </>
      )}
    </>
  );
}
