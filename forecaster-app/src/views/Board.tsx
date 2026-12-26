import { memo, useMemo, useRef, type CSSProperties } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { Strip } from '../components/Strip';
import { Tick } from '../../../app-shared/look/ui';
import { count, periods } from '../components/words';
import { outlookOf, stripOf, type Timeline } from '../data/timeline';
import type { Forecaster } from '../data/useForecaster';
import { FORECAST_TYPE_SETTINGS } from '../domain/forecastTypes';
import { fmtNumber, fmtValue, formatEvaluationValue, formatForecastDate, rowContestMetric } from '../domain/format';
import { COMBINED_MODEL, evaluationMetricValue, formatForecastModelLabel } from '../domain/models';
import { compareOverviewMetric, formatValidationMethod } from '../domain/results';
import { addsEverythingUp, groupKeys, treeRows, unitOf, type TreeRow } from '../domain/structure';
import { cellOf, signedText } from '../domain/statement';
import type { CalculatedLine, ForecastResult, ForecastType, OverviewRow, SourceRatio, StructurePlan } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { sumOf } from './data/GroupColumns';
import { changeText, statementChange, statementFigure, statementRange } from './figures';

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
  /** The change is in percentage points. */
  points?: boolean;
  /** Where the row stands among the groups; missing without groups. */
  tree?: Omit<TreeRow<BoardRow>, 'entry'>;
}
/** The rows as they stand, and all lines among them, those of closed groups included. */
export interface BoardRows { rows: BoardRow[]; lines: string[] }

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
export function useBoardRows(board: OverviewRow[], type: ForecastType, query: string, sort: Sort, groups?: { plan: StructurePlan | null; above: OverviewRow[]; closed: ReadonlySet<string> }): BoardRows {
  const { plan = null, above, closed } = groups || {};
  const entries = useMemo(() => {
    const entry = (row: OverviewRow): BoardRow => {
      const seen = row.status === 'success' ? outlookOf(type, row as ForecastResult) : null;
      return { row, total: seen?.total ?? null, average: !!seen?.average, change: seen?.change ?? null, points: !!seen?.points };
    };
    return { lines: board.map(entry), above: (above || []).map(entry) };
  }, [board, above, type]);
  const wanted = query.trim().toLowerCase();
  return useMemo(() => {
    if (!plan) {
      const rows = sortRows(wanted ? entries.lines.filter((entry) => String(entry.row.sku).toLowerCase().includes(wanted)) : entries.lines, sort);
      return { rows, lines: rows.map((entry) => entry.row.sku) };
    }
    const known = new Map([...entries.lines, ...entries.above].map((entry) => [entry.row.sku, entry]));
    const nothing = (sku: string): BoardRow => ({ row: { sku, status: 'not_run', validation_method: null }, total: null, change: null });
    const order = (siblings: Array<{ sku: string; entry?: BoardRow }>) => {
      const names = new Map(siblings.map(({ sku, entry }) => [entry ?? nothing(sku), sku]));
      return sortRows([...names.keys()], sort).map((entry) => names.get(entry)!);
    };
    const { rows, lines } = treeRows<BoardRow>({ plan, entryOf: (sku) => known.get(sku), order, closed: closed || new Set(), query: wanted });
    return { rows: rows.map(({ entry, ...tree }) => ({ ...(entry ?? nothing(tree.label)), tree })), lines };
  }, [entries, plan, closed, wanted, sort]);
}

/** What a sum or a ratio is made of, in a few words. */
export const madeOf = (item: CalculatedLine, ratios: ReadonlyArray<SourceRatio> | undefined, t: Translator): string => {
  // A result of a P&L of a few rows is written out: Revenue − Cost of materials.
  if (item.parts && item.parts.length <= 3) return signedText(item.parts);
  if (item.role === 'difference') return t('pnl.result_of', { plus: count(item.parts?.filter((part) => part.sign > 0).length ?? 0, t), minus: count(item.parts?.filter((part) => part.sign < 0).length ?? 0, t) });
  if (item.role === 'sum') return sumOf(t, (item.parts ?? item.lines)?.length || 0);
  const ratio = ratios?.find((other) => other.name === item.ratio);
  return ratio ? `${ratio.top} ÷ ${ratio.bottom}` : `${sumOf(t, item.top?.length || 0)} ÷ ${sumOf(t, item.bottom?.length || 0)}`;
};

