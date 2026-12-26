import { describe, expect, test } from 'vitest';
import given from './whatIf.cases.json';
import type { StatementTable, StatementView } from './types';
import { canChange, canFollow, changeOf, isChanged, NO_EDITS, shareOf, whatIfCsv, withChanges, type StatementEdits } from './whatIf';

interface Case {
  name: string;
  statement: StatementTable;
  calculated: Parameters<typeof withChanges>[1];
  asked: Array<{ name: string; changes: Record<string, number>; shares: Record<string, number>; from: number; values: Record<string, Partial<Record<StatementView, Array<number | null>>>> }>;
}
const cases = given as unknown as Case[];
const typed = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([line, value]) => [line, String(value)]));
const editsOf = ({ changes, shares, from }: Case['asked'][number]): StatementEdits => ({ changes: typed(changes), shares: typed(shares), from });
const [whole] = cases;
const valueIn = (table: StatementTable, line: string, view: StatementView = 'all', at = 0) => table.rows.find((row) => row.line === line)!.values[view]![at]!;

describe('a what-if of a P&L', () => {
  for (const { name, statement, calculated, asked } of cases) {
    test(`gives what the server calculates: ${name}`, () => {
      expect(asked.length).toBeGreaterThan(3);
      for (const one of asked) {
        const found = withChanges(statement, calculated, editsOf(one));
        for (const row of found.rows) {
          for (const [view, values] of Object.entries(one.values[row.line]) as Array<[StatementView, Array<number | null>]>) {
            values.forEach((value, at) => {
              const said = `${one.name}: ${row.line}, ${view} ${at}`;
              if (value == null) expect(row.values[view]![at], said).toBeNull();
              // The last of six digits may differ where a sum is rounded once here and twice there.
              else expect(Math.abs(row.values[view]![at]! - value), said).toBeLessThan(2.1e-6);
            });
          }
        }
      }
    });
  }

  test('without a change it is the forecast, whatever the shares are', () => {
    for (const { statement, calculated } of cases) {
      const found = withChanges(statement, calculated, { ...NO_EDITS, shares: { Payroll: '100' } });
      found.rows.forEach((row, at) => expect(row.values).toEqual(statement.rows[at].values));
      expect(isChanged(statement, { ...NO_EDITS, shares: { Payroll: '100' } })).toBe(false);
    }
  });

  test('a tenth less revenue takes a tenth of the materials and leaves the rent', () => {
    const { statement, calculated } = whole;
    const found = withChanges(statement, calculated, { ...NO_EDITS, changes: { Revenue: '-10' }, shares: { Materials: '100' } });
    expect(valueIn(found, 'Revenue') / valueIn(statement, 'Revenue')).toBeCloseTo(0.9, 4);
    expect(valueIn(found, 'Materials') / valueIn(statement, 'Materials')).toBeCloseTo(0.9, 4);
    expect(valueIn(found, 'Rent')).toBe(valueIn(statement, 'Rent'));
    expect(valueIn(found, 'Profit')).toBe(valueIn(found, 'Revenue') - valueIn(found, 'Materials') - valueIn(found, 'Payroll') - valueIn(found, 'Rent') + valueIn(found, 'Other income'));
    // The range belongs to the forecast, the year before to the history.
    expect(found.rows.every((row) => !Object.keys(row.ranges).length)).toBe(true);
    expect(found.rows.map((row) => row.before)).toEqual(statement.rows.map((row) => row.before));
  });

  test('what was booked, and the periods before the first changed one, stay', () => {
    const { statement, calculated } = whole;
    expect(statement.views.year![0].known).toBe(3);
    const found = withChanges(statement, calculated, { ...NO_EDITS, changes: { Revenue: '-100' }, from: 4 });
    expect(found.rows[0].values.period!.slice(0, 4)).toEqual(statement.rows[0].values.period!.slice(0, 4));
    expect(found.rows[0].values.period!.slice(4).every((value) => value === 0)).toBe(true);
    const booked = valueIn(statement, 'Goods', 'year') - statement.rows[0].values.period!.slice(0, 9).reduce<number>((sum, value) => sum + value!, 0);
    expect(valueIn(found, 'Goods', 'year')).toBe(booked + statement.rows[0].values.period!.slice(0, 4).reduce<number>((sum, value) => sum + value!, 0));
  });

  test('which rows can be changed and which follow', () => {
    const { statement } = whole;
    const named = (test: typeof canChange) => statement.rows.filter((row) => test(statement, row)).map((row) => row.line);
    expect(named(canChange)).toEqual(['Goods', 'Services', 'Revenue', 'Materials', 'Payroll', 'Rent', 'Other income', 'Headcount', 'Energy price']);
    expect(named(canFollow)).toEqual(['Materials', 'Payroll', 'Rent', 'Other income']);
    // A run from before the what-if says nothing about revenue: its rows can still be changed one by one.
    const old = { ...statement, follows: undefined };
    expect(statement.rows.filter((row) => canChange(old, row)).map((row) => row.line)).not.toContain('Revenue');
    expect(statement.rows.some((row) => canFollow(old, row))).toBe(false);
    expect(valueIn(withChanges(old, whole.calculated, { ...NO_EDITS, changes: { Rent: '50' } }), 'Rent')).toBe(1.5 * valueIn(statement, 'Rent'));
  });

  test('an entry that is no value changes nothing', () => {
    const { statement } = whole;
    const typedIn = (text: string) => changeOf({ ...NO_EDITS, changes: { Goods: text } }, 'Goods');
    expect(typedIn('-10')).toEqual({ value: -10, edited: true, valid: true });
    for (const text of ['', ' ']) expect(typedIn(text)).toEqual({ value: 0, edited: false, valid: true });
    for (const text of ['-101', 'x', '1e999']) expect(typedIn(text)).toEqual({ value: 0, edited: false, valid: false });
    const share = (text: string) => shareOf(statement, { ...NO_EDITS, shares: { Materials: text } }, 'Materials');
    const suggested = Math.round(statement.follows!.shares.Materials * 100);
    expect(share('')).toEqual({ value: suggested, edited: false, valid: true });
    expect(share('0')).toEqual({ value: 0, edited: true, valid: true });
    expect(share('-5')).toEqual({ value: suggested, edited: false, valid: false });
  });

  test('the download holds both forecasts, and no name from the file becomes a formula', () => {
    const { statement, calculated } = whole;
    const table = { ...statement, rows: statement.rows.map((row) => (row.line === 'Rent' ? { ...row, line: '=Rent' } : row)) };
    const edits = { ...NO_EDITS, changes: { Goods: '-10' }, from: 1 };
    const lines = whatIfCsv(table, withChanges(table, calculated, edits), edits, [{ view: 'all', at: 0, name: 'Total' }], { row: 'Row', change: 'Change in %', from: 'Change from', share: 'Moves with Revenue in %', forecast: 'Forecast', whatIf: 'What-if' }).split('\r\n');
    expect(lines[0]).toBe('"Row","Change in %","Change from","Moves with Revenue in %","Total · Forecast","Total · What-if"');
    expect(lines).toHaveLength(1 + table.rows.length);
    expect(lines[1]).toMatch(/^"Goods","-10","2026-05-01","","\d+","\d+"$/);
    expect(lines.some((line) => line.startsWith('"\'=Rent","0","","",'))).toBe(true);
  });
});
