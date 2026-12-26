import { useMemo, useState, type CSSProperties } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { Plot, type PlotLine } from '../components/Plot';
import { formatChartAxis, fmtValue } from '../domain/format';
import { cellOf, VIEWS } from '../domain/statement';
import type { CalculatedResult, StatementTable, StatementTableRow, StatementView } from '../domain/types';
import { canChange, canFollow, changeOf, isChanged, NO_EDITS, shareOf, whatIfCsv, withChanges, type Entry, type StatementEdits, type WhatIfColumn } from '../domain/whatIf';
import type { TextKey, Translator } from '../i18n';
import { statementChange, statementFigure } from './figures';
import { columnName } from './StatementTable';

/** What the user tried on each P&L; it survives a change of tab, not a new run. */
const kept = new WeakMap<StatementTable, StatementEdits>();

/** A what-if across the rows of a P&L: a change of revenue moves the costs that follow it, and every result. */
export function StatementWhatIf({ t, table, calculated }: { t: Translator; table: StatementTable; calculated: CalculatedResult[] }) {
  const [state, setState] = useState(() => ({ table, edits: kept.get(table) ?? NO_EDITS }));
  const edits = state.table === table ? state.edits : kept.get(table) ?? NO_EDITS;
  const setEdits = (next: StatementEdits) => { kept.set(table, next); setState({ table, edits: next }); };
  const [chosen, setChosen] = useState('all:0');
  const changed = useMemo(() => withChanges(table, calculated, edits), [table, calculated, edits]);

  const nameOf = ({ view, at }: WhatIfColumn) => columnName(t, table, view, table.views[view]![at]);
  const columnsOf = (view: StatementView): WhatIfColumn[] => (table.views[view] ?? []).map((_, at) => ({ view, at }));
  const all = [...columnsOf('all'), ...VIEWS.flatMap(columnsOf)];
  const column = all.find(({ view, at }) => `${view}:${at}` === chosen) ?? all[0];
  const viewName = (view: StatementView) => t((view === 'period' ? (table.months === 1 ? 'pnl.view_month' : table.months === 3 ? 'pnl.view_quarter' : table.months === 12 ? 'pnl.view_year' : 'pnl.view_period') : `pnl.view_${view}`) as TextKey);
  const figure = (from: StatementTable, at: number) => cellOf(from.rows[at], column.view, column.at).value;
  const revenue = table.follows ? table.follows.row ?? t('pnl.whatif_sales') : null;
  const edited = isChanged(table, edits) || Object.keys(edits.shares).length > 0 || Object.keys(edits.changes).length > 0 || edits.from > 0;

  const difference = (row: StatementTableRow, at: number) => {
    const planned = figure(table, at), value = figure(changed, at);
    const by = planned == null || value == null ? 0 : value - planned;
    const size = statementFigure(row, Math.abs(by), t);
    // What rounds to nothing is no difference.
    if (!/[1-9]/.test(size)) return { way: undefined, text: '—', share: '' };
    const share = statementChange(row, value, planned, t);
    // Whether a cost that falls is good news is not for the colour to say.
    return { way: row.kind === 'line' ? undefined : by > 0 ? 'up' : 'down', text: row.percent ? share : `${by > 0 ? '+' : '−'}${size}`, share: row.percent ? '' : share };
  };
  const mainAt = table.rows.reduce((last, row, at) => (row.kind === 'result' && row.in == null ? at : last), -1);
  const main = table.rows[mainAt];
  const mainMoved = main && difference(main, mainAt);

  const input = (row: StatementTableRow, which: 'changes' | 'shares', entry: Entry, label: string) => (
    <td className="num" data-edited={entry.edited || undefined}>
      <input
        type="number" step="any" inputMode={which === 'shares' ? 'decimal' : undefined} min={which === 'shares' ? 0 : -100} aria-label={`${label} · ${row.line}`} aria-invalid={!entry.valid || undefined} placeholder={String(entry.edited ? '' : entry.value)}
        value={edits[which][row.line] ?? (which === 'shares' ? String(entry.value) : '')}
        onChange={(event) => setEdits({ ...edits, [which]: { ...edits[which], [row.line]: event.target.value } })}
      />
    </td>
  );
  const download = () => window.OperartisSecurity?.downloadBlob(
    new Blob(['\uFEFF', whatIfCsv(table, changed, edits, all.map((one) => ({ ...one, name: nameOf(one) })), {
      row: t('pnl.row'), change: t('pnl.whatif_change'), from: t('pnl.whatif_from'), share: t('pnl.whatif_share', { revenue: revenue ?? '' }), forecast: t('drivers.forecast'), whatIf: t('drivers.whatif'),
    })], { type: 'text/csv' }), 'p-and-l-what-if.csv');

  return (
    <section className="statement" aria-label={t('drivers.whatif')}>
      <p className="note">{t('pnl.whatif_note')}</p>
      {main && figure(changed, mainAt) != null && (
        <>
          <p className="whatif-of">{main.line} · {nameOf(column)}</p>
          <div className="whatif-sum" aria-live="polite">
            <p className="big">{statementFigure(main, figure(changed, mainAt), t)}</p>
            <p data-change={mainMoved.way}>{mainMoved.way ? `${mainMoved.text}${mainMoved.share && ` (${mainMoved.share})`}` : t('drivers.forecast')}</p>
          </div>
          <MainPlot t={t} table={table} changed={changed} main={main} result={calculated.find((item) => item.sku === main.line)} />
        </>
      )}
      <div className="whatif-bar">
        <label className="bulk"><span>{t('pnl.whatif_from')}</span>
          <select value={edits.from} onChange={(event) => setEdits({ ...edits, from: Number(event.target.value) })}>{columnsOf('period').map((one) => <option key={one.at} value={one.at}>{nameOf(one)}</option>)}</select>
        </label>
        <label className="bulk"><span>{t('pnl.whatif_show')}</span>
          <select value={`${column.view}:${column.at}`} onChange={(event) => setChosen(event.target.value)}>
            {columnsOf('all').map((one) => <option key="all" value={`all:${one.at}`}>{nameOf(one)}</option>)}
            {VIEWS.filter((view) => table.views[view]?.length).map((view) => <optgroup key={view} label={viewName(view)}>{columnsOf(view).map((one) => <option key={one.at} value={`${view}:${one.at}`}>{nameOf(one)}</option>)}</optgroup>)}
          </select>
        </label>
        <button type="button" className="plain" disabled={!edited} onClick={() => setEdits(NO_EDITS)}>{t('pnl.whatif_reset')}</button>
        <button type="button" className="plain" onClick={download}>{t('drivers.download')}</button>
      </div>
      <Figures label={t('drivers.whatif')} className="pnl-table is-entry">
        <thead><tr>
          <th scope="col">{t('pnl.row')}</th>
          <th scope="col" className="num">{t('pnl.whatif_change')}</th>
          {revenue != null && <th scope="col" className="num is-share">{t('pnl.whatif_share', { revenue })}</th>}
          <th scope="col" className="num">{t('drivers.forecast')}</th><th scope="col" className="num">{t('drivers.whatif')}</th><th scope="col" className="num">{t('pnl.whatif_difference')}</th><th scope="col" className="num">{t('pnl.whatif_difference_share')}</th>
        </tr></thead>
        <tbody>{table.rows.map((row, at) => {
          const moved = difference(row, at);
          return (
            <tr key={row.line} className={`is-${row.kind} ${row.kind === 'result' && row.in == null ? 'is-last' : ''}`} style={{ '--depth': row.level } as CSSProperties}>
              <th scope="row">{row.in != null && row.sign < 0 && <i title={t('pnl.part_minus')}>−</i>}<span>{row.line}</span></th>
              {canChange(table, row) ? input(row, 'changes', changeOf(edits, row.line), t('pnl.whatif_change')) : <td />}
              {revenue != null && (canFollow(table, row) ? input(row, 'shares', shareOf(table, edits, row.line), t('pnl.whatif_share', { revenue })) : <td />)}
              <td className="num">{statementFigure(row, figure(table, at), t)}</td>
              <td className="num is-value">{statementFigure(row, figure(changed, at), t)}</td>
              <td className="num" data-change={moved.way}>{moved.text}</td><td className="num" data-change={moved.way}>{moved.share}</td>
            </tr>
          );
        })}</tbody>
      </Figures>
      <p className="note">{revenue != null && `${t('pnl.whatif_share_note', { revenue })} `}{t('pnl.whatif_range_note')}</p>
    </section>
  );
}

