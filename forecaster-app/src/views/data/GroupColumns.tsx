import { X } from 'lucide-react';
import { count } from '../../components/words';
import type { Sources } from '../../data/useSources';
import { MAX_GROUP_LEVELS, MAX_GROUPED_LINES, MAX_RATIOS, ratioComplete } from '../../domain/structure';
import type { PreviewReview, SourceRatio, SourceStructure } from '../../domain/types';
import type { TextKey, Translator } from '../../i18n';

const counted = (t: Translator, key: 'state_found' | 'state_sums' | 'state_ratios' | 'sum_of', value: number) => t(`groups.${key}${value === 1 ? '_one' : ''}` as TextKey, { count: count(value, t) });
export const sumOf = (t: Translator, lines: number) => counted(t, 'sum_of', lines);

/** What the step says while it is closed: open suggestions first, then what is calculated. */
export function groupsState(t: Translator, used: SourceStructure | null, open: number, plan: PreviewReview['structure'] | null): string {
  if (open) return counted(t, 'state_found', open);
  if (!used) return t('groups.optional');
  const of = (role: 'sum' | 'ratio') => (plan?.calculated || []).filter((item) => item.role === role).length;
  const made = [...(of('sum') ? [counted(t, 'state_sums', of('sum'))] : []), ...(of('ratio') ? [counted(t, 'state_ratios', of('ratio'))] : [])].join(', ');
  return [...used.groups, ...(made ? [made] : used.groups.length ? [t('groups.state_flat')] : [])].join(' · ');
}

