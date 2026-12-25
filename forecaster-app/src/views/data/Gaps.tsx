import { useEffect, useState } from 'react';
import { Figures } from '../../../../app-shared/look/Figures';
import { Tabs } from '../../../../app-shared/look/ui';
import { fmtNumber, formatCalendarMessage, formatForecastDate } from '../../domain/format';
import type { HandlingStatus } from '../../domain/preview';
import { PREPARATION_METHODS } from '../../domain/source';
import type { Frequency, Preparation, PreparationMethod, PreparationRecord, PreviewReview, ReviewItem } from '../../domain/types';
import type { Translator } from '../../i18n';

const FREQUENCIES: Frequency[] = ['hourly', 'daily', 'business_daily', 'weekly', 'monthly', 'quarterly', 'yearly'];

/** The interval between two values: detected from the dates, or chosen. */
export function FrequencyChoice({ t, chosen, detected, failed, update }: { t: Translator; chosen: Frequency | null | undefined; detected: Frequency | null; failed: boolean; update: (patch: Partial<Preparation>) => void }) {
  const say = t.dialog;
  return (
    <div className="frequency">
      <select aria-label={say('Missing data frequency')} value={chosen || ''} onChange={(event) => update({ frequency: (event.target.value || null) as Frequency | null, frequency_confirmed: false })}>
        <option value="">{say('Detect automatically')}</option>
        {FREQUENCIES.map((value) => <option key={value} value={value}>{say(value.replace('_', ' '))}</option>)}
      </select>
      {!chosen && <p role="status">{detected ? say(detected.replace('_', ' ')) : say(failed ? 'Not detected' : 'Detecting…')}</p>}
    </div>
  );
}

const Methods = ({ t }: { t: Translator }) => <>{Object.entries(PREPARATION_METHODS).map(([value, label]) => <option key={value} value={value}>{t.dialog(label)}</option>)}</>;