type GroupTick = { on: boolean; some: boolean; toggle: () => void };
/** The name of a group with what opens and closes it. */
function GroupName({ t, group, onGroup, children }: { t: Translator; group: NonNullable<TreeRow<BoardRow>['group']>; onGroup: (key: string) => void; children?: React.ReactNode }) {
  return <button type="button" className="fold" aria-expanded={group.open} aria-label={t(group.open ? 'groups.close' : 'groups.open', { group: group.name })} onClick={() => onGroup(group.key)}>{group.open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}{children}</button>;
}

const Line = memo(function Line({ t, entry, f, line, judge, open, onOpen, selected, compact, fresh, statusText, tick, onGroup }: {
  t: Translator; entry: BoardRow; f: Pick<Forecaster, 'type' | 'histories' | 'toggleItem' | 'busy'>; line: Timeline; judge: string; open: boolean; onOpen: (sku: string) => void; selected: boolean; compact: boolean; fresh: boolean; statusText: string; tick?: GroupTick; onGroup: (key: string) => void;
}) {
  const { row, tree } = entry;
  const made = tree?.calculated;
  const ready = row.status === 'success';
  const data = useMemo(() => stripOf(line, f.histories.get(row.sku), ready ? row as never : null), [line, f.histories, row, ready]);
  // An item forecast before the measure was changed still stands under the right heading; its own measure is the bold one.
  const own = rowContestMetric(row);
  const model = ready && !made ? formatForecastModelLabel(row.best_ts_model, t) : '';
  const name = tree?.label ?? row.sku;
  const unit = ready ? unitOf(row as ForecastResult) : '';
  const cell = (code: (typeof METRICS)[number]) => <td key={code} className={`num is-metric ${code === judge ? 'is-judge' : ''} ${code === own ? 'is-own' : ''} m-${code}`} data-label={code.toUpperCase()}>{ready ? formatEvaluationValue(evaluationMetricValue(row, code), code, t.numberLocale) : ''}</td>;
  return (
    <tr className={`item ${ready ? 'is-ready' : ''} ${open ? 'is-open' : ''} ${made ? 'is-made' : ''}`} data-status={row.status} data-sku={row.sku} aria-current={open || undefined} style={tree ? { '--depth': tree.depth } as CSSProperties : undefined}>
      <td className="pick">{!made ? <Tick on={selected} disabled={f.busy} onChange={() => f.toggleItem(row.sku)} label={`${t('dashboard.table_select')} ${row.sku}`} /> : tick && <Tick on={tick.on} some={tick.some} disabled={f.busy} onChange={tick.toggle} label={t('groups.select', { group: tree.group?.name ?? row.sku })} />}</td>
      <th scope="row">
        {tree?.group && <GroupName t={t} group={tree.group} onGroup={onGroup} />}
        {ready ? <button type="button" className="open" title={name === row.sku ? undefined : row.sku} onClick={() => onOpen(row.sku)} aria-label={t('page.open_item', { item: row.sku })}><b>{name}</b></button> : <b>{name}</b>}
        <small title={ready && !made ? `${t(row.best_ts_model === COMBINED_MODEL ? 'sidebar.model_used' : 'dashboard.table_best_model')}: ${model}${row.validation_method ? ` · ${formatValidationMethod(row.validation_method, t)}` : ''}` : statusText || undefined}>{ready && !made ? model : statusText}</small>
      </th>
      <td className="lines"><Strip data={data} fresh={fresh} working={row.status === 'running'} /></td>
      {!compact && <td className="num is-total" data-label={t('charts.future_fc')}>{entry.total != null ? `${fmtValue(entry.total, row.value_decimals, t.numberLocale)}${unit}` : ''}{entry.average && FORECAST_TYPE_SETTINGS[f.type]?.sums && <small title={t('page.average_note')}>{t('page.average_mark')}</small>}</td>}
      {!compact && <td className="num is-change" title={t(entry.points ? 'groups.points_note' : 'page.change_note')} data-label={t('page.change')}>{entry.change != null ? changeText(entry.change, entry.points, t) : ''}</td>}
      {METRICS.filter((code) => !compact || code === judge).map(cell)}
    </tr>
  );
});

