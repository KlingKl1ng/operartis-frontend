import { memo, useMemo, useRef, type CSSProperties } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { Strip } from '../components/Strip';
import { Tick } from '../../../app-shared/look/ui';
import { count, periods } from '../components/words';
import { outlook, stripOf, type Timeline } from '../data/timeline';
import type { Forecaster } from '../data/useForecaster';
import { FORECAST_TYPE_SETTINGS, showsAverage } from '../domain/forecastTypes';
import { fmtNumber, fmtValue, formatEvaluationValue, formatForecastDate, rowContestMetric } from '../domain/format';
import { evaluationMetricValue, formatForecastModelLabel } from '../domain/models';
import { compareOverviewMetric, formatValidationMethod } from '../domain/results';
import type { ForecastType, OverviewRow } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

const METRICS = ['wape', 'mape', 'rmse', 'mae'] as const;
type SortKey = 'file' | 'sku' | 'total' | 'change' | 'model' | (typeof METRICS)[number];
export interface Sort { key: SortKey; down: boolean }
export const FIRST_SORT: Sort = { key: 'file', down: false };

export interface BoardRow {
  row: OverviewRow;
  /** The coming periods together, or their average. */
  total: number | null;
  average?: boolean;
  change: number | null;
}

/** The rows of the board in the chosen order. Rows without a figure stay at the end either way. */
export function sortRows(rows: BoardRow[], sort: Sort): BoardRow[] {
  if (sort.key === 'file') return sort.down ? [...rows].reverse() : rows;
  const dir = sort.down ? -1 : 1;
  const names = (a: BoardRow, b: BoardRow) => a.row.sku.localeCompare(b.row.sku, undefined, { numeric: true, sensitivity: 'base' });
  return [...rows].sort((a, b) => {
    if (sort.key === 'sku') return names(a, b) * dir;
    if (sort.key === 'model') {
      const [first, second] = [a.row.best_ts_model || '', b.row.best_ts_model || ''];
      if (!first !== !second) return first ? -1 : 1;
      return first.localeCompare(second) * dir || names(a, b);
    }
    const value = (entry: BoardRow) => (sort.key === 'total' ? entry.total : sort.key === 'change' ? entry.change : evaluationMetricValue(entry.row, sort.key));
    return compareOverviewMetric(value(a), value(b), dir) || names(a, b);
  });
}

/** The rows as they stand on the board: searched and in order. Previous and next in an item follow them. */
export function useBoardRows(board: OverviewRow[], type: ForecastType, query: string, sort: Sort): BoardRow[] {
  const entries = useMemo<BoardRow[]>(() => board.map((row) => {
    const average = row.status === 'success' && showsAverage(type, row);
    const seen = row.status === 'success' ? outlook(row as never, average) : null;
    return { row, total: seen?.total ?? null, average, change: seen?.change ?? null };
  }), [board, type]);
  const wanted = query.trim().toLowerCase();
  return useMemo(() => sortRows(wanted ? entries.filter((entry) => String(entry.row.sku).toLowerCase().includes(wanted)) : entries, sort), [entries, wanted, sort]);
}

/** A share with its sign: +4.1 %. */
export const signedShare = (value: number, locale: string) => `${value > 0.0005 ? '+' : value < -0.0005 ? '−' : ''}${fmtNumber(Math.abs(value) * 100, 1, 1, locale)}%`;

