import { useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { count } from '../../components/words';
import { Choice } from '../../../../app-shared/look/ui';
import type { Sources } from '../../data/useSources';
import { fmtNumber, fmtValue, formatForecastDate, formatForecastHeader } from '../../domain/format';
import { canBelong, changedRow, decimalsOf, levelOf, mainResult, partsOf, renamed, resultsOf, rowOver, rowsWithNewResult, withoutResult } from '../../domain/statement';
import { MAX_GROUPED_LINES } from '../../domain/structure';
import type { OverTime, StatementRow } from '../../domain/types';
import type { Translator } from '../../i18n';
import { counted, GroupColumns, groupsState } from './GroupColumns';
import { Ratios } from './Ratios';

const OVER_TIME: readonly OverTime[] = ['sum', 'last', 'average'];

/** Results whose row in the file is not what their rows give. */
export const wrongResults = (s: Sources) => Object.entries((s.reviewCurrent && s.statement && s.review?.structure?.checks) || {}).filter(([, check]) => check.different);

/** What the step says while it is closed. */
export function statementState(t: Translator, s: Sources): string {
  if (s.statementOpen) return t('pnl.state_found');
  if (!s.statement) return s.structureUsed || s.openSubtotals ? groupsState(t, s.structureUsed, s.openSubtotals, s.review?.structure) : t('pnl.optional');
  const results = resultsOf(s.structureUsed?.statement?.rows ?? []).length;
  if (!results) return t('pnl.state_empty');
  const ratios = s.structureUsed?.ratios.length ?? 0;
  return [t(results === 1 ? 'pnl.state_results_one' : 'pnl.state_results', { count: count(results, t) }), ...(ratios ? [counted(t, 'state_ratios', ratios)] : [])].join(', ');
}

/** The first and the last of the periods the results are shown for. */
function lastSpan(t: Translator, s: Sources): { from: string; to: string } | null {
  const dates = ([...s.histories.values()][0] || []).slice(-s.lastPeriods).map((point) => point.date);
  if (!dates.length) return null;
  const long = ['monthly', 'quarterly', 'yearly'].includes(s.review?.frequency ?? '');
  const shown = (date: string) => (long ? formatForecastHeader(date.slice(0, 7), t.numberLocale) : formatForecastDate(date, t.numberLocale));
  return { from: shown(dates[0]), to: shown(dates[dates.length - 1]) };
}

function figure(t: Translator, s: Sources, rows: StatementRow[], row: StatementRow): string {
  const value = rowOver(rows, row, s.histories, s.lastPeriods);
  return value == null ? '—' : fmtValue(value, decimalsOf(rows, row.line, s.histories), t.numberLocale);
}

/** The result everything runs into, over the last year: the figure that shows a wrong sign. */
function MainResult({ t, s, rows }: { t: Translator; s: Sources; rows: StatementRow[] }) {
  const name = mainResult(rows);
  const span = lastSpan(t, s);
  if (!name || !span) return null;
  return (
    <div className="pnl-main">
      <p><span>{t('pnl.over', { result: name, ...span })}</span> <strong>{figure(t, s, rows, rows.find((row) => row.line === name)!)}</strong></p>
      <p className="note">{t('pnl.over_note')}</p>
    </div>
  );
}

/** What a row is and where it belongs. */
function RowSettings({ t, s, rows, row, onName }: { t: Translator; s: Sources; rows: StatementRow[]; row: StatementRow; onName: (name: string) => void }) {
  const own = s.inFile.has(row.line);
  const [name, setName] = useState(row.line);
  const [taken, setTaken] = useState(false);
  const rename = () => {
    const to = name.trim();
    if (!to || to === row.line) { setName(row.line); setTaken(false); return; }
    if (rows.some((other) => other.line === to)) { setTaken(true); return; }
    const next = renamed(rows, s.structure.ratios, row.line, to);
    s.setRows(next.rows, next.ratios);
    onName(to);
  };
  const free = rows.filter((other) => (other.in == null || other.in === row.line) && canBelong(rows, other.line, row.line));
  return (
    <div className="pnl-set">
      {!own && <label className="field"><span>{t('pnl.name')}</span><input value={name} maxLength={120} onChange={(event) => { setName(event.target.value); setTaken(false); }} onBlur={rename} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); rename(); } }} />{taken && <span className="note is-wrong" role="alert">{t('pnl.name_taken')}</span>}</label>}
      <div className="fields">
        <label className="field"><span>{t('pnl.belongs')}</span>
          <select value={row.in ?? ''} onChange={(event) => s.setRows(changedRow(rows, row.line, { in: event.target.value || null }))}>
            <option value="">{t(row.total ? 'pnl.belongs_none' : 'pnl.belongs_beside')}</option>
            {resultsOf(rows).filter((result) => canBelong(rows, row.line, result)).map((result) => <option key={result} value={result}>{result}</option>)}
          </select>
        </label>
        {!row.total && (
          <label className="field"><span>{t('pnl.over_time')}</span>
            <select value={row.over_time} onChange={(event) => s.setRows(changedRow(rows, row.line, { over_time: event.target.value as OverTime }))}>
              {OVER_TIME.map((rule) => <option key={rule} value={rule}>{t(`pnl.over_time_${rule}`)}</option>)}
            </select>
          </label>
        )}
      </div>
      {row.total && (
        <fieldset className="kinds">
          <legend>{t('pnl.rows_in')}</legend>
          {free.map((other) => (
            <label key={other.line} className="confirm"><input type="checkbox" className="tickbox" checked={other.in === row.line} onChange={() => s.setRows(changedRow(rows, other.line, { in: other.in === row.line ? null : row.line }))} /><span>{other.line}</span></label>
          ))}
          {!partsOf(rows, row.line).length && <p className="note is-gold">{t(own ? 'pnl.empty_own' : 'pnl.empty')}</p>}
        </fieldset>
      )}
      {own ? <label className="confirm"><input type="checkbox" className="tickbox" checked={row.total} onChange={() => s.setRows(row.total ? withoutResult(rows, row.line, s.inFile) : changedRow(rows, row.line, { total: true, over_time: 'sum' }))} /><span>{t('pnl.is_result')}</span></label>
        : <button type="button" className="plain" onClick={() => s.setRows(withoutResult(rows, row.line, s.inFile))}>{t('groups.ratio_remove', { name: row.line })}</button>}
    </div>
  );
}