/** Every item as a line on one time line: what was, where the test missed, and the forecast. */
export function Board({ t, f, rows, lines, line, openSku, onOpen, sort, setSort, compact, query, setQuery, closed, setClosed }: {
  t: Translator; f: Forecaster; rows: BoardRow[]; lines?: string[]; line: Timeline; openSku: string | null; onOpen: (sku: string) => void; sort: Sort; setSort: (sort: Sort) => void; compact: boolean; query: string; setQuery: (query: string) => void;
  closed?: ReadonlySet<string>; setClosed?: (closed: ReadonlySet<string>) => void;
}) {
  const chosen = useMemo(() => new Set(f.selected), [f.selected]);
  // The lines of a closed group belong to the choice of all, only a search leaves lines out.
  const shown = lines ?? rows.map((entry) => entry.row.sku);
  const ticked = shown.filter((sku) => chosen.has(sku)).length;
  const tickOf = (group: string[]): GroupTick => {
    const on = group.filter((sku) => chosen.has(sku)).length;
    return { on: on > 0 && on === group.length, some: on > 0, toggle: () => f.toggleShown(group) };
  };
  const everyGroup = useMemo(() => groupKeys(f.plan?.outline), [f.plan]);
  const onGroup = (key: string) => { const next = new Set(closed); if (!next.delete(key)) next.add(key); setClosed?.(next); };
  const allClosed = everyGroup.length > 0 && everyGroup.every((key) => closed?.has(key));

  // A forecast draws itself once, when it arrives. A line that was there when the board opened just stands there.
  const before = useRef<Map<string, unknown> | null>(null);
  const fresh = useMemo(() => {
    const now = new Map([...f.board, ...(f.boardAbove || [])].filter((row) => row.status === 'success').map((row) => [row.sku, row.forecast_data as unknown]));
    const news = new Set(before.current ? [...now].filter(([sku, data]) => before.current!.get(sku) !== data).map(([sku]) => sku) : []);
    before.current = now;
    return news;
  }, [f.board, f.boardAbove]);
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
  const ratios = f.source?.structure?.ratios;
  /** Under the name of a sum or a ratio: what it is made of, or what it waits for. */
  const aboveText = (item: CalculatedLine, row: OverviewRow) => {
    if (row.status === 'running') return t('page.working');
    if (row.status === 'success' || !hasResults) return madeOf(item, ratios, t);
    if (f.totalsFailed) return t('groups.failed');
    const open = f.openTotals?.get(item.sku);
    return !open ? madeOf(item, ratios, t) : open.reason === 'other_periods' ? t('groups.other_periods') : t('groups.missing', { done: count(open.of - open.lines.length, t), total: count(open.of, t) });
  };
  const statusText = (row: OverviewRow) => (row.status === 'running' ? t('page.working') : row.status === 'not_run' && hasResults ? t('page.not_run') : '');

  return (
    <section className={`board ${compact ? 'is-compact' : ''} ${hasResults || f.busy ? '' : 'is-bare'} ${f.plan ? 'is-tree' : ''}`} style={{ '--now': line.forecastFrom < line.dates.length ? at(line.forecastFrom - 1) : '-1%' } as CSSProperties} aria-label={t(compact ? 'page.items_list' : 'dashboard.table_results')}>
      <div className="board-bar">
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('page.find')} aria-label={t('page.find')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('page.close')}><X size={16} /></button>}</label>
        <label className="sort">
          <span className="sr">{t('dashboard.sort_title')}</span>
          <select value={sort.key} onChange={(event) => setSort({ key: event.target.value as SortKey, down: sort.down })}>{sorts.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</select>
          <button type="button" className="square" aria-label={t('dashboard.sort_direction')} title={t('dashboard.sort_direction')} onClick={() => setSort({ ...sort, down: !sort.down })}>{sort.down ? <ArrowDown size={16} /> : <ArrowUp size={16} />}</button>
        </label>
        {everyGroup.length > 0 && !compact && !query.trim() && <button type="button" className="plain" onClick={() => setClosed?.(new Set(allClosed ? [] : everyGroup))}>{t(allClosed ? 'groups.open_all' : 'groups.close_all')}</button>}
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
            {rows.map((entry) => {
              const { calculated, group } = entry.tree || {};
              if (group && !calculated) {
                const tick = tickOf(group.lines);
                return (
                  <tr key={group.key} className="item is-group" style={{ '--depth': entry.tree!.depth } as CSSProperties}>
                    <td className="pick"><Tick on={tick.on} some={tick.some} disabled={f.busy} onChange={tick.toggle} label={t('groups.select', { group: group.name })} /></td>
                    <th scope="rowgroup"><GroupName t={t} group={group} onGroup={onGroup}><b>{group.name}</b></GroupName></th>
                  </tr>
                );
              }
              return <Line key={entry.row.sku} t={t} entry={entry} f={f} line={line} judge={f.metric} open={openSku === entry.row.sku} onOpen={onOpen} selected={chosen.has(entry.row.sku)} compact={compact} fresh={drawn.current.has(entry.row.sku)} statusText={calculated ? aboveText(calculated, entry.row) : statusText(entry.row)} tick={group && tickOf(group.lines)} onGroup={onGroup} />;
            })}
          </tbody>
        </table>
        {!rows.length && <p className="none">{t('page.no_match')}</p>}
      </div>
    </section>
  );
}

