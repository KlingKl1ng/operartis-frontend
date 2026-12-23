import type { ReactNode } from 'react';
import { Lock, LockOpen, Undo2 } from 'lucide-react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Word } from '../../../app-shared/look/Word';
import { Choice } from '../../../app-shared/look/ui';
import { Info } from '../components/Info';
import { label } from '../components/Label';
import type { Optimizer, OriginField } from '../data/useOptimizer';
import { ERROR_PERSISTENCE, ORDER_INTERVALS, POLICIES, REVIEW_PERIODS, SERVICE_LEVEL, SERVICE_MEASURES } from '../domain/params';
import { everyWords, intervalWords, reviewWords, serviceWords } from '../domain/rhythm';
import type { Policy, ServiceMeasure } from '../domain/types';
import type { HelpTopic } from '../i18n/help';
import type { TextKey, Translator } from '../i18n';

export type SetupPart = 'policy' | 'review' | 'interval' | 'service';

const POLICY_WORDS: Record<Policy, TextKey> = { rsS: 'page.policy_rsS', rsq: 'page.policy_rsq' };
export const PERSISTENCE_WORDS: Record<number, TextKey> = { 0: 'setup.none', 0.3: 'setup.low', 0.5: 'setup.medium', 0.7: 'setup.high' };

/** The run in one sentence. Every underlined part opens where it is set. On a product's page it speaks of that product. */
export function RunSentence({ t, f, open, onOpen, onData }: { t: Translator; f: Optimizer; open: SetupPart | null; onOpen: (part: SetupPart | null) => void; onData: () => void }) {
  const { params, mixed } = f.settings;
  const word = (part: SetupPart, text: string, hint: TextKey) => (
    <Word title={t(hint)} open={open === part} disabled={f.busy} onClick={() => onOpen(open === part ? null : part)}>{text}</Word>
  );
  const parts: Record<string, ReactNode> = {
    items: t.products(f.skus.length),
    file: <Word file title={`${t('page.change_data')}: ${f.filename ?? ''}`} disabled={f.busy} onClick={onData}>{f.saved?.name ?? (f.inputSource?.kind === 'template' ? t('data.sample_name') : f.filename)}</Word>,
    review: word('review', reviewWords(t, params, mixed), 'page.change_review'),
    interval: word('interval', intervalWords(t, params, mixed), 'page.change_interval'),
    policy: word('policy', mixed.policy ? t('page.policy_differs') : t(POLICY_WORDS[params.policy]), 'page.change_policy'),
    service: word('service', serviceWords(t, params, mixed), 'page.change_service'),
  };
  const onBoard = f.product === null || f.skus.length === 1;
  return <Sentence text={t(onBoard ? 'page.say' : 'page.say_product')} parts={parts} />;
}

