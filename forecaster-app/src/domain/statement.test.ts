import { readFileSync } from 'node:fs';
import { read as readWorkbook, utils } from 'xlsx';
import { describe, expect, test } from 'vitest';
import { FORECAST_TYPE_SETTINGS } from './forecastTypes';
import { reviewSignatures } from './review';
import { preparationMapping, readForecastUpload } from './source';
import {
  arranged, canBelong, cellOf, costsAre, decimalsOf, financialYear, levelOf, linesWithSigns, mainResult, namedSuggestion, periodsOfYear, readStructureSheet, renamed, resultOver, rowOver, rowsWithNewResult,
  signedText, statementConfig, suggestedRatios, viewsOf, withCosts, withoutResult,
} from './statement';
import { calculatedNames, historiesOfPlan, NO_STRUCTURE, structureConfig, treeRows } from './structure';
import type { CalculatedLine, ForecastSource, StatementRow, StatementSuggestion, StatementTable, StatementTableRow, StructurePlan } from './types';

const row = (line: string, above: string | null = null, sign: 1 | -1 = 1, total = false, over_time: StatementRow['over_time'] = 'sum'): StatementRow => ({ line, in: above, sign, total, over_time });
const ROWS = [
  row('Revenue', 'Gross'), row('Materials', 'Gross', -1), row('Gross', 'Profit', 1, true), row('Payroll', 'Profit', -1), row('Other income', 'Profit'), row('Profit', null, 1, true), row('Heads', null, 1, false, 'last'),
];
const FILE = new Set(ROWS.map((item) => item.line));
const list = (...values: Array<number | null>) => values.map((value, at) => ({ date: `2024-0${at + 1}-01`, value }));
const HISTORIES = new Map([['Revenue', list(100, 120)], ['Materials', list(40, 50)], ['Payroll', list(30, 30)], ['Other income', list(0, 5)], ['Heads', list(3, 3)]]);
const pnl = (rows: StatementRow[], year_start = 1) => ({ rows, year_start });