/** The rows of a P&L from top to bottom with their signs, and what each comes to over the last year. */
function Rows({ t, s, rows, fixed }: { t: Translator; s: Sources; rows: StatementRow[]; fixed?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const beside = rows.filter((row) => row.in == null && !row.total);
  const item = (row: StatementRow) => {
    const sign = row.in == null ? '' : row.sign < 0 ? '−' : '+';
    const isOpen = !fixed && open === row.line;
    const names = <><b>{row.line}</b><span className="num">{figure(t, s, rows, row)}</span></>;
    return (
      <li key={row.line} className={row.total ? 'is-result' : undefined} style={{ '--depth': levelOf(rows, row.line, s.histories, s.lastPeriods) } as CSSProperties}>
        <div className="pnl-row">
          {fixed || !sign ? <i aria-hidden={!sign}>{sign}</i>
            : <button type="button" className="pnl-sign" aria-label={t(row.sign < 0 ? 'pnl.turn_plus' : 'pnl.turn_minus', { row: row.line, result: row.in! })} title={t(row.sign < 0 ? 'pnl.turn_plus' : 'pnl.turn_minus', { row: row.line, result: row.in! })} onClick={() => s.setRows(changedRow(rows, row.line, { sign: row.sign < 0 ? 1 : -1 }))}>{sign}</button>}
          {fixed ? <span className="pnl-name">{names}</span> : <button type="button" className="pnl-name" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : row.line)}>{isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}{names}</button>}
        </div>
        {isOpen && <RowSettings key={row.line} t={t} s={s} rows={rows} row={row} onName={setOpen} />}
      </li>
    );
  };
  return (
    <div className="pnl-rows">
      <ul aria-label={t('pnl.rows')}>{rows.filter((row) => !beside.includes(row)).map(item)}</ul>
      {beside.length > 0 && <><h4>{t('pnl.beside')}</h4><ul aria-label={t('pnl.beside')}>{beside.map(item)}</ul></>}
    </div>
  );
}