/** The settings behind the sentence, for the open product or for the ticked ones. */
export function SetupPanel({ t, f, part, onClose, onHelp }: { t: Translator; f: Optimizer; part: SetupPart; onClose: () => void; onHelp: (topic: HelpTopic) => void }) {
  const { params, mixed, disabled } = f.settings;
  const single = f.product;
  const change = f.changeSettings;

  // Values the file gives per product: on the board they are only named, on a product's page they are locked until the user opens them.
  const fromFile = (field: 'reviewPeriod' | 'serviceLevel') => (!f.fileFields[field] ? null : !single ? 'file' : f.locked[field] && !f.unlocked[single] ? 'locked' : 'open');
  const lockMark = (state: string | null) => (state === 'locked' ? <Lock size={14} aria-label={t('setup.locked')} /> : state === 'open' ? <LockOpen size={14} aria-label={t('setup.unlocked')} /> : null);
  const reviewState = fromFile('reviewPeriod');
  const levelState = fromFile('serviceLevel');

  const own = (field: OriginField, locked = false) => (single && f.isOwn(field) ? (
    <span className="own"><b>{t('setup.own')}</b>{!locked && <button type="button" className="plain" onClick={() => f.resetProductValue(single, field)}><Undo2 size={14} />{t('setup.own_reset')}</button>}</span>
  ) : null);
  const heading = (name: TextKey, asked: boolean, help: HelpTopic | null, extra?: ReactNode) => (
    <div className="setup-line"><h3 className={asked ? 'is-asked' : undefined}>{t(name)}{help && <Info t={t} topic={help} name={t(name)} onHelp={onHelp} />}{extra}</h3></div>
  );
  // A list that shows "Mixed" until a value is chosen for all ticked products.
  const list = <V extends number>({ name, value, options, differs, off, onPick }: { name: TextKey; value: V; options: Array<{ value: V; text: string }>; differs?: boolean; off?: boolean; onPick: (value: V) => void }) => (
    <select aria-label={t(name)} value={differs ? 'mixed' : String(value)} disabled={disabled || off} onChange={(event) => { const picked = options.find((option) => String(option.value) === event.target.value); if (picked) onPick(picked.value); }}>
      {differs && <option value="mixed" disabled>{t('setup.mixed')}</option>}
      {options.map((option) => <option key={option.value} value={String(option.value)}>{option.text}</option>)}
    </select>
  );
  const withValue = <V extends number>(values: readonly V[], value: V) => (values.includes(value) ? [...values] : [...values, value].sort((a, b) => a - b));

  // The days of an order interval are known only where one review period holds for all.
  const oneReview = !mixed.reviewPeriod && reviewState !== 'file';
  const report = f.validation?.persistence ?? null;
  const persistence = (value: number) => {
    const name = value === report ? t('setup.from_report') : PERSISTENCE_WORDS[value] ? t(PERSISTENCE_WORDS[value]) : t('setup.own_value');
    return value > 0 || value === report ? `${name} (${t.number(value, 0, 2)})` : name;
  };
  const persistences = [...new Set([...ERROR_PERSISTENCE, ...(report !== null ? [report] : []), ...(mixed.errorPersistence ? [] : [params.errorPersistence])])].sort((a, b) => a - b);
  const level = Math.round(params.serviceLevel * 1000) / 10;
  const levelOff = disabled || levelState === 'locked';
  const somethingMixed = Object.values(mixed).some(Boolean);
  const changed = single !== null && (f.changedSinceLoad(single) || f.unlocked[single]);

  return (
    <section id="setup" className="setup" aria-label={t('setup.title')}>
      <div className="setup-scope">
        <p>{single && f.skus.length > 1 ? t('setup.scope_product', { product: single }) : single ? null : f.ticked.length === 0 ? <strong className="is-wrong">{t('setup.scope_none')}</strong> : f.ticked.length === f.skus.length ? t('setup.scope_all', { products: t.products(f.skus.length) }) : <strong>{t('setup.scope_some', { count: t.number(f.ticked.length), products: t.products(f.skus.length) })}</strong>}{somethingMixed && ` ${t('setup.mixed_note')}`}</p>
        {single && (reviewState === 'locked' || levelState === 'locked') && <p><Lock size={15} aria-hidden="true" /> {t('setup.locked')} <button type="button" className="plain" onClick={() => f.unlock(single)}>{t('setup.unlock')}</button></p>}
        {changed && <p>{t('setup.edited')} <button type="button" className="plain" onClick={() => f.discardProductChanges(single)}>{t('setup.discard')}</button></p>}
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.policy', part === 'policy', 'policy')}
          <Choice<string> label={t('setup.policy')} value={mixed.policy ? '' : params.policy} disabled={disabled} options={POLICIES.map((policy) => ({ value: policy, label: t(`policy.${policy}` as TextKey) }))} onChange={(policy) => change({ policy: policy as Policy })} />
          {!mixed.policy && <p className="note">{t(`policy.${params.policy}_hint` as TextKey)}</p>}
          {own('policy')}
        </div>
        <div>
          {heading('setup.review', part === 'review', 'reviewPeriod', lockMark(reviewState))}
          {reviewState === 'file'
            ? <p className="note">{t('setup.from_file')}</p>
            : list({ name: 'setup.review', value: params.reviewPeriod, options: withValue<number>(REVIEW_PERIODS, params.reviewPeriod).map((days) => ({ value: days, text: everyWords(t, days) })), differs: mixed.reviewPeriod, off: reviewState === 'locked', onPick: (reviewPeriod) => change({ reviewPeriod }) })}
          {own('reviewPeriod', reviewState === 'locked')}
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.interval', part === 'interval', 'orderInterval')}
          {list({ name: 'setup.interval', value: params.orderInterval, options: withValue<number>(ORDER_INTERVALS, params.orderInterval).map((count) => ({ value: count, text: oneReview ? everyWords(t, count * params.reviewPeriod) : t('setup.reviews', { count: t.number(count) }) })), differs: mixed.orderInterval, onPick: (orderInterval) => change({ orderInterval }) })}
          <p className="note">{t('setup.interval_note')}</p>
          {own('orderInterval')}
        </div>
        <div>
          {heading('setup.persistence', false, 'errorPersistence')}
          {list({ name: 'setup.persistence', value: params.errorPersistence, options: persistences.map((value) => ({ value, text: persistence(value) })), differs: mixed.errorPersistence, onPick: (errorPersistence) => change({ errorPersistence }) })}
          {own('errorPersistence')}
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.service', part === 'service', 'serviceLevel', lockMark(levelState))}
          <label className="field"><span>{t('setup.measure')}</span>
            <select value={mixed.serviceMeasure ? 'mixed' : params.serviceMeasure} disabled={disabled} onChange={(event) => change({ serviceMeasure: event.target.value as ServiceMeasure })}>
              {mixed.serviceMeasure && <option value="mixed" disabled>{t('setup.mixed')}</option>}
              {SERVICE_MEASURES.map((measure) => <option key={measure} value={measure}>{t(`measure.${measure}` as TextKey).replace(/_([a-z])/, ' $1')}</option>)}
            </select>
          </label>
          {!mixed.serviceMeasure && <p className="note">{label(t(`measure.${params.serviceMeasure}_hint` as TextKey))}</p>}
        </div>
        {levelState === 'file' ? <p className="note">{t('setup.from_file')}</p> : (
          <div className="level">
            <p><span>{t('setup.level')}</span> <output className="big">{mixed.serviceLevel ? t('setup.mixed') : t.percent(level / 100, 0, 1)}</output></p>
            <input type="range" min={SERVICE_LEVEL.min} max={SERVICE_LEVEL.max} step={SERVICE_LEVEL.step} value={level} disabled={levelOff} aria-label={t('setup.service')} aria-valuetext={t.percent(level / 100, 0, 1)} style={{ '--at': `${((Math.min(SERVICE_LEVEL.max, Math.max(SERVICE_LEVEL.min, level)) - SERVICE_LEVEL.min) / (SERVICE_LEVEL.max - SERVICE_LEVEL.min)) * 100}%` } as React.CSSProperties} onChange={(event) => change({ serviceLevel: Number(event.target.value) / 100 })} />
            <Choice<string> label={t('setup.service')} value={mixed.serviceLevel ? '' : String(level)} disabled={levelOff} options={SERVICE_LEVEL.presets.map((preset) => ({ value: String(preset), label: t.percent(preset / 100, 0, 1) }))} onChange={(preset) => change({ serviceLevel: Number(preset) / 100 })} />
          </div>
        )}
        {own('serviceLevel', levelState === 'locked')}
      </div>
      {(reviewState === 'file' || levelState === 'file') && <p className="note setup-scope">{t('setup.from_file_note')}</p>}
      <button type="button" className="btn line small setup-done" onClick={onClose}>{t('page.done')}</button>
    </section>
  );
}
