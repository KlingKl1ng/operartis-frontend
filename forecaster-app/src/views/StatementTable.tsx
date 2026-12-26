import { useState, type CSSProperties } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { Choice } from '../../../app-shared/look/ui';
import { count } from '../components/words';
import { formatForecastDate, formatForecastHeader } from '../domain/format';
import { cellOf, financialYear, isWhole, viewsOf } from '../domain/statement';
import type { StatementColumn, StatementTable as Table, StatementTableRow, StatementView } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { statementChange, statementFigure, statementRange } from './figures';

/** What a column covers. */
export function columnName(t: Translator, table: Table, view: StatementView, column: StatementColumn): string {
  const date = (value: string) => (table.months ? formatForecastHeader(value.slice(0, 7), t.numberLocale) : formatForecastDate(value.slice(0, 10), t.numberLocale));
  if (view === 'all') return t('pnl.all_name', { from: date(column.from), to: date(column.to) });
  const { year, quarter } = financialYear(column.from, table.year_start);
  if (view === 'year' || (view === 'period' && table.months === 12)) return t('pnl.year_name', { year });
  if (view === 'quarter' || (view === 'period' && table.months === 3)) return t('pnl.quarter_name', { quarter, year });
  return date(column.from);
}

/** The P&L of a run: every row over months, quarters and years, beside the year before. */
export function StatementTable({ t, table, ready, onOpen }: { t: Translator; table: Table; ready: ReadonlySet<string>; onOpen: (sku: string) => void }) {
  const views = viewsOf(table);
  const [chosen, setView] = useState<StatementView>(views[0]);
  const [allRanges, setAllRanges] = useState(false);
  const view = views.includes(chosen) ? chosen : views[0];
  const columns = table.views[view] || [];
  // A single column leaves room to write everything side by side.
  const wide = columns.length === 1;
  const viewName = (value: StatementView) => t((value === 'period' ? (table.months === 1 ? 'pnl.view_month' : table.months === 3 ? 'pnl.view_quarter' : table.months === 12 ? 'pnl.view_year' : 'pnl.view_period') : `pnl.view_${value}`) as TextKey);
  const inTable = new Set(table.rows.filter((row) => row.in != null).map((row) => row.in));
  const isBeside = (row: StatementTableRow, at: number) => row.kind === 'line' && row.in == null && !table.rows.slice(at).some((other) => other.kind === 'result');
  const firstBeside = table.rows.findIndex(isBeside);
  const hasBefore = table.rows.some((row) => row.before[view]?.some((value) => value != null));

  const head = (column: StatementColumn, at: number) => [
    <th key={at} scope="col" className="num">
      {columnName(t, table, view, column)}
      {!isWhole(column) && <small title={t('pnl.part_note', { done: count(column.periods, t), total: count(column.of, t) })}>{t('pnl.part', { done: count(column.periods, t), total: count(column.of, t) })}</small>}
      {column.known > 0 && <small title={t('pnl.known_note', { count: count(column.known, t), total: count(column.periods, t) })}>{t('pnl.known', { count: count(column.known, t) })}</small>}
    </th>,
    ...(wide && hasBefore ? [<th key={`${at}b`} scope="col" className="num is-quiet">{t('pnl.before')}</th>, <th key={`${at}c`} scope="col" className="num is-quiet">{t('page.change')}</th>] : []),
    ...(wide ? [<th key={`${at}r`} scope="col" className="num is-quiet" title={t('pnl.range_note')}>{t('pnl.range')}</th>] : []),
  ];
  const cells = (row: StatementTableRow, at: number) => {
    const { value, before, range } = cellOf(row, view, at);
    const change = statementChange(row, value, before, t);
    if (wide) return [
      <td key={`${at}v`} className="num is-value">{statementFigure(row, value, t)}</td>,
      ...(hasBefore ? [<td key={`${at}b`} className="num is-quiet">{statementFigure(row, before, t)}</td>, <td key={`${at}c`} className="num is-quiet">{change}</td>] : []),
      <td key={`${at}r`} className="num is-quiet is-range">{statementRange(row, range, t) || (value == null ? '' : '—')}</td>,
    ];
    const ranged = allRanges || (row.kind === 'result' && row.in == null) ? statementRange(row, range, t) : '';
    return (
      <td key={at} className="num is-value">
        {statementFigure(row, value, t)}
        {hasBefore && <small>{before == null ? '—' : `${statementFigure(row, before, t)}${change ? ` · ${change}` : ''}`}</small>}
        {ranged && <small className="is-range" title={t('pnl.range_note')}>{ranged}</small>}
      </td>
    );
  };
  return (
    <section className="statement" aria-label={t('pnl.tab')}>
      <div className="statement-bar">
        {views.length > 1 && <Choice<StatementView> label={t('pnl.view')} value={view} onChange={setView} options={views.map((value) => ({ value, label: viewName(value) }))} />}
        {!wide && <label className="confirm"><input type="checkbox" className="tickbox" checked={allRanges} onChange={() => setAllRanges(!allRanges)} /><span>{t('pnl.show_ranges')}</span></label>}
      </div>
      <Figures label={t('pnl.tab')} className={`pnl-table ${wide ? 'is-spread' : ''}`}>
        <thead>
          <tr><th scope="col">{t('pnl.row')}</th>{columns.flatMap(head)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row, at) => (
            <tr key={row.line} className={`is-${row.kind} ${inTable.has(row.line) || row.in != null ? '' : 'is-last'} ${at === firstBeside && at > 0 ? 'is-beside' : ''}`} style={{ '--depth': row.level } as CSSProperties}>
              <th scope="row">
                {row.in != null && row.sign < 0 && <i title={t('pnl.part_minus')}>−</i>}
                {ready.has(row.line) ? <button type="button" onClick={() => onOpen(row.line)} aria-label={t('page.open_item', { item: row.line })}>{row.line}</button> : <span>{row.line}</span>}
              </th>
              {columns.flatMap((_, column) => cells(row, column))}
            </tr>
          ))}
        </tbody>
      </Figures>
      <p className="note">{t(wide || !hasBefore ? 'pnl.table_note_short' : 'pnl.table_note')} {t('pnl.range_note')}</p>
    </section>
  );
}

/** While the P&L is not there: what it waits for. */
export function StatementWaits({ t, busy, missing, failed }: { t: Translator; busy: boolean; missing: string[]; failed: boolean }) {
  return (
    <section className="statement" aria-label={t('pnl.tab')}>
      <p className={`none ${failed && !busy ? 'is-wrong' : ''}`} role="status">{failed && !busy ? t('groups.failed') : t(busy ? 'pnl.waits_run' : 'pnl.waits')}{!busy && !failed && missing.length > 0 && ` ${t('pnl.waits_rows', { names: missing.join(', ') })}`}</p>
    </section>
  );
}