/** Missing values: one rule for all, another for single items or dates, and the confirmation. */
export function Gaps({ t, review, handling, locked, waiting, failed, update, emptyIsNothing }: {
  t: Translator; review: PreviewReview; handling: HandlingStatus; locked: boolean; waiting: boolean; failed: boolean; update: (patch: Partial<Preparation>) => void;
  /** Ask once, for all lines, whether an empty cell means that there was nothing. */
  emptyIsNothing?: boolean;
}) {
  const say = t.dialog;
  const [view, setView] = useState<'handling' | 'items'>('handling');
  const policy = review.policy;
  const affected = review.items.filter((item) => item.missing || item.conflicts);
  const handled = Math.max(0, review.missing_count - review.unresolved);
  const n = (value: number) => fmtNumber(value, 0, 0, t.numberLocale);
  return (
    <section className="gaps" aria-label={say('Missing data')}>
      <p>{n(review.missing_count)} {say('gaps across')} {n(affected.length)} {say(affected.length === 1 ? 'item' : 'items')} {say('· Original zeros stay unchanged.')} {say(`${review.empty_count} empty ${review.empty_count === 1 ? 'quantity' : 'quantities'}`)}, {say(`${review.absent_periods} missing ${review.absent_periods === 1 ? 'period' : 'periods'}`)}.</p>
      <div className="fill" role="progressbar" aria-label={say('Missing values filled')} aria-valuenow={handled} aria-valuemin={0} aria-valuemax={review.missing_count || 1}><i style={{ width: `${review.missing_count ? Math.min(100, (handled / review.missing_count) * 100) : 0}%` }} /></div>
      <p className="fill-text"><strong>{n(handled)} / {n(review.missing_count)}</strong> {say('gaps filled')}{review.unresolved > 0 && <span className="is-wrong"> · {n(review.unresolved)} {say('unresolved')}</span>}</p>
      {emptyIsNothing && policy.method !== 'zero' && review.unresolved > 0 && (
        <div className="advice is-asking">
          <p><strong>{t('page.empty_question')}</strong> {t('page.empty_note')}</p>
          <button type="button" className="btn line small" disabled={locked} onClick={() => update({ method: 'zero', auto_suggest: false, suggested_methods: {}, overrides: {}, value_overrides: {}, frequency_confirmed: true })}>{t('page.empty_yes')}</button>
        </div>
      )}
      {locked && <p className="note is-wrong" role="status">{say('Choose a valid frequency and resolve the scan error to continue handling missing values.')}</p>}
      <Tabs label={say('Missing data sections')} prefix="gaps" value={view} onChange={setView} options={[{ value: 'handling', label: say('Handling setup') }, { value: 'items', label: `${say('Review items (')}${affected.length})` }]} />
      <p className={`note ${handling.tone === 'warning' ? 'is-wrong' : ''}`} role="status">{say(handling.items)}</p>

      <div role="tabpanel" id="gaps-panel-handling" aria-labelledby="gaps-tab-handling" hidden={view !== 'handling'}>
        <fieldset disabled={locked}>
          <label className="field"><span>{say('Default handling')}</span>
            <select aria-label={say('Default missing data handling')} value={policy.auto_suggest ? 'auto' : policy.method} onChange={(event) => update(event.target.value === 'auto' ? { auto_suggest: true, method: 'none' } : { auto_suggest: false, suggested_methods: {}, method: event.target.value as PreparationMethod, overrides: {} })}>
              <option value="auto">{say('Auto Suggestion')}</option><Methods t={t} />
            </select>
          </label>
          {policy.auto_suggest && <p className="note">{say('Auto Suggestion uses each item’s recommended method and keeps manual overrides. Items without a recommendation remain unresolved.')}</p>}
          <label className="confirm" title={say(handling.readyToConfirm ? 'Confirm the frequency and review the prepared values.' : 'Resolve all gaps and item errors first.')}>
            <input type="checkbox" className="tickbox" disabled={!handling.readyToConfirm} checked={!!policy.frequency_confirmed} onChange={(event) => update({ frequency_confirmed: event.target.checked })} />
            <span>{say('I confirm the frequency and all missing-data handling')}</span>
          </label>
        </fieldset>
      </div>

      <div role="tabpanel" id="gaps-panel-items" aria-labelledby="gaps-tab-items" hidden={view !== 'items'}>
        <fieldset disabled={locked}>{affected.map((item) => <GapItem key={item.id} t={t} item={item} policy={policy} rows={review.records.filter((row) => row.unique_id === item.id && row.missing)} waiting={waiting} failed={failed} update={update} />)}</fieldset>
      </div>
      <details className="more"><summary>{say('How handling works')}</summary><p>{say('Interpolation needs values on both sides. Seasonal filling uses earlier matching cycles. Validation reapplies your rule inside each training window; some boundary gaps may still require correction. Review prepared values before confirming.')}</p></details>
      <button type="button" className="plain" disabled={locked} onClick={() => update({ method: 'none', auto_suggest: false, suggested_methods: {}, overrides: {}, value_overrides: {}, zero_confirmed: false, reviewed_items: [] })}>{say('Reset handling')}</button>
    </section>
  );
}

