import { X } from 'lucide-react';
import { MAX_RATIOS, ratioComplete } from '../../domain/structure';
import type { SourceRatio } from '../../domain/types';
import type { Translator } from '../../i18n';

/** Ratios to calculate: a name, what is divided and by what. */
export function Ratios({ t, parts, ratios, change, lead, example }: { t: Translator; parts: string[]; ratios: SourceRatio[]; change: (ratios: SourceRatio[]) => void; lead: string; example: string }) {
  const set = (at: number, patch: Partial<SourceRatio>) => change(ratios.map((ratio, index) => (index === at ? { ...ratio, ...patch } : ratio)));
  return (
    <fieldset className="ratios">
      <legend>{t('groups.ratios')}</legend>
      <p className="note">{lead}</p>
      {ratios.map((ratio, at) => {
        const part = (key: 'top' | 'bottom') => (
          <label className="field"><span>{t(`groups.ratio_${key}`)}</span>
            <select value={ratio[key]} onChange={(event) => set(at, { [key]: event.target.value })}>
              <option value="">{t('groups.ratio_choose')}</option>
              {/* A part another change took away stays to be seen until something else is chosen. */}
              {[...parts, ...(ratio[key] && !parts.includes(ratio[key]) ? [ratio[key]] : [])].map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        );
        const remove = t('groups.ratio_remove', { name: ratio.name || t('groups.ratios') });
        return (
          <div key={at} className="ratio">
            <div className="fields">
              <label className="field"><span>{t('groups.ratio_name')}</span><input value={ratio.name} maxLength={120} placeholder={example} onChange={(event) => set(at, { name: event.target.value })} /></label>
              {part('top')}{part('bottom')}
            </div>
            <div className="ratio-foot">
              <label className="confirm"><input type="checkbox" className="tickbox" checked={ratio.percent} onChange={() => set(at, { percent: !ratio.percent })} /><span>{t('groups.ratio_percent')}</span></label>
              <button type="button" className="square" aria-label={remove} title={remove} onClick={() => change(ratios.filter((_, index) => index !== at))}><X size={18} /></button>
            </div>
            {!ratioComplete(ratio, ratios) && <p className="note is-gold" role="status">{t('groups.ratio_open')}</p>}
          </div>
        );
      })}
      {ratios.length < MAX_RATIOS && parts.length > 1 && <button type="button" className="btn line small" onClick={() => change([...ratios, { name: '', top: '', bottom: '', percent: true }])}>{t('groups.ratio_add')}</button>}
    </fieldset>
  );
}