describe('the rows of a P&L', () => {
  test('a result rests on its lines, each with the sign it has in it', () => {
    expect([...linesWithSigns(ROWS, 'Profit')]).toEqual([['Revenue', 1], ['Materials', -1], ['Payroll', -1], ['Other income', 1]]);
    const twice = [row('A', 'Costs'), row('B', 'Costs', -1), row('Costs', 'Profit', -1, true), row('Profit', null, 1, true)];
    expect([...linesWithSigns(twice, 'Profit')]).toEqual([['A', -1], ['B', 1]]);
    expect(resultOver(ROWS, 'Profit', HISTORIES, 2)).toBe(100 + 120 - 90 - 60 + 5);
    expect(resultOver(ROWS, 'Profit', HISTORIES, 3)).toBeNull();
    expect(resultOver(ROWS, 'Profit', new Map([...HISTORIES, ['Payroll', list(30, null)]]), 2)).toBeNull();
    expect(mainResult(ROWS)).toBe('Profit');
  });

  test('only the details of a sum are set in, a P&L goes down on one level', () => {
    const rows = [row('Goods', 'Revenue'), row('Services', 'Revenue'), row('Revenue', 'Gross', 1, true), ...ROWS.slice(1, 3), row('Rent', 'Opex'), row('Opex', 'Profit', -1, true), ...ROWS.slice(5)];
    expect(rows.map((item) => `${levelOf(rows, item.line, HISTORIES, 2)}${item.line}`)).toEqual(['1Goods', '1Services', '0Revenue', '0Materials', '0Gross', '1Rent', '0Opex', '0Profit', '0Heads']);
    // Costs as negative numbers are added; the gross profit is a result all the same.
    const added = [row('Revenue', 'Gross'), row('Materials', 'Gross'), row('Gross', 'Profit', 1, true), row('Payroll', 'Profit'), row('Profit', null, 1, true)];
    expect(levelOf(added, 'Revenue', new Map([...HISTORIES, ['Materials', list(-40, -50)]]), 2)).toBe(0);
  });

  test('a headcount stands with its last value, a rate with its average', () => {
    expect(rowOver(ROWS, ROWS[6], HISTORIES, 2)).toBe(3);
    expect(rowOver(ROWS, { ...ROWS[0], over_time: 'average' }, HISTORIES, 2)).toBe(110);
    expect(rowOver(ROWS, ROWS[5], HISTORIES, 2)).toBe(75);
  });

  test('a result is never part of itself', () => {
    expect(canBelong(ROWS, 'Profit', 'Gross')).toBe(false);
    expect(canBelong(ROWS, 'Gross', 'Gross')).toBe(false);
    expect(canBelong(ROWS, 'Gross', 'Profit')).toBe(true);
    expect(canBelong(ROWS, 'Heads', 'Gross')).toBe(true);
  });

  test('one switch says how the file writes its costs, also for costs that are added up first', () => {
    const costs = ['Materials', 'Payroll'];
    expect(costsAre(ROWS, costs)).toBe('positive');
    const negative = withCosts(ROWS, costs, 'negative');
    expect(costsAre(negative, costs)).toBe('negative');
    expect(resultOver(negative, 'Profit', HISTORIES, 2)).toBe(225 + 90 + 60);
    expect(costsAre(withCosts(ROWS, ['Payroll'], 'negative'), costs)).toBeNull();
    const opex = [row('Revenue', 'Profit'), row('Rent', 'Opex'), row('Payroll', 'Opex'), row('Opex', 'Profit', -1, true), row('Profit', null, 1, true)];
    expect(costsAre(opex, ['Rent', 'Payroll'])).toBe('positive');
    expect(withCosts(opex, ['Rent', 'Payroll'], 'negative').map((item) => item.sign)).toEqual([1, 1, 1, 1, 1]);   // the sum of the costs turns, not each of them
  });

  test('a result the file does not have stands below its rows', () => {
    const own = new Set(['Revenue', 'Materials', 'Payroll', 'Heads']);
    const mixed = [row('Profit', null, 1, true), row('Revenue', 'Gross'), row('Payroll', 'Profit', -1), row('Materials', 'Gross', -1), row('Gross', 'Profit', 1, true), row('Heads')];
    expect(arranged(mixed, own).map((item) => item.line)).toEqual(['Revenue', 'Payroll', 'Materials', 'Gross', 'Profit', 'Heads']);
    expect(arranged(ROWS, FILE)).toEqual(ROWS);
  });

  test('without a result its rows go to the one above, with the sign they had there', () => {
    const rows = [row('Rent', 'Opex'), row('Refund', 'Opex', -1), row('Opex', 'Profit', -1, true), row('Profit', null, 1, true)];
    expect(withoutResult(rows, 'Opex', new Set(['Rent', 'Refund']))).toEqual([row('Rent', 'Profit', -1), row('Refund', 'Profit', 1), row('Profit', null, 1, true)]);
    expect(withoutResult(rows, 'Opex', new Set(['Rent', 'Refund', 'Opex']))[2]).toEqual(row('Opex'));
  });

  test('a new result has a name of its own, and another name goes everywhere', () => {
    expect(rowsWithNewResult(rowsWithNewResult(ROWS, 'Profit'), 'Profit').slice(-2).map((item) => item.line)).toEqual(['Profit 2', 'Profit 3']);
    const next = renamed(ROWS, [{ name: 'Gross in % of Revenue', top: 'Gross', bottom: 'Revenue', percent: true }, { name: 'Margin', top: 'Gross', bottom: 'Revenue', percent: true }], 'Gross', 'Gross profit');
    expect(next.rows[0].in).toBe('Gross profit');
    expect(next.ratios.map((ratio) => `${ratio.name}: ${ratio.top}`)).toEqual(['Gross profit in % of Revenue: Gross profit', 'Margin: Gross profit']);
  });

  test('the suggestion of the server gets its names here, and none that is taken', () => {
    const found: StatementSuggestion = { rows: [row('Revenue', 'gross'), row('Materials', 'gross', -1), row('gross', 'op', 1, true), row('Profit', 'op', -1), row('op', null, 1, true)], new: { gross: 'gross_profit', op: 'operating_result' }, costs: [], checks: {} };
    expect(namedSuggestion(found, { gross_profit: 'Gross profit', operating_result: 'Profit' }).map((item) => `${item.line}<${item.in ?? ''}`)).toEqual(['Revenue<Gross profit', 'Materials<Gross profit', 'Gross profit<Profit *', 'Profit<Profit *', 'Profit *<']);
  });

  test('margins are suggested where one row stands for what was sold', () => {
    const name = (result: string, revenue: string) => `${result}/${revenue}`;
    expect(suggestedRatios(ROWS, HISTORIES, 2, name)).toEqual([{ name: 'Gross/Revenue', top: 'Gross', bottom: 'Revenue', percent: true }, { name: 'Profit/Revenue', top: 'Profit', bottom: 'Revenue', percent: true }]);
    const two = [row('A', 'Profit'), row('B', 'Profit'), row('Rent', 'Profit', -1), row('Profit', null, 1, true)];
    const of = new Map([['A', list(5, 5)], ['B', list(5, 5)], ['Rent', list(1, 1)]]);
    expect(suggestedRatios(two, of, 2, name)).toEqual([]);
    const summed = [row('A', 'Sales'), row('B', 'Sales'), row('Sales', 'Profit', 1, true), row('Rent', 'Profit', -1), row('Profit', null, 1, true)];
    expect(suggestedRatios(summed, of, 2, name).map((ratio) => ratio.name)).toEqual(['Profit/Sales']);
    // Costs as negative numbers are added, the profit is one all the same.
    const added = [row('A', 'Profit'), row('Rent', 'Profit'), row('Profit', null, 1, true)];
    expect(suggestedRatios(added, new Map([['A', list(5, 5)], ['Rent', list(-1, -1)]]), 2, name).map((ratio) => ratio.name)).toEqual(['Profit/A']);
  });

  test('small words', () => {
    expect(signedText([{ line: 'Revenue', sign: 1 }, { line: 'Materials', sign: -1 }, { line: 'Other', sign: 1 }])).toBe('Revenue − Materials + Other');
    expect(['monthly', 'quarterly', 'weekly', 'unsupported', null].map((frequency) => periodsOfYear(frequency, 30))).toEqual([12, 4, 30, 30, 30]);
    expect(decimalsOf([row('Rate')], 'Rate', new Map([['Rate', list(0.95, 0.965)]]))).toBe(3);
  });
});