/** The main result period by period: what was booked, the forecast and the what-if. */
function MainPlot({ t, table, changed, main, result }: { t: Translator; table: StatementTable; changed: StatementTable; main: StatementTableRow; result: CalculatedResult | undefined }) {
  const plan = main.values.period ?? [];
  const past = useMemo(() => (result?.forecast_data ?? []).filter((point) => point.future_forecast == null).slice(-Math.max(12, plan.length)), [result, plan.length]);
  const scenario = changed.rows.find((row) => row.line === main.line)?.values.period ?? [];
  const lines = useMemo<PlotLine[]>(() => {
    const blank = past.map(() => null);
    const history = [...past.map((point) => point.actual_history ?? point.prepared_actual ?? null), ...plan.map(() => null)];
    const end = past.length ? history[past.length - 1] : null;
    const drawn = (values: Array<number | null>) => (end == null ? [...blank, ...values] : [...blank.slice(1), end, ...values]);
    return [
      { id: 'history', group: 'history', label: t('charts.history'), values: history, look: 'actual' },
      { id: 'plan', group: 'plan', label: t('drivers.forecast'), values: [...blank, ...plan], drawn: drawn(plan), look: 'plan' },
      { id: 'scenario', group: 'scenario', label: t('drivers.whatif'), values: [...blank, ...scenario], drawn: drawn(scenario), look: 'forecast' },
    ];
  }, [past, plan, scenario, t]);
  const dates = useMemo(() => [
    ...past.map((point) => columnName(t, table, 'period', { from: point.date, to: point.date, periods: 1, of: 1, known: 1 })),
    ...(table.views.period ?? []).map((column) => columnName(t, table, 'period', column)),
  ], [past, table, t]);
  return <Plot t={t} label={`${t('drivers.whatif')} · ${main.line}`} dates={dates} lines={lines} height={300} format={(value) => fmtValue(value, main.decimals, t.numberLocale)} formatAxis={(value) => formatChartAxis(value, t.numberLocale)} zones={[{ from: past.length, to: past.length + plan.length - 1, label: t('page.zone_forecast'), look: 'future' }]} />;
}
