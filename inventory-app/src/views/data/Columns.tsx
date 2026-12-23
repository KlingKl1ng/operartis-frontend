import type { ReactNode } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { NumberField } from '../../components/NumberField';
import { withParameter } from '../../domain/roles';
import { PARAM_COLUMN_KEYS, type LockState, type Mapping } from '../../domain/types';
import type { TextKey, Translator } from '../../i18n';
import { mappingComplete } from '../../parsing/mapping';

const FACTORS = [1.2, 1.3, 1.4, 1.5];

function Step({ title, state, tone, open, children }: { title: string; state: string; tone?: 'done' | 'open'; open?: boolean; children: ReactNode }) {
  return (
    <details className="step" data-tone={tone} open={open || undefined}>
      <summary><strong>{title}</strong><span>{state}</span></summary>
      <div className="step-body">{children}</div>
    </details>
  );
}

/** Which column is what: the layout found in the file, its columns, and what the file says about stock and lead times. */
export function Columns({ t, headers, mapping, locks, onChange }: { t: Translator; headers: string[]; mapping: Mapping; locks: LockState; onChange: (mapping: Mapping, locks: LockState) => void }) {
  const set = (patch: Partial<Mapping>) => onChange({ ...mapping, ...patch } as Mapping, locks);
  const column = (name: TextKey, value: string | undefined, take: (column: string) => void, optional = false) => (
    <label className="field"><span>{t(name)}</span>
      <select value={value ?? ''} aria-invalid={(!optional && !value) || undefined} onChange={(event) => take(event.target.value)}>
        <option value="">{t(optional ? 'map.none' : 'map.choose')}</option>
        {headers.map((header, index) => <option key={index} value={header}>{header}</option>)}
      </select>
    </label>
  );
  const fact = (name: TextKey, count: number) => <div><dt>{t(name)}</dt><dd>{t('map.count', { count: t.number(count) })}</dd></div>;
  const { format } = mapping;
  const complete = mappingComplete(mapping);
  const given = PARAM_COLUMN_KEYS.filter((key) => mapping[key]).length;
  const dates = mapping.date_columns ?? [];
  return (
    <>
      <Step title={t('map.columns')} state={complete ? t(`map.${format}` as TextKey) : t('map.columns_check')} tone={complete ? 'done' : 'open'} open>
        <div className="fields">
          {column('map.sku', mapping.sku_id, (sku_id) => set({ sku_id }), format === 'vertical')}
          {format === 'vertical' && <>{column('map.date', mapping.date, (date) => set({ date }))}{column('map.p50', mapping.p50, (p50) => set({ p50 }))}{column('map.p90', mapping.p90, (p90) => set({ p90 }))}</>}
          {format === 'horizontal' && column('map.start', mapping.start_date, (start_date) => set({ start_date }), true)}
          {format === 'operartis_residual' && column('map.error', mapping.resid_std, (resid_std) => set({ resid_std }))}
          {format === 'operartis_residual' && (
            <label className="field"><span>{t('map.horizon')}</span>
              <NumberField label={t('map.horizon')} value={mapping.forecast_horizon} accept={(typed) => (Number.isInteger(typed) && typed >= 1 && typed <= dates.length ? typed : null)} onCommit={(horizon) => { if (horizon) set({ forecast_horizon: horizon, forecast_columns: dates.slice(-horizon) }); }} />
            </label>
          )}
          {format === 'forecaster' && (
            <label className="field"><span>{t('map.factor')}</span>
              <select value={mapping.p90_variance_factor ?? 1.3} onChange={(event) => set({ p90_variance_factor: Number(event.target.value) })}>{FACTORS.map((factor) => <option key={factor} value={factor}>{t.number(factor, 1, 1)}×</option>)}</select>
            </label>
          )}
        </div>
        {format === 'operartis_residual' && <p className="note">{t('map.horizon_note', { count: t.number(mapping.forecast_columns?.length) })}</p>}
        {(format === 'horizontal' || format === 'forecaster_prefixed') && <dl className="facts">{fact('map.demand_count', mapping.p50_columns?.length ?? 0)}{fact('map.upper_count', mapping.p90_columns?.length ?? 0)}</dl>}
        {(format === 'forecaster' || format === 'operartis_residual') && <dl className="facts">{fact('map.date_count', dates.length)}</dl>}
      </Step>
      <Step title={t('map.parameters')} state={given ? t('map.parameters_state', { count: t.number(given) }) : t('map.parameters_none')} tone={given ? 'done' : undefined} open={given > 0}>
        <p className="note">{t('map.lock_note')}</p>
        <div className="parameter-columns">
          {PARAM_COLUMN_KEYS.map((key) => {
            const name = `map.${key}` as TextKey;
            const locked = Boolean(mapping[key] && locks[key]);
            return (
              <div key={key}>
                {column(name, mapping[key], (picked) => { const next = withParameter(mapping, locks, key, picked); onChange(next.mapping as Mapping, next.locks); }, true)}
                <button type="button" className="square" aria-pressed={locked} disabled={!mapping[key]} aria-label={`${t('map.lock')}: ${t(name)}`} title={t('map.lock')} onClick={() => onChange(mapping, { ...locks, [key]: !locks[key] })}>{locked ? <Lock size={17} /> : <LockOpen size={17} />}</button>
              </div>
            );
          })}
        </div>
      </Step>
    </>
  );
}