describe('what the server is asked', () => {
  const source = (rows: StatementRow[], more: Partial<ForecastSource> = {}) => ({
    headers: ['Account', '2024-01', '2024-02'], format: 'horizontal', mapping: { sku: 'Account', start: '2024-01', end: '2024-02' }, rows: [...FILE].map((line) => [line, 1, 2]),
    structure: { ...NO_STRUCTURE, groups: ['Old'], add_up: true, statement: pnl(rows, 4), ratios: [{ name: 'Margin', top: 'Profit', bottom: 'Revenue', percent: true }, { name: 'Lost', top: 'Gone', bottom: 'Revenue', percent: true }, { name: 'Profit', top: 'Gross', bottom: 'Revenue', percent: true }] }, ...more,
  } as unknown as ForecastSource);

  test('a P&L goes alone, with the ratios whose rows it has', () => {
    expect(structureConfig(source(ROWS))).toEqual({ ...NO_STRUCTURE, statement: pnl(ROWS, 4), ratios: [{ name: 'Margin', top: 'Profit', bottom: 'Revenue', percent: true }] });
    expect(calculatedNames(structureConfig(source(ROWS)))).toEqual(new Set(['Gross', 'Profit']));
  });

  test('a result without rows is left out, and a row of the file is then forecast itself', () => {
    const rows = ROWS.map((item) => (item.in === 'Gross' ? { ...item, in: 'Profit' } : item));
    expect(structureConfig(source(rows))!.statement!.rows.find((item) => item.line === 'Gross')).toEqual(row('Gross'));
    expect(statementConfig(pnl([row('Revenue'), row('New', null, 1, true)]), FILE)).toBeNull();
    // It may leave the one above without rows as well.
    expect(statementConfig(pnl([row('Inner', 'Outer', 1, true), row('Outer', null, 1, true), row('A', 'Sum'), row('Sum', null, 1, true)]), new Set(['A']))!.rows.map((item) => item.line)).toEqual(['A', 'Sum']);
  });

  test('a file is looked at as a P&L for finance only', () => {
    const plain = source(ROWS, { structure: undefined });
    expect(preparationMapping(plain)).not.toHaveProperty('forecast_type');
    expect(preparationMapping({ ...plain, forecastType: 'sales' })).not.toHaveProperty('forecast_type');
    expect(preparationMapping({ ...plain, forecastType: 'finance' }).forecast_type).toBe('finance');
    expect(reviewSignatures({ ...plain, forecastType: 'finance' }).signature).not.toBe(reviewSignatures(plain).signature);
    expect(reviewSignatures({ ...plain, forecastType: 'finance' }).mappingSignature).toBe(reviewSignatures(plain).mappingSignature);
    expect(reviewSignatures({ ...plain, forecastType: 'production' }).signature).toBe(reviewSignatures(plain).signature);
  });
});