/** Whether a file is a P&L, and what its results are made of. Without one the step offers groups like every other type. */
export function Statement({ t, s }: { t: Translator; s: Sources }) {
  const { statement, inFile } = s;
  const lines = inFile.size;
  const n = (value: number) => fmtNumber(value, 0, 6, t.numberLocale);
  if (lines > MAX_GROUPED_LINES && !statement) return <GroupColumns t={t} s={s} />;

  if (s.statementOpen) return (
    <section aria-label={t('pnl.step')} className="grouping">
      <div className="advice is-asking">
        <h4>{t('pnl.found')}</h4>
        <p>{t('pnl.found_note')}</p>
        <Rows t={t} s={s} rows={s.foundRows} fixed />
        <MainResult t={t} s={s} rows={s.foundRows} />
        <div className="acts"><button type="button" className="btn dark small" onClick={s.takeStatement}>{t('pnl.take')}</button><button type="button" className="btn line small" onClick={s.noStatement}>{t('pnl.leave')}</button></div>
      </div>
    </section>
  );

  if (!statement) return (
    <>
      <div className="pnl-start"><p>{t('pnl.lead')}</p><button type="button" className="btn line small" onClick={s.startStatement}>{t('pnl.start')}</button></div>
      <GroupColumns t={t} s={s} />
    </>
  );

  const { rows } = statement;
  const unknown = s.source?.structureSheet?.unknown ?? [];
  const checks = Object.entries((s.reviewCurrent && s.review?.structure?.checks) || {});
  const wrong = wrongResults(s);
  const month = (at: number) => new Intl.DateTimeFormat(t.numberLocale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, at, 1)));
  return (
    <section aria-label={t('pnl.step')} className="grouping">
      <p>{t('pnl.lead')}</p>
      {unknown.length > 0 && <p className="note is-gold" role="status">{t('pnl.unknown', { names: unknown.join(', ') })}</p>}
      <MainResult t={t} s={s} rows={rows} />
      {s.statementCosts.are !== undefined && (
        <div className="pnl-costs"><span id="pnl-costs">{t('pnl.costs')}</span>
          <Choice<string> label={t('pnl.costs')} value={s.statementCosts.are ?? ''} onChange={(are) => s.statementCosts.set(are as 'positive' | 'negative')} options={[{ value: 'positive', label: t('pnl.costs_positive') }, { value: 'negative', label: t('pnl.costs_negative') }]} />
        </div>
      )}
      <div>
        <Rows t={t} s={s} rows={rows} />
        <button type="button" className="btn line small pnl-add" onClick={() => s.setRows(rowsWithNewResult(rows, t('pnl.new_result')))}>{t('pnl.add')}</button>
      </div>
      {wrong.map(([name, check]) => <p key={name} className="note is-gold" role="status">{t('groups.check_off', { name, different: n(check.different), periods: n(check.periods), largest: fmtValue(check.largest, decimalsOf(rows, name, s.histories), t.numberLocale) })}</p>)}
      {checks.length > 0 && !wrong.length && <p className="note">{t('pnl.checks_equal')}</p>}
      <label className="field pnl-year"><span>{t('pnl.year')}</span>
        <select value={statement.year_start} onChange={(event) => s.setRows(rows, s.structure.ratios, Number(event.target.value))}>
          {Array.from({ length: 12 }, (_, at) => <option key={at} value={at + 1}>{month(at)}</option>)}
        </select>
      </label>
      <Ratios t={t} parts={rows.map((row) => row.line)} ratios={s.structure.ratios} change={(ratios) => s.setRows(rows, ratios)} lead={t('pnl.ratio_lead')} example={t('pnl.ratio_example')} />
      <p><button type="button" className="plain" onClick={s.noStatement}>{t('pnl.none')}</button></p>
    </section>
  );
}