const Line = memo(function Line({ t, entry, f, line, judge, open, onOpen, selected, compact, fresh, statusText }: {
  t: Translator; entry: BoardRow; f: Pick<Forecaster, 'type' | 'histories' | 'toggleItem' | 'busy'>; line: Timeline; judge: string; open: boolean; onOpen: (sku: string) => void; selected: boolean; compact: boolean; fresh: boolean; statusText: string;
}) {
  const { row } = entry;
  const ready = row.status === 'success';
  const data = useMemo(() => stripOf(line, f.histories.get(row.sku), ready ? row as never : null), [line, f.histories, row, ready]);
  // An item forecast before the measure was changed still stands under the right heading; its own measure is the bold one.
  const own = rowContestMetric(row);
  const model = ready ? formatForecastModelLabel(row.best_ts_model, t) : '';
  const cell = (code: (typeof METRICS)[number]) => <td key={code} className={`num is-metric ${code === judge ? 'is-judge' : ''} ${code === own ? 'is-own' : ''} m-${code}`} data-label={code.toUpperCase()}>{ready ? formatEvaluationValue(evaluationMetricValue(row, code), code, t.numberLocale) : ''}</td>;
  return (
    <tr className={`item ${ready ? 'is-ready' : ''} ${open ? 'is-open' : ''}`} data-status={row.status} data-sku={row.sku} aria-current={open || undefined}>
      <td className="pick"><Tick on={selected} disabled={f.busy} onChange={() => f.toggleItem(row.sku)} label={`${t('dashboard.table_select')} ${row.sku}`} /></td>
      <th scope="row">
        {ready ? <button type="button" className="open" onClick={() => onOpen(row.sku)} aria-label={t('page.open_item', { item: row.sku })}><b>{row.sku}</b></button> : <b>{row.sku}</b>}
        <small title={ready ? `${t('dashboard.table_best_model')}: ${model}${row.validation_method ? ` · ${formatValidationMethod(row.validation_method, t)}` : ''}` : undefined}>{ready ? model : statusText}</small>
      </th>
      <td className="lines"><Strip data={data} fresh={fresh} working={row.status === 'running'} /></td>
      {!compact && <td className="num is-total" data-label={t('charts.future_fc')}>{entry.total != null ? fmtValue(entry.total, row.value_decimals, t.numberLocale) : ''}{entry.average && FORECAST_TYPE_SETTINGS[f.type]?.sums && <small title={t('page.average_note')}>{t('page.average_mark')}</small>}</td>}
      {!compact && <td className="num is-change" title={t('page.change_note')} data-label={t('page.change')}>{entry.change != null ? signedShare(entry.change, t.numberLocale) : ''}</td>}
      {METRICS.filter((code) => !compact || code === judge).map(cell)}
    </tr>
  );
});

/** Every item as a line on one time line: what was, where the test missed, and the forecast. */
export function Board({ t, f, rows, line, openSku, onOpen, sort, setSort, compact, query, setQuery }: {
  t: Translator; f: Forecaster; rows: BoardRow[]; line: Timeline; openSku: string | null; onOpen: (sku: string) => void; sort: Sort; setSort: (sort: Sort) => void; compact: boolean; query: string; setQuery: (query: string) => void;
}) {
  const chosen = useMemo(() => new Set(f.selected), [f.selected]);
  const shown = rows.map((entry) => entry.row.sku);
  const ticked = shown.filter((sku) => chosen.has(sku)).length;

  // A forecast draws itself once, when it arrives. A line that was there when the board opened just stands there.
  const before = useRef<Map<string, unknown> | null>(null);
  const fresh = useMemo(() => {
    const now = new Map(f.board.filter((row) => row.status === 'success').map((row) => [row.sku, row.forecast_data as unknown]));
    const news = new Set(before.current ? [...now].filter(([sku, data]) => before.current!.get(sku) !== data).map(([sku]) => sku) : []);
    before.current = now;
    return news;
  }, [f.board]);
  const drawn = useRef(new Set<string>());
  fresh.forEach((sku) => drawn.current.add(sku));

  const hasResults = !!f.results?.length;
  const last = Math.max(1, line.dates.length - 1);
  const at = (index: number) => `${(index / last) * 100}%`;
  const date = (index: number) => formatForecastDate(line.dates[index] ?? '', t.numberLocale);
  const head = (key: SortKey, label: string, className = '', title?: string) => (
    <th scope="col" className={className} aria-sort={sort.key === key ? (sort.down ? 'descending' : 'ascending') : 'none'} title={title}>
      <button type="button" onClick={() => setSort(sort.key === key ? { key, down: !sort.down } : { key, down: false })}>{label}{sort.key === key && (sort.down ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}</button>
    </th>
  );
  const sorts: Array<{ key: SortKey; label: string }> = [
    { key: 'file', label: t('page.sort_file') }, { key: 'sku', label: t('dashboard.table_sku') }, { key: 'total', label: t('charts.future_fc') }, { key: 'change', label: t('page.change') },
    { key: 'model', label: t('dashboard.table_best_model') }, ...METRICS.map((code) => ({ key: code as SortKey, label: code.toUpperCase() })),
  ];
  const statusText = (row: OverviewRow) => (row.status === 'running' ? t('page.working') : row.status === 'not_run' && hasResults ? t('page.not_run') : '');

  return (
    <section className={`board ${compact ? 'is-compact' : ''} ${hasResults || f.busy ? '' : 'is-bare'}`} style={{ '--now': line.forecastFrom < line.dates.length ? at(line.forecastFrom - 1) : '-1%' } as CSSProperties} aria-label={t(compact ? 'page.items_list' : 'dashboard.table_results')}>
      <div className="board-bar">
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('page.find')} aria-label={t('page.find')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('page.close')}><X size={16} /></button>}</label>
        <label className="sort">
          <span className="sr">{t('dashboard.sort_title')}</span>
          <select value={sort.key} onChange={(event) => setSort({ key: event.target.value as SortKey, down: sort.down })}>{sorts.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</select>
          <button type="button" className="square" aria-label={t('dashboard.sort_direction')} title={t('dashboard.sort_direction')} onClick={() => setSort({ ...sort, down: !sort.down })}>{sort.down ? <ArrowDown size={16} /> : <ArrowUp size={16} />}</button>
        </label>
        {!compact && (
          <ul className="keys" aria-hidden="true">
            <li><i className="key is-actual" />{t('page.legend_actual')}</li>
            {hasResults && <li><i className="key is-forecast" />{t('page.legend_forecast')}</li>}
            {hasResults && <li><i className="key is-miss" />{t('page.legend_miss')}</li>}
          </ul>
        )}
      </div>
      <div className="board-table">
        <table>
          <caption className="sr">{t('dashboard.table_controls')}</caption>
          <thead>
            <tr>
              <th className="pick" scope="col"><Tick on={ticked > 0 && ticked === shown.length} some={ticked > 0} disabled={f.busy || !shown.length} onChange={() => f.toggleShown(shown)} label={t(ticked === shown.length && ticked ? 'dashboard.unselect_all' : 'dashboard.select_all')} /></th>
              {head('sku', t('dashboard.table_sku'))}
              <td className="lines">
                <div className="axis" aria-hidden="true">
                  {line.dates.length > 1 && <span className="is-first">{date(0)}</span>}
                  {line.forecastFrom < line.dates.length && line.forecastFrom > 0 && <span className="is-now" style={{ left: at(line.forecastFrom - 1) }}>{date(line.forecastFrom - 1)}</span>}
                  {line.dates.length > 1 && <span className="is-last">{date(line.dates.length - 1)}</span>}
                </div>
              </td>
              {!compact && head('total', t(FORECAST_TYPE_SETTINGS[f.type]?.sums === false ? 'page.next_average' : 'page.next_periods', { horizon: periods(line.dates.length - line.forecastFrom || f.horizon, f.frequency, t) }), 'num is-total')}
              {!compact && head('change', t('page.change'), 'num is-change', t('page.change_note'))}
              {compact ? <th scope="col" className="num">{f.metric.toUpperCase()}</th> : METRICS.map((code) => head(code, code.toUpperCase(), `num is-metric m-${code} ${code === f.metric ? 'is-judge' : ''}`))}
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <Line key={entry.row.sku} t={t} entry={entry} f={f} line={line} judge={f.metric} open={openSku === entry.row.sku} onOpen={onOpen} selected={chosen.has(entry.row.sku)} compact={compact} fresh={drawn.current.has(entry.row.sku)} statusText={statusText(entry.row)} />
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="none">{t('page.no_match')}</p>}
      </div>
    </section>
  );
}