describe('the sheet "Structure"', () => {
  const book = (name: string, rows: unknown[][]) => {
    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, utils.aoa_to_sheet([['Account', '2024-01', '2024-02'], ...[...FILE].map((line) => [line, 1, 2])]), 'Data');
    utils.book_append_sheet(workbook, utils.aoa_to_sheet(rows), name);
    return workbook;
  };
  const english = [
    ['Line', 'Role', 'Belongs to', 'Sign', 'Over time'], ['Revenue', 'Forecast', 'Gross', '+'], ['Materials', 'Forecast', 'Gross', '-'], ['Gross', 'Difference', 'Profit', '+'],
    ['Payroll', 'Forecast', 'Profit', '−'], ['Other income', '', 'Profit', ''], ['Profit', 'Difference', '', ''], ['Heads', 'Forecast', '', '', 'Last value'], ['Margin', 'Ratio', 'Profit / Revenue', '%'],
  ];

  test('says what is made of what, in three languages', () => {
    const german = [['Zeile', 'Rolle', 'Gehört zu', 'Vorzeichen', 'Quartale und Jahre'], ...english.slice(1).map((cells) => cells.map((cell) => ({ Forecast: 'Prognose', Difference: 'Differenz', Ratio: 'Verhältnis', 'Last value': 'Letzter Wert' } as Record<string, string>)[cell] ?? cell))];
    const vietnamese = [['Dòng', 'Vai trò', 'Thuộc về', 'Dấu', 'Quý và năm'], ...english.slice(1).map((cells) => cells.map((cell) => ({ Forecast: 'Dự báo', Difference: 'Hiệu', Ratio: 'Tỷ số', 'Last value': 'Giá trị cuối' } as Record<string, string>)[cell] ?? cell))];
    for (const [name, rows] of [['Structure', english], ['Struktur', german], ['Cấu trúc', vietnamese]] as const) {
      const upload = readForecastUpload(book(name, rows));
      expect(upload.structure, name).toEqual({ ...NO_STRUCTURE, statement: pnl(ROWS), ratios: [{ name: 'Margin', top: 'Profit', bottom: 'Revenue', percent: true }] });
      expect(upload.structureSheet, name).toEqual({ unknown: [] });
    }
  });

  test('roles may be left out, rows it leaves out stand beside the P&L, and names nobody knows are said', () => {
    const read = readStructureSheet(book('Structure', [['Line', 'Belongs to', 'Sign'], ['Revenue', 'Profit', ''], ['Rnt', 'Profit', '-'], ['Materials', 'Profit', -1], ['Profit', '', ''], ['Payroll', 'Costs', '-']]), [...FILE])!;
    expect(read.unknown).toEqual(['Rnt', 'Costs']);
    expect(read.statement!.rows.map((item) => `${item.line}<${item.in ?? ''}${item.sign < 0 ? '-' : ''}`)).toEqual(['Revenue<Profit', 'Materials<Profit-', 'Profit<', 'Payroll<-', 'Gross<', 'Other income<', 'Heads<']);
  });

  test('names that hold a slash, rows in a circle, and a sheet about something else', () => {
    const names = ['A/B', 'C'];
    const read = readStructureSheet(book('Structure', [['Line', 'Role', 'Belongs to', 'Sign'], ['Share', 'Ratio', 'A/B / C', ''], ['X', 'Sum', 'Y', ''], ['Y', 'Sum', 'X', ''], ['A/B', 'Forecast', 'Y', '']]), names)!;
    expect(read.ratios).toEqual([{ name: 'Share', top: 'A/B', bottom: 'C', percent: false }]);
    expect(read.statement!.rows.filter((item) => item.in).length).toBeGreaterThan(0);
    expect(readStructureSheet(book('Structure', [['Column', 'Meaning'], ['Account', 'Name']]), names)).toBeNull();
    expect(readForecastUpload(book('Notes', english)).structure).toBeUndefined();
  });

  test('the sample file says all of its P&L itself', () => {
    const sample = FORECAST_TYPE_SETTINGS.finance.templates[0];
    expect(sample.id).toBe('statement');
    const upload = readForecastUpload(readWorkbook(readFileSync(new URL(`../../../assets/templates/${sample.file}`, import.meta.url)), { type: 'buffer', cellDates: false, cellNF: true, raw: true }));
    expect(upload.structureSheet).toEqual({ unknown: [] });
    const used = structureConfig(upload as unknown as ForecastSource)!;
    expect(calculatedNames(used)).toEqual(new Set(['Revenue', 'Gross profit', 'Operating result', 'Profit before tax']));
    expect(used.ratios.map((ratio) => ratio.name)).toEqual(['Gross margin', 'Operating margin', 'Revenue per head']);
    expect(used.statement!.rows.find((item) => item.line === 'Headcount')).toEqual(row('Headcount', null, 1, false, 'last'));
    // The rows of the file equal what they are made of.
    const [, ...dates] = upload.headers;
    const histories = new Map(upload.rows.map((cells) => [String(cells[0]), dates.map((date, at) => ({ date, value: Number(cells[at + 1]) }))]));
    for (const name of calculatedNames(used)) expect(resultOver(used.statement!.rows, name, histories, 36), name).toBe(histories.get(name)!.reduce((all, point) => all + point.value, 0));
  });
});