/** The result a P&L runs into over the whole forecast, with its range, its margin and how far off it was in the test. */
function MainResult({ t, f }: { t: Translator; f: Forecaster }) {
  const rows = f.statement?.rows ?? [];
  const main = rows.filter((row) => row.kind === 'result' && row.in == null).at(-1);
  if (!main) return null;
  const { value, before, range } = cellOf(main, 'all', 0);
  const margins = rows.filter((row) => row.kind === 'ratio' && row.percent && f.calculated.some((item) => item.sku === row.line && item.top_line === main.line)).slice(0, 1);
  const change = statementChange(main, value, before, t);
  const tested = f.calculated.find((item) => item.sku === main.line);
  return (
    <>
      <div><dt>{main.line} · {t('page.next_periods', { horizon: periods(f.statement!.views.all?.[0]?.periods ?? 0, f.frequency, t) })}</dt><dd className="is-gold">{statementFigure(main, value, t)}{change && <small title={t('page.change_note')}>{change}</small>}</dd></div>
      {range && <div><dt title={t('pnl.range_note')}>{t('pnl.range')}</dt><dd className="is-span">{statementRange(main, range, t) || '—'}</dd></div>}
      {tested && [...new Set(['wape', f.metric])].map((code) => (
        <div key={code} className={code === f.metric ? 'is-judge' : undefined}><dt title={t('pnl.test_error_note', { result: main.line })}>{t('pnl.test_error', { measure: code.toUpperCase() })}</dt><dd>{formatEvaluationValue(evaluationMetricValue(tested, code), code, t.numberLocale)}</dd></div>
      ))}
      {margins.map((row) => <div key={row.line}><dt>{row.line}</dt><dd>{statementFigure(row, cellOf(row, 'all', 0).value, t)}</dd></div>)}
    </>
  );
}

/** The run as a whole, in large figures. */
export function Totals({ t, f }: { t: Translator; f: Forecaster }) {
  if (!f.results?.length) return null;
  const { totals } = f;
  // With groups the user has said what may be added up.
  const grouped = f.plan ? f.source?.structure : null;
  const addsUp = grouped ? addsEverythingUp(grouped) : FORECAST_TYPE_SETTINGS[f.type].addsUp;
  const oneUnit = FORECAST_TYPE_SETTINGS[f.type].oneUnit && !grouped?.measure;
  const shown = (value: number | null | '-', code: string) => formatEvaluationValue(value, code, t.numberLocale);
  const shares: Array<[string, TextKey, number | null | '-']> = [['wape', 'dashboard.avg_wape', totals.avgWape], ['mape', 'dashboard.avg_mape', totals.avgMape]];
  // The average of an error in tonnes and one in percent would be no figure at all.
  const averages = oneUnit ? [...shares, ['rmse', 'dashboard.avg_rmse', totals.avgRmse] as (typeof shares)[number], ['mae', 'dashboard.avg_mae', totals.avgMae] as (typeof shares)[number]] : shares;
  // In a P&L a tiny account counts as much as revenue in such an average, so its main result stands with its own error instead.
  const measures = f.isStatement ? [] : averages;
  return (
    <dl className="totals">
      <MainResult t={t} f={f} />
      {addsUp && <div><dt>{t('dashboard.total_vol')}</dt><dd className="is-gold">{fmtNumber(totals.totalForecastVolume, 0, 0, t.numberLocale)}</dd></div>}
      <div><dt>{t('page.items_list')}</dt><dd>{f.results.length < Number(totals.totalSeries) ? `${count(f.results.length, t)} / ${count(totals.totalSeries, t)}` : count(totals.totalSeries, t)}</dd></div>
      {measures.map(([code, key, value]) => <div key={code} className={code === f.metric ? 'is-judge' : undefined}><dt>{t(key)}</dt><dd>{shown(value, code)}</dd></div>)}
    </dl>
  );
}