function GapItem({ t, item, policy, rows, waiting, failed, update }: { t: Translator; item: ReviewItem; policy: Preparation; rows: PreparationRecord[]; waiting: boolean; failed: boolean; update: (patch: Partial<Preparation>) => void }) {
  const say = t.dialog;
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [item.id]);
  const own = policy.value_overrides?.[item.id] || {};
  const base = item.method ?? 'none';
  const used = [...new Set(rows.map((row) => own[row.ds] ?? base))];
  const mixed = used.length > 1;
  const status = item.conflicts ? 'Calendar conflict' : item.error ? 'Needs attention' : item.unresolved ? `${item.unresolved} unresolved` : 'Handled';
  const advice = item.recommendation;
  const candidate = !!advice && advice.method !== 'none';
  return (
    <article className="gap-item">
      <h4>{item.id} <small className={status === 'Handled' ? undefined : 'is-wrong'}>{say(status)}</small></h4>
      <p>{item.missing} {say('missing · longest gap')} {item.longest_gap}</p>
      {!advice && item.reason && <p>{say(item.reason)}</p>}
      {advice && (
        <div className="advice">
          <p><strong>{say(candidate ? 'Suggested method to review' : 'No method suggested')}{candidate && ` · ${say(PREPARATION_METHODS[advice.method])}`}</strong></p>
          {!candidate && advice.history_warning && <p><strong>{say('History pattern:')}</strong> {say(advice.history_warning)}{Number.isFinite(advice.zero_count) && ` ${say(`${advice.zero_count} of ${advice.observed_count} recorded values are zero.`)}`}</p>}
          {!candidate && advice.why_no_method && <p><strong>{say('Why:')}</strong> {say(advice.why_no_method)}</p>}
          {candidate && advice.reason && <p>{say(advice.reason)}</p>}
          {advice.caution && <p className="is-goldt"><strong>{say('Warning:')}</strong> {say(advice.caution)}</p>}
          {!candidate && advice.reason && <p><strong>{say('Recommended next step')}</strong> {say(advice.reason)}</p>}
        </div>
      )}
      <div className="gap-acts">
        <label className="field"><span>{say('Handling')}</span>
          <select aria-label={say(`Handling for ${item.id}`)} disabled={item.entirely_missing} value={mixed ? 'individual' : used[0] ?? base} onChange={(event) => update({ overrides: { ...policy.overrides, [item.id]: event.target.value as PreparationMethod }, value_overrides: { ...policy.value_overrides, [item.id]: {} } })}>
            {mixed && <option value="individual" disabled>{say('Individually')}</option>}<Methods t={t} />
          </select>
        </label>
        {rows.length > 0 && <button type="button" className="plain" aria-expanded={open} onClick={() => setOpen(!open)}>{say(open ? 'Hide preview' : 'Preview')}</button>}
      </div>
      {open && rows.length > 0 && (
        <div aria-busy={waiting && !failed}>
          {waiting && <p className="note" role="status">{say(failed ? 'Preview unavailable. Resolve the scan error first.' : 'Updating preview…')}</p>}
          <p className="note">{say('Choose a method for each date. ID-level Handling applies one method to all missing values.')}</p>
          <Figures label={`${say('Preview')} · ${item.id}`}>
            <thead><tr><th scope="col">{say('Date')}</th><th scope="col">{say('Handling')}</th><th scope="col" className="num">{say('Estimated value')}</th></tr></thead>
            <tbody>{rows.map((row) => {
              const method = own[row.ds] ?? base;
              return (
                <tr key={row.ds}>
                  <th scope="row">{formatForecastDate(row.ds, t.numberLocale)}</th>
                  <td><select aria-label={`${say(`Handling for ${item.id}`)} · ${formatForecastDate(row.ds, t.numberLocale)}`} value={method} disabled={item.entirely_missing} onChange={(event) => update({ value_overrides: { ...policy.value_overrides, [item.id]: { ...own, [row.ds]: event.target.value as PreparationMethod } } })}><Methods t={t} /></select></td>
                  <td className="num">{method === 'none' ? say('Unresolved') : waiting ? '—' : row.prepared == null ? say('Unresolved') : fmtNumber(row.prepared, 0, 2, t.numberLocale)}</td>
                </tr>
              );
            })}</tbody>
          </Figures>
        </div>
      )}
      {item.entirely_missing && <p className="note is-wrong">{say('This entire series is missing. Correct the original data.')}</p>}
      {item.error && <p className="note is-wrong">{say(formatCalendarMessage(item.error, t.numberLocale))}</p>}
    </article>
  );
}