describe('the results on the board', () => {
  const calculated = [
    { sku: 'Gross', role: 'difference', path: [], lines: ['Revenue', 'Materials'], minus: ['Materials'], parts: [{ line: 'Revenue', sign: 1 }, { line: 'Materials', sign: -1 }] },
    { sku: 'Profit', role: 'difference', path: [], lines: ['Revenue', 'Materials', 'Payroll'], minus: ['Materials', 'Payroll'], parts: [{ line: 'Gross', sign: 1 }, { line: 'Payroll', sign: -1 }] },
    { sku: 'Margin', role: 'ratio', ratio: 'Margin', percent: true, path: [], top: ['Revenue', 'Materials', 'Payroll'], top_minus: ['Materials', 'Payroll'], bottom: ['Revenue'] },
  ] as unknown as CalculatedLine[];
  const plan = { calculated, outline: { name: null, path: [], calculated: [], items: [{ name: 'Profit', path: [], calculated: ['Profit', 'Margin'], items: [{ name: 'Gross', path: [], calculated: ['Gross'], items: ['Revenue', 'Materials'] }, 'Payroll'] }, 'Heads'] } } as unknown as StructurePlan;

  test('each stands above its rows, its margin right below it, and closes with them', () => {
    const tree = (closed: string[] = [], query = '') => treeRows<number>({ plan, entryOf: () => 1, order: (siblings) => siblings.map((item) => item.sku), closed: new Set(closed), query }).rows.map((item) => `${'·'.repeat(item.depth)}${item.label}${item.group ? (item.group.open ? ' -' : ' +') : ''}`);
    expect(tree()).toEqual(['Profit -', '·Margin', '·Gross -', '··Revenue', '··Materials', '·Payroll', 'Heads']);
    expect(tree([JSON.stringify([[], 'Profit'])])).toEqual(['Profit +', 'Heads']);
    expect(tree([], 'materials')).toEqual(['Profit -', '·Margin', '·Gross -', '··Materials']);
  });

  test('before a run their history follows the signs', () => {
    const made = historiesOfPlan(plan, HISTORIES);
    expect(made.get('Profit')!.map((point) => point.value)).toEqual([30, 40]);
    expect(made.get('Margin')!.map((point) => point.value)).toEqual([30, (40 / 120) * 100]);
  });
});

describe('the table', () => {
  test('a financial year that begins in April has two numbers and quarters of its own', () => {
    expect(financialYear('2026-03-01', 1)).toEqual({ year: '2026', quarter: 1 });
    expect(financialYear('2026-03-01', 4)).toEqual({ year: '2025/26', quarter: 4 });
    expect(financialYear('2026-04-01', 4)).toEqual({ year: '2026/27', quarter: 1 });
    expect(financialYear('1999-12-01', 7)).toEqual({ year: '1999/00', quarter: 2 });
  });

  test('a margin is shown in percent with its range, and weeks have one view and the total', () => {
    const margin = { percent: true, values: { year: [0.25] }, before: { year: [null] }, ranges: { year: [[0.1, 0.2, 0.25, 0.3, 0.4]] } } as unknown as StatementTableRow;
    expect(cellOf(margin, 'year', 0)).toEqual({ value: 25, before: null, range: [10, 40] });
    expect(cellOf(margin, 'quarter', 0)).toEqual({ value: null, before: null, range: null });
    const column = { from: '2026-01-01', to: '2026-01-01', periods: 1, of: 1, known: 0 };
    expect(viewsOf({ views: { period: [column], quarter: [column], year: [column], all: [column] } } as unknown as StatementTable)).toEqual(['year', 'quarter', 'period']);
    expect(viewsOf({ views: { period: [column], all: [column] } } as unknown as StatementTable)).toEqual(['period', 'all']);
  });
});