/** The run as a whole, in large figures. */
export function Totals({ t, f }: { t: Translator; f: Forecaster }) {
  if (!f.results?.length) return null;
  const { totals } = f;
  const { addsUp, oneUnit } = FORECAST_TYPE_SETTINGS[f.type];
  const shown = (value: number | null | '-', code: string) => formatEvaluationValue(value, code, t.numberLocale);
  const shares: Array<[string, TextKey, number | null | '-']> = [['wape', 'dashboard.avg_wape', totals.avgWape], ['mape', 'dashboard.avg_mape', totals.avgMape]];
  // The average of an error in tonnes and one in percent would be no figure at all.
  const measures = oneUnit ? [...shares, ['rmse', 'dashboard.avg_rmse', totals.avgRmse] as (typeof shares)[number], ['mae', 'dashboard.avg_mae', totals.avgMae] as (typeof shares)[number]] : shares;
  return (
    <dl className="totals">
      {addsUp && <div><dt>{t('dashboard.total_vol')}</dt><dd className="is-gold">{fmtNumber(totals.totalForecastVolume, 0, 0, t.numberLocale)}</dd></div>}
      <div><dt>{t('page.items_list')}</dt><dd>{f.results.length < Number(totals.totalSeries) ? `${count(f.results.length, t)} / ${count(totals.totalSeries, t)}` : count(totals.totalSeries, t)}</dd></div>
      {measures.map(([code, key, value]) => <div key={code} className={code === f.metric ? 'is-judge' : undefined}><dt>{t(key)}</dt><dd>{shown(value, code)}</dd></div>)}
    </dl>
  );
}
