// A what-if across the rows of a P&L, worked out from the saved result alone: a change of revenue moves the costs
// that follow it, and every result, quarter, year and margin above them.
//
// The figures are those the server would calculate from the changed forecasts: whatIf.cases.json holds P&Ls the
// server calculated (backend/tests/what_if_cases.py), and the tests hold this file against them.
import { linesWithSigns } from './statement';
import type { CalculatedLine, StatementRow, StatementTable, StatementTableRow, StatementView } from './types';

/** What the user typed, in percent: the change of a row, and the share of a cost that moves with revenue. */
export interface StatementEdits {
  changes: Record<string, string>;
  shares: Record<string, string>;
  /** The first period that is changed. */
  from: number;
}
export const NO_EDITS: StatementEdits = { changes: {}, shares: {}, from: 0 };

export interface Entry {
  /** In percent; what is planned while the text is no value. */
  value: number;
  edited: boolean;
  valid: boolean;
}
const entry = (text: string | undefined, planned: number, least: number): Entry => {
  if (text == null || text.trim() === '') return { value: planned, edited: false, valid: true };
  const value = Number(text);
  const valid = Number.isFinite(value) && value >= least;
  return { value: valid ? value : planned, edited: valid && value !== planned, valid };
};
/** Nothing falls by more than all of it. */
export const changeOf = (edits: StatementEdits, line: string): Entry => entry(edits.changes[line], 0, -100);
export const shareOf = (table: StatementTable, edits: StatementEdits, line: string): Entry => entry(edits.shares[line], Math.round((table.follows?.shares[line] ?? 0) * 100), 0);

/** A row that can be changed: a line with a forecast, and the total of revenue. */
export const canChange = (table: StatementTable, row: StatementTableRow): boolean => (
  (row.kind === 'line' || row.line === table.follows?.row) && !!row.values.period?.some((value) => value != null)
);
export const canFollow = (table: StatementTable, row: StatementTableRow): boolean => row.line in (table.follows?.shares ?? {}) && canChange(table, row);
export const isChanged = (table: StatementTable, edits: StatementEdits): boolean => table.rows.some((row) => canChange(table, row) && changeOf(edits, row.line).edited);

/** Half away from zero, as a change by hand is rounded. */
const rounded = (value: number, decimals: number): number => (Math.sign(value) * Math.floor(Math.abs(value) * 10 ** decimals + 0.5 + 1e-9)) / 10 ** decimals + 0;
/** The decimals a forecast really has: those of its history, or every digit. */
const keptDecimals = (row: StatementTableRow): number => (
  (row.values.period ?? []).every((value) => value == null || rounded(value, row.decimals) === value) ? row.decimals : 6
);

