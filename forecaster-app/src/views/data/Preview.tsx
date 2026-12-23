import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { count } from '../../components/words';
import type { Sources } from '../../data/useSources';
import { parseForecastHeaderDate } from '../../domain/frequency';
import { fmtNumber, formatForecastDate, formatForecastHeader } from '../../domain/format';
import {
  filterPreparationRecords, horizontalForecastPreview, horizontalPreviewCell, horizontalPreviewPageSize, indexPreviewRows, preparationPreviewCells, previewSearchTerms, searchPreviewRows,
} from '../../domain/preview';
import { blankForecastCell, verticalForecastPreviewRows } from '../../domain/source';
import type { PreparationRecord, SourceRecord } from '../../domain/types';
import type { Translator } from '../../i18n';

const PAGE = 20;
const only = <R extends PreparationRecord | SourceRecord>(rows: readonly R[], item: string): R[] => (item ? rows.filter((row) => row.unique_id === item) : [...rows]);

/** The data as it will be used: laid out like the file, with what was prepared and what is still open. */
export function Preview({ t, s }: { t: Translator; s: Sources }) {
  const say = t.dialog;
  const { source, review, info } = s;
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [item, setItem] = useState('');
  const mapping = source ? JSON.stringify([source.mapping, source.format]) : '';
  useEffect(() => { setPage(0); setQuery(''); setItem(''); }, [source?.file, mapping]);
  const wanted = useDeferredValue(query);
  const terms = useMemo(() => previewSearchTerms(wanted), [wanted]);
  const prepared = !!(review?.missing_count || review?.conflict_count || review?.unusual_count || review?.set_aside_count || review?.policy?.operating_calendar?.enabled);

  const raw = useMemo(() => verticalForecastPreviewRows(source), [source]);
  const rawIndex = useMemo(() => (prepared ? [] : indexPreviewRows(raw, (row) => [row.unique_id, row.ds, formatForecastHeader(row.ds, t.numberLocale), row.quantity])), [raw, prepared, t]);
  const readyIndex = useMemo(() => (prepared ? indexPreviewRows(review?.records || [], (row) => { const cells = preparationPreviewCells(row); return [...cells, ...cells.slice(2).map((cell) => say(String(cell))), formatForecastDate(row.ds, t.numberLocale)]; }) : []), [review?.records, prepared, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const records: ReadonlyArray<PreparationRecord | SourceRecord> = prepared ? review?.records || [] : raw;
  const found: ReadonlyArray<PreparationRecord | SourceRecord> = useMemo(() => (!terms.length ? records : prepared ? searchPreviewRows(readyIndex, terms) : searchPreviewRows(rawIndex, terms)), [records, terms, prepared, readyIndex, rawIndex]);
  const ids = useMemo(() => [...new Set(records.map((row) => String(row.unique_id)).filter(Boolean))], [records]);
  const everything = useMemo(() => only(records, item), [records, item]);
  const rows = useMemo(() => (prepared ? filterPreparationRecords({ items: review?.items || [], records: found as PreparationRecord[] }, item, false, false) as Array<PreparationRecord | SourceRecord> : only(found, item)), [found, item, prepared, review?.items]);

  const wide = useMemo(() => (source?.format === 'horizontal' ? horizontalForecastPreview(everything, terms.length ? rows : everything, prepared) : null), [source?.format, everything, rows, terms, prepared]);
  // Prepared periods come back as full dates; a column keeps the heading it has in the file where one stands for that date.
  const headings = useMemo(() => {
    const names = new Map<number, string>();
    if (source?.format !== 'horizontal') return names;
    const start = source.headers.indexOf(source.mapping.start as string);
    const end = source.headers.indexOf(source.mapping.end as string);
    for (const header of start >= 0 && end >= start ? source.headers.slice(start, end + 1) : []) {
      const time = parseForecastHeaderDate(header);
      if (Number.isFinite(time) && !names.has(time)) names.set(time, header);
    }
    return names;
  }, [source]);
  const heading = (date: string) => {
    const header = prepared ? headings.get(parseForecastHeaderDate(String(date).replace(/T00:00:00(?:\.0+)?Z?$/, ''))) : date;
    return header != null ? formatForecastHeader(header, t.numberLocale) : formatForecastDate(date, t.numberLocale);
  };

  const size = wide ? horizontalPreviewPageSize(wide.dates.length) : PAGE;
  const shown = wide ? wide.items.length : rows.length;
  const whole = wide ? wide.total : everything.length;
  useEffect(() => { setPage((at) => Math.min(at, Math.max(0, Math.ceil(shown / size) - 1))); }, [shown, size]);
  if (!source) return null;
  const from = page * size;
  const drivers = !prepared && s.driverConfig ? s.driverConfig.columns.map((column) => source.headers[column.column]) : [];
  const empty = s.unmapped ? t('mapping.select_column') : say(prepared || wide ? 'No rows match. Try another search or adjust the preview filters.' : 'No rows match. Try another search.');
  const n = (value: number) => count(value, t);
  const value = (cell: number | string) => (typeof cell === 'number' ? fmtNumber(cell, 0, 4, t.numberLocale) : say(cell));

  return (
    <section className="preview" aria-label={t('mapping.preview')}>
      <div className="preview-bar">
        <h3>{t('mapping.preview')} <small>{n(info.items)} {t('mapping.items')} · {n(info.count)} {t('mapping.months_detected')}</small></h3>
        {ids.length > 0 && <select aria-label={say('Preview item')} value={item} onChange={(event) => { setItem(event.target.value); setPage(0); }}><option value="">{say('All items')}</option>{ids.map((id) => <option key={id} value={id}>{id}</option>)}</select>}
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" aria-label={say('Search Data Preview')} placeholder={say('Search preview…')} value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} onKeyDown={(event) => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery(''); } }} />{query && <button type="button" aria-label={say('Clear preview search')} onClick={() => setQuery('')}><X size={16} /></button>}</label>
      </div>
      {terms.length > 0 && <p className="note" role="status">{n(shown)} {say('of')} {n(whole)} {say(wide ? 'items match within the current filters.' : 'rows match within the current filters.')}</p>}
      <div className="scroll is-data" tabIndex={0} role="region" aria-label={say('Data Preview')}>
        {wide ? (
          <table className="figures is-wide">
            <thead><tr><th scope="col">{say('Item ID')}</th>{wide.dates.map((date) => <th key={date} scope="col" className="num">{heading(date)}</th>)}</tr></thead>
            <tbody>
              {!wide.items.length && <tr><td colSpan={1 + wide.dates.length}>{empty}</td></tr>}
              {wide.items.slice(from, from + size).map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.id}</th>
                  {wide.dates.map((date) => {
                    const cell = horizontalPreviewCell(row.cells[date] as PreparationRecord, prepared);
                    return <td key={date} className="num" data-tone={cell.tone || undefined} data-match={(wide.searched && row.matches.has(date)) || undefined} title={cell.method ? `${say('Original')}: ${say(String(cell.original))} · ${say('Method')}: ${say(cell.method)}` : undefined}>{prepared ? value(cell.text) : String(cell.text)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : prepared ? (
          <table className="figures">
            <thead><tr>{['Item ID', 'Date'].map((name) => <th key={name} scope="col">{say(name)}</th>)}<th scope="col" className="num">{say('Original')}</th><th scope="col" className="num">{say('Prepared')}</th><th scope="col">{say('Method')}</th></tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={5}>{empty}</td></tr>}
              {(rows as PreparationRecord[]).slice(from, from + size).map((row, index) => {
                const cells = preparationPreviewCells(row);
                const open = row.conflict || row.prepared == null;
                const made = !open && (row.missing || row.set_aside || row.calendar_conflict_resolved || (row.closed && row.original !== row.prepared));
                return (
                  <tr key={`${from + index}-${row.unique_id}-${row.ds}`}>
                    <th scope="row">{row.unique_id}</th><td>{formatForecastDate(row.ds, t.numberLocale)}</td>
                    <td className="num" data-quiet={row.original == null || undefined}>{value(cells[2])}</td>
                    <td className="num" data-tone={open ? 'missing' : made ? 'estimate' : row.unusual && !row.closed ? 'unusual' : undefined}>{value(cells[3])}</td>
                    <td title={row.calendar_conflict_resolved && !row.conflict ? say(row.closed ? 'Closed exception applied. Prepared sales set to zero; original sales retained in Original.' : 'Previously marked closed. Calendar corrected; original sales retained.') : undefined}>{say(cells[4])}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="figures">
            <thead><tr><th scope="col">{say('Item ID')}</th><th scope="col">{say('Date')}</th><th scope="col" className="num">{say('Quantity')}</th>{drivers.map((name) => <th key={name} scope="col" className="num">{name}</th>)}</tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={3 + drivers.length}>{empty}</td></tr>}
              {(rows as SourceRecord[]).slice(from, from + size).map((row, index) => (
                <tr key={`${from + index}-${row.unique_id}-${String(row.ds)}`}>
                  <th scope="row">{row.unique_id}</th><td>{formatForecastHeader(row.ds, t.numberLocale)}</td>
                  <td className="num">{row.drivers && blankForecastCell(row.quantity) ? <em>{say('Plan')}</em> : String(row.quantity ?? '')}</td>
                  {(row.drivers || []).map((cell, at) => <td key={at} className="num">{String(cell ?? '')}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="preview-foot">
        <p>{shown ? n(from + 1) : 0}–{n(Math.min(from + size, shown))} / {n(shown)} {wide ? t('mapping.items') : t('mapping.rows')}</p>
        {prepared && (
          <ul className="keys">
            <li><i className="tone" data-tone="estimate" />{say('Prepared')}</li>
            {!!(review?.unusual_count) && <li><i className="tone" data-tone="unusual" />{say('Unusual')}</li>}
            {!!(review?.unresolved || review?.conflict_count) && <li><i className="tone" data-tone="missing" />{say('Unresolved')}</li>}
          </ul>
        )}
        {shown > size && (
          <span>
            <button type="button" className="square" disabled={!page} aria-label={say('Previous rows')} title={say('Previous rows')} onClick={() => setPage(page - 1)}><ChevronLeft size={20} /></button>
            <button type="button" className="square" disabled={from + size >= shown} aria-label={say('Next rows')} title={say('Next rows')} onClick={() => setPage(page + 1)}><ChevronRight size={20} /></button>
          </span>
        )}
      </div>
    </section>
  );
}
