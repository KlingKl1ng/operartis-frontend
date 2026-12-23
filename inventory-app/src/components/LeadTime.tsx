import { Plus, X } from 'lucide-react';
import { Drawer } from '../../../app-shared/look/ui';
import { LEAD_TIME_KIND } from '../domain/columns';
import { leadTimeMean, leadTimeProbabilitySum, leadTimeValuesValid } from '../domain/params';
import type { LeadTimeConfig, LeadTimeType } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { NumberField } from './NumberField';

const KINDS: LeadTimeType[] = ['deterministic', 'value', 'poisson', 'binomial', 'uniform'];
const whole = (typed: number) => (Number.isInteger(typed) && typed >= 1 ? typed : null);

/** How long a delivery takes: always the same, or one of several kinds of chance. */
export function LeadTimeEditor({ t, config, onChange }: { t: Translator; config: LeadTimeConfig; onChange: (config: LeadTimeConfig) => void }) {
  const set = (patch: Partial<LeadTimeConfig>) => onChange({ ...config, ...patch });
  const field = (name: TextKey, value: number, accept: (typed: number) => number | null, take: (value: number) => void) => (
    <label className="field"><span>{t(name)}</span><NumberField label={t(name)} value={value} accept={accept} onCommit={(next) => { if (next !== null) take(next); }} /></label>
  );
  const setRow = (index: number, patch: Partial<LeadTimeConfig['values'][number]>) => set({ values: config.values.map((row, at) => (at === index ? { ...row, ...patch } : row)) });
  const valid = leadTimeValuesValid(config);
  return (
    <div className="lead-time">
      <label className="field is-wide"><span>{t('leadtime.kind')}</span>
        <select value={config.type} onChange={(event) => set({ type: event.target.value as LeadTimeType })}>{KINDS.map((kind) => <option key={kind} value={kind}>{t(LEAD_TIME_KIND[kind])}</option>)}</select>
      </label>
      {config.type === 'deterministic' && <div className="fields">{field('leadtime.days', config.deterministicValue, whole, (deterministicValue) => set({ deterministicValue }))}</div>}
      {config.type === 'poisson' && <div className="fields">{field('leadtime.mean', config.poissonLambda, (typed) => (typed >= 0.1 ? typed : null), (poissonLambda) => set({ poissonLambda }))}</div>}
      {config.type === 'binomial' && <div className="fields">{field('leadtime.trials', config.binomialN, whole, (binomialN) => set({ binomialN }))}{field('leadtime.chance', config.binomialP, (typed) => (typed >= 0 && typed <= 1 ? typed : null), (binomialP) => set({ binomialP }))}</div>}
      {config.type === 'uniform' && <div className="fields">{field('leadtime.min', config.uniformMin, (typed) => (typed <= config.uniformMax ? whole(typed) : null), (uniformMin) => set({ uniformMin }))}{field('leadtime.max', config.uniformMax, (typed) => (typed >= config.uniformMin ? whole(typed) : null), (uniformMax) => set({ uniformMax }))}</div>}
      {config.type === 'value' && (
        <>
          <table className="figures is-entry">
            <thead><tr><th scope="col">{t('leadtime.days')}</th><th scope="col">{t('leadtime.probability')} (%)</th><td /></tr></thead>
            <tbody>
              {config.values.map((row, index) => (
                <tr key={index}>
                  <td><NumberField label={`${t('leadtime.days')} ${index + 1}`} value={row.value} accept={whole} onCommit={(value) => { if (value !== null) setRow(index, { value }); }} /></td>
                  <td><NumberField label={`${t('leadtime.probability')} ${index + 1}`} value={Math.round(row.probability * 10000) / 100} accept={(typed) => (typed >= 0 && typed <= 100 ? typed : null)} onCommit={(value) => { if (value !== null) setRow(index, { probability: value / 100 }); }} /></td>
                  <td>{config.values.length > 1 && <button type="button" className="square" aria-label={`${t('leadtime.remove')} ${index + 1}`} title={t('leadtime.remove')} onClick={() => set({ values: config.values.filter((_, at) => at !== index) })}><X size={17} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="setup-line">
            <button type="button" className="plain" onClick={() => set({ values: [...config.values, { value: 14, probability: 0 }] })}><Plus size={16} />{t('leadtime.add')}</button>
            <p className={`note ${valid ? '' : 'is-wrong'}`}>{t('leadtime.sum', { share: t.percent(leadTimeProbabilitySum(config), 0, 1) })}</p>
          </div>
          {!valid && <p className="note is-wrong" role="alert">{t('leadtime.invalid')}</p>}
        </>
      )}
      {(config.type === 'value' || config.type === 'binomial' || config.type === 'uniform') && <p className="note">{t('leadtime.expected', { count: t.number(leadTimeMean(config), 0, 1) })}</p>}
    </div>
  );
}

/** The lead time of one product, or (product null) the default for all of them. */
export function LeadTimeWindow({ t, product, config, own, onChange, onReset, onClose }: {
  t: Translator; product: string | null; config: LeadTimeConfig;
  /** The product has one of its own; without it, it follows the default. */
  own: boolean;
  onChange: (config: LeadTimeConfig) => void; onReset: () => void; onClose: () => void;
}) {
  return (
    <Drawer title={product === null ? t('leadtime.default') : t('leadtime.of', { product })} closeLabel={t('page.close')} onClose={onClose}>
      <p className="note">{t(product === null ? 'leadtime.default_hint' : own ? 'leadtime.own_hint' : 'leadtime.inherited_hint')} {product !== null && own && <button type="button" className="plain" onClick={onReset}>{t('params.use_default')}</button>}</p>
      <LeadTimeEditor t={t} config={config} onChange={onChange} />
      <button type="button" className="btn dark drawer-done" onClick={onClose}>{t('page.done')}</button>
    </Drawer>
  );
}