/** The table with the changes in it. The year before stays; a range is only known for the forecast itself. */
export const withChanges = (table: StatementTable, calculated: ReadonlyArray<Pick<CalculatedLine, 'top' | 'bottom' | 'top_minus' | 'bottom_minus'> & { sku: string }>, edits: StatementEdits): StatementTable => {
  const periods = table.views.period ?? [];
  const byLine = new Map(table.rows.map((row) => [row.line, row]));
  const plan = (line: string) => byLine.get(line)?.values.period ?? [];
  const { row: revenue, of } = table.follows ?? { row: null, of: [] };
  const sold = new Set(of);
  const times = (line: string) => 1 + changeOf(edits, line).value / 100;
  // A change of all revenue is one of every line in it.
  const factor = (line: string) => times(line) * (sold.has(line) && revenue != null && revenue !== line ? times(revenue) : 1);
  const revenueMoves = periods.map((_, at) => {
    const values = of.map((line) => plan(line)[at] ?? 0);
    const before = values.reduce((sum, value) => sum + value, 0);
    return before ? of.reduce((sum, line, index) => sum + values[index] * factor(line), 0) / before - 1 : 0;
  });

  const lines = new Map<string, StatementTableRow['values']>();
  for (const row of table.rows) {
    if (row.kind !== 'line') continue;
    const planned = plan(row.line), decimals = keptDecimals(row), share = canFollow(table, row) ? shareOf(table, edits, row.line).value / 100 : 0;
    const moved = planned.map((value, at) => {
      if (value == null || at < edits.from) return value;
      const by = factor(row.line) * Math.max(0, 1 + share * revenueMoves[at]);
      return by === 1 ? value : rounded(value * by, decimals);
    });
    const over = (view: StatementView) => (row.values[view] ?? []).map((value, column) => {
      const { from, to, periods: count } = table.views[view]![column];
      const inside = periods.flatMap((period, at) => (period.from >= from && period.to <= to ? [at] : []));
      if (value == null || !inside.length) return value;
      if (row.over_time === 'last') return moved[inside.at(-1)!];
      // What was booked already is part of the figure and stays.
      const difference = inside.reduce((sum, at) => sum + ((moved[at] ?? 0) - (planned[at] ?? 0)), 0);
      return difference ? rounded(value + (row.over_time === 'average' ? difference / count : difference), 6) : value;
    });
    lines.set(row.line, Object.fromEntries((Object.keys(row.values) as StatementView[]).map((view) => [view, view === 'period' ? moved : over(view)])));
  }

  const rows: StatementRow[] = table.rows.filter((row) => row.kind !== 'ratio').map((row) => ({ line: row.line, in: row.in, sign: row.sign, total: row.kind === 'result', over_time: 'sum' }));
  const added = (parts: Iterable<readonly [string, number]>, view: StatementView, at: number): number | null => {
    let sum = 0;
    for (const [line, sign] of parts) {
      const value = lines.get(line)?.[view]?.[at];
      if (value == null) return null;
      sum += sign * value;
    }
    return sum;
  };
  const signed = (names: string[] = [], minus: string[] = []) => names.map((line) => [line, minus.includes(line) ? -1 : 1] as const);
  const figures = (row: StatementTableRow): StatementTableRow['values'] => {
    if (row.kind === 'line') return lines.get(row.line)!;
    const ratio = row.kind === 'ratio' ? calculated.find((item) => item.sku === row.line) : null;
    const parts = row.kind === 'result' ? [...linesWithSigns(rows, row.line)] : [];
    return Object.fromEntries((Object.keys(row.values) as StatementView[]).map((view) => [view, row.values[view]!.map((value, at) => {
      if (value == null) return value;
      if (row.kind === 'result') { const sum = added(parts, view, at); return sum == null ? null : rounded(sum, 6); }
      const top = added(signed(ratio?.top, ratio?.top_minus), view, at), bottom = added(signed(ratio?.bottom, ratio?.bottom_minus), view, at);
      return ratio && top != null && bottom != null && Math.abs(bottom) > 1e-12 ? rounded(top / bottom, 6) : null;
    })]));
  };
  return { ...table, rows: table.rows.map((row) => ({ ...row, values: figures(row), ranges: {} })) };
};

export interface WhatIfColumn { view: StatementView; at: number }
/** The what-if as the text of a CSV file (without a byte order mark): what was changed, and the figures of every column. */
export const whatIfCsv = (
  table: StatementTable,
  changed: StatementTable,
  edits: StatementEdits,
  columns: ReadonlyArray<WhatIfColumn & { name: string }>,
  labels: { row: string; change: string; from: string; share: string; forecast: string; whatIf: string },
): string => {
  const quote = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  // A name that came from the file must not be read as a formula by a spreadsheet.
  const text = (value: string) => (/^[=+@-]/.test(value) ? "'" + value : value);
  const from = table.views.period?.[edits.from]?.from.slice(0, 10);
  const body = table.rows.map((row, index) => [
    text(row.line), canChange(table, row) ? changeOf(edits, row.line).value : '', canChange(table, row) && changeOf(edits, row.line).edited ? from : '',
    canFollow(table, row) ? shareOf(table, edits, row.line).value : '',
    ...columns.flatMap(({ view, at }) => [row.values[view]?.[at], changed.rows[index].values[view]?.[at]]),
  ]);
  const head = [labels.row, labels.change, labels.from, labels.share, ...columns.flatMap(({ name }) => [`${name} · ${labels.forecast}`, `${name} · ${labels.whatIf}`])];
  return [head.map(text), ...body].map((line) => line.map(quote).join(',')).join('\r\n');
};