/** Which columns group the lines, what is added up, and which sums are divided by which. */
export function GroupColumns({ t, s }: { t: Translator; s: Sources }) {
  const { columns, structure, subtotals, setStructure } = s;
  const lines = s.review?.item_count ?? 0;
  if (lines + Object.keys(structure.subtotals).length > MAX_GROUPED_LINES) return <p className="note">{t('groups.too_many', { max: count(MAX_GROUPED_LINES, t), count: count(lines, t) })}</p>;

  const levels = Array.from({ length: Math.min(MAX_GROUP_LEVELS, structure.groups.length + 1) }, (_, level) => level)
    .filter((level) => level < structure.groups.length || columns.some((column) => !structure.groups.includes(column.header)));
  const setLevel = (level: number, header: string) => {
    // Another column at this level: it is taken away from where it stood below. Without one the levels below go too.
    const above = structure.groups.slice(0, level);
    s.setGroups(header ? [...above.filter((name) => name !== header), header, ...structure.groups.slice(level + 1).filter((name) => name !== header)] : above);
  };

  const added = structure.measure ? `same:${structure.measure}` : structure.add_up ? 'all' : 'nothing';
  const setAdded = (value: string) => {
    if (value.startsWith('same:')) s.addSame(value.slice(5));
    // The parts of a ratio are measures while there is a column for them, and lines while there is none.
    else setStructure({ measure: null, add_up: value === 'all', apart: [], ratios: structure.measure ? [] : structure.ratios });
  };
  const kinds = columns.find((column) => column.header === structure.measure)?.values || [];
  const needed = new Set(structure.ratios.flatMap((ratio) => [ratio.top, ratio.bottom]));
  const names = [...(s.review?.items || []).map((item) => item.id), ...Object.keys(structure.subtotals)];
  const parts = (structure.measure ? kinds : [...new Set(names)]).filter((name) => !structure.apart.includes(name));
  const setRatio = (at: number, patch: Partial<SourceRatio>) => setStructure({ ratios: structure.ratios.map((ratio, index) => (index === at ? { ...ratio, ...patch } : ratio)) });
  const take = (chosen: typeof subtotals) => setStructure({ subtotals: Object.fromEntries(chosen.map((item) => [item.line, item.lines])) });
  const taken = (line: string) => Object.hasOwn(structure.subtotals, line);

  return (
    <section aria-label={t('groups.step')} className="grouping">
      <p>{t('groups.lead')}</p>
      {subtotals.length > 0 && (
        <fieldset className={`advice ${s.openSubtotals ? 'is-asking' : ''}`}>
          <legend>{t('groups.found')}</legend>
          <p>{t('groups.found_note')}</p>
          {subtotals.map((item) => (
            <label key={item.line} className="confirm"><input type="checkbox" className="tickbox" checked={taken(item.line)} onChange={() => take(subtotals.filter((other) => (other.line === item.line) !== taken(other.line)))} />
              <span><strong>{item.line}</strong> <small title={item.lines.join(' + ')}>{t('groups.found_of', { lines: item.lines.join(' + ') })}</small></span></label>
          ))}
          {s.openSubtotals > 1 && <button type="button" className="btn line small" onClick={() => take(subtotals)}>{t('groups.found_all')}</button>}
        </fieldset>
      )}
      {columns.length > 0 ? (
        <div className="fields">
          {levels.map((level) => (
            <label key={level} className="field"><span>{t(level ? 'groups.then' : 'groups.first')}</span>
              <select value={structure.groups[level] || ''} onChange={(event) => setLevel(level, event.target.value)}>
                <option value="">{t(level ? 'groups.no_more' : 'groups.nothing')}</option>
                {columns.filter((column) => !structure.groups.slice(0, level).includes(column.header)).map((column) => <option key={column.header} value={column.header}>{column.header}</option>)}
              </select>
            </label>
          ))}
        </div>
      ) : <p className="note">{t('groups.no_columns')}</p>}
      <label className="field"><span>{t('groups.add')}</span>
        <select value={added} onChange={(event) => setAdded(event.target.value)}>
          <option value="nothing">{t(Object.keys(structure.subtotals).length ? 'groups.add_ticked' : 'groups.add_nothing')}</option>
          <option value="all">{t('groups.add_all')}</option>
          {columns.filter((column) => !structure.groups.includes(column.header)).map((column) => <option key={column.header} value={`same:${column.header}`}>{t('groups.add_same', { column: column.header })}</option>)}
        </select>
      </label>
      {kinds.length > 0 && (
        <fieldset className="kinds">
          <legend>{t('groups.kinds')}</legend>
          {kinds.map((kind) => (
            <label key={kind} className="confirm" title={needed.has(kind) ? t('groups.kind_needed') : undefined}>
              <input type="checkbox" className="tickbox" checked={!structure.apart.includes(kind)} disabled={needed.has(kind)} onChange={() => setStructure({ apart: structure.apart.includes(kind) ? structure.apart.filter((name) => name !== kind) : [...structure.apart, kind] })} /><span>{kind}</span>
            </label>
          ))}
          <p className="note">{t('groups.kinds_note')}</p>
        </fieldset>
      )}
      <fieldset className="ratios">
        <legend>{t('groups.ratios')}</legend>
        <p className="note">{t('groups.ratio_lead')}</p>
        {structure.ratios.map((ratio, at) => {
          const part = (key: 'top' | 'bottom') => (
            <label className="field"><span>{t(`groups.ratio_${key}`)}</span>
              <select value={ratio[key]} onChange={(event) => setRatio(at, { [key]: event.target.value })}>
                <option value="">{t('groups.ratio_choose')}</option>
                {/* A part another change took away stays to be seen until something else is chosen. */}
                {[...parts, ...(ratio[key] && !parts.includes(ratio[key]) ? [ratio[key]] : [])].map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          );
          return (
            <div key={at} className="ratio">
              <div className="fields">
                <label className="field"><span>{t('groups.ratio_name')}</span><input value={ratio.name} maxLength={120} placeholder={t('groups.ratio_example')} onChange={(event) => setRatio(at, { name: event.target.value })} /></label>
                {part('top')}{part('bottom')}
              </div>
              <div className="ratio-foot">
                <label className="confirm"><input type="checkbox" className="tickbox" checked={ratio.percent} onChange={() => setRatio(at, { percent: !ratio.percent })} /><span>{t('groups.ratio_percent')}</span></label>
                <button type="button" className="square" aria-label={t('groups.ratio_remove', { name: ratio.name || t('groups.ratios') })} title={t('groups.ratio_remove', { name: ratio.name || t('groups.ratios') })} onClick={() => setStructure({ ratios: structure.ratios.filter((_, index) => index !== at) })}><X size={18} /></button>
              </div>
              {!ratioComplete(ratio, structure.ratios) && <p className="note is-gold" role="status">{t('groups.ratio_open')}</p>}
            </div>
          );
        })}
        {structure.ratios.length < MAX_RATIOS && parts.length > 1 && <button type="button" className="btn line small" onClick={() => setStructure({ ratios: [...structure.ratios, { name: '', top: '', bottom: '', percent: true }] })}>{t('groups.ratio_add')}</button>}
      </fieldset>
    </section>
  );
}
