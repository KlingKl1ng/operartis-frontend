import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { Spark } from '../components/Spark';
import type { Analyzer } from '../data/useAnalysis';
import { listItems, nextSort, type Sort, type SortKey } from '../domain/list';
import { cutOf } from '../domain/pareto';
import { amount, cellText } from '../domain/source';
import type { ClassCode } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

const FIRST = 100;
const COLUMNS: SortKey[] = ['class', 'sku', 'pattern', 'totalValue', 'cumPct', 'cv', 'avgDemand'];

/** What the list is narrowed down to: a class, or the most valuable items. */
export interface Narrow { code: ClassCode | null; top: number | null }

/** Every item as a row. Before the run it shows the demand as it stands in the file. */
export function List({ t, f, narrow, onNarrow, query, setQuery, sort, setSort }: { t: Translator; f: Analyzer; narrow: Narrow; onNarrow: (narrow: Narrow) => void; query: string; setQuery: (query: string) => void; sort: Sort; setSort: (sort: Sort) => void }) {
  const { source, items } = f;
  const sorted = items.length > 0;
  const raw = useMemo(() => (sorted || !source ? [] : source.rows.map((row, index) => ({ key: index, name: cellText(row[source.mapping.sku!]) || '–', demand: source.mapping.data.map((column) => amount(row[column])), item: null }))), [source, sorted]);
  const rows = useMemo(() => {
    if (sorted) return listItems(items, { query, ...narrow }, sort).map(({ item, rank }) => ({ key: rank, name: String(item.sku), demand: item.demandHistory, item }));
    const wanted = query.trim().toLowerCase();
    return wanted ? raw.filter((row) => row.name.toLowerCase().includes(wanted)) : raw;
  }, [sorted, items, raw, query, narrow, sort]);
  const [shown, setShown] = useState(FIRST);
  useEffect(() => { setShown(FIRST); }, [query, narrow, sort, source]);

  const label = (key: SortKey) => t(`list.${key}` as TextKey);
  const isNumber = (key: SortKey) => !['class', 'sku', 'pattern'].includes(key);
  const heading = (key: SortKey) => (
    <th key={key} scope="col" className={`is-${key} ${isNumber(key) ? 'num' : ''}`} aria-sort={sorted && sort.key === key ? (sort.down ? 'descending' : 'ascending') : 'none'}>
      {sorted ? <button type="button" onClick={() => setSort(nextSort(sort, key))}>{label(key)}{sort.key === key && (sort.down ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}</button> : label(key)}
    </th>
  );
  const top = narrow.top != null ? cutOf(items, narrow.top) : null;
  const all = sorted ? items.length : raw.length;
  return (
    <section id="items" className={`board ${sorted ? '' : 'is-bare'}`} aria-labelledby="items-title">
      <header className="part-head"><h3 id="items-title" tabIndex={-1}>{t('list.title')}</h3><p role="status">{rows.length === all ? t.items(all) : t('list.count', { shown: t.number(rows.length), total: t.number(all) })}</p></header>
      {sorted && (narrow.code || top) && (
        <div className="callout">
          <p><strong>{narrow.code ? `${narrow.code}: ${t(`meaning.${narrow.code}` as TextKey)}` : t('list.top', { items: t.items(top!.count), share: t.percent(top!.value, 0, 1) })}</strong></p>
          {narrow.code && <p>{t(`meaning.${narrow.code}_text` as TextKey)}</p>}
          <button type="button" className="plain" onClick={() => onNarrow({ code: null, top: null })}>{t('list.all')}</button>
        </div>
      )}
      <div className="board-bar">
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('list.find')} aria-label={t('list.find')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('data.clear')}><X size={16} /></button>}</label>
        {sorted && (
          <label className="sort">
            <span className="sr">{t('list.sort')}</span>
            <select value={sort.key} onChange={(event) => setSort(nextSort({ key: sort.key, down: false }, event.target.value as SortKey))}>{COLUMNS.map((key) => <option key={key} value={key}>{label(key)}</option>)}</select>
            <button type="button" className="square" aria-label={t('list.turn')} title={t('list.turn')} onClick={() => setSort({ ...sort, down: !sort.down })}>{sort.down ? <ArrowDown size={16} /> : <ArrowUp size={16} />}</button>
          </label>
        )}
        <ul className="keys" aria-hidden="true"><li><i className="key" />{t('list.legend_demand')}</li><li><i className="key is-average" />{t('list.legend_average')}</li></ul>
      </div>
      <table>
        <thead><tr>{(sorted ? COLUMNS : (['sku', 'pattern'] as SortKey[])).map(heading)}</tr></thead>
        <tbody>
          {rows.slice(0, shown).map(({ key, name, demand, item }) => (
            <tr key={key} className="item">
              {item && <td className="is-class"><i className={`mark is-${item.xyz}`} />{item.class}</td>}
              <th scope="row" className="is-sku" title={name}><b>{name}</b></th>
              <td className="is-pattern"><Spark values={demand} /></td>
              {item && (
                <>
                  <td className="num is-totalValue" data-label={label('totalValue')}>{t.number(item.totalValue)}</td>
                  <td className="num is-cumPct" data-label={label('cumPct')}>{t.percent(item.cumPct, 1, 1)}</td>
                  <td className="num is-cv" data-label={label('cv')}>{t.number(item.cv, 2, 2)}</td>
                  <td className="num is-avgDemand" data-label={label('avgDemand')}>{t.number(item.avgDemand, 0, 1)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="none">{t('list.no_match')}</p>}
      {rows.length > shown && <button type="button" className="btn line small more-rows" onClick={() => setShown(shown + 200)}>{t('list.more', { count: t.number(Math.min(200, rows.length - shown)) })}</button>}
    </section>
  );
}
