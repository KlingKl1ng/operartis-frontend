import { existsSync, readFileSync } from 'node:fs';
import { read as readWorkbook } from 'xlsx';
import { describe, expect, test } from 'vitest';
import { FORECAST_TYPES, FORECAST_TYPE_SETTINGS } from './forecastTypes';
import { reviewSignatures } from './review';
import { appendForecastSourceForm, readForecastUpload } from './source';
import {
  addsEverythingUp, groupColumns, groupKeys, historiesOfPlan, knownSubtotals, NO_STRUCTURE, ratioComplete, shownCalculated, structureConfig, suggestedMeasure, treeRows, unitOf,
} from './structure';
import type { CalculatedLine, CalculatedResult, ForecastSource, SourceRatio, SourceStructure, StructurePlan } from './types';

const YIELD: SourceRatio = { name: 'Yield', top: 'Good', bottom: 'Input', percent: true };
const source = (more: Partial<ForecastSource> = {}): ForecastSource => ({
  headers: ['Item', 'Category', 'Group', 'Note', '2024-01', '2024-02'], format: 'horizontal', mapping: { sku: 'Item', start: '2024-01', end: '2024-02' },
  rows: [['Cola', 'Drinks', 'Cold', 'a', 1, 2], ['Water', 'Drinks', 'Cold', 'b', 1, 2], ['Bread', 'Food', 'Bakery', 'c', 1, 2], ['Salt', 'Food', '', 'd', 1, 2]], ...more,
} as unknown as ForecastSource);
const asked = (structure: Partial<SourceStructure>, more: Partial<ForecastSource> = {}) => source({ structure: { ...NO_STRUCTURE, ...structure }, ...more });

describe('the columns that can group lines', () => {
  test('a column of a horizontal file groups when several lines share a value', () => {
    const columns = groupColumns(source());
    expect(columns.map((column) => column.header)).toEqual(['Category', 'Group']);   // the notes say something else for every line
    expect(columns[1].values).toEqual(['Cold', 'Bakery']);
    expect(columns[0].of.get('Bread')).toBe('Food');
  });

  test('in a vertical file a column that changes within a line is none, nor is a driver', () => {
    const vertical = source({
      headers: ['Date', 'Item', 'Qty', 'Plant', 'Price', 'Season'], format: 'vertical', mapping: { sku: 'Item', date: 'Date', value: 'Qty' },
      rows: [['2024-01-01', 'A', 1, 'X', 5, 'low'], ['2024-02-01', 'A', 1, '', 5, 'high'], ['2024-01-01', 'B', 1, 'Y', 5, 'low'], ['2024-01-01', 'C', 1, 'Y', 5, 'low']],
    } as unknown as Partial<ForecastSource>);
    expect(groupColumns(vertical).map((column) => column.header)).toEqual(['Plant', 'Price']);
    expect(groupColumns({ ...vertical, drivers: { scale: 'units', columns: [{ header: 'Price', type: 'level' }] } } as ForecastSource).map((column) => column.header)).toEqual(['Plant']);
  });

  test('a column named for what is measured is suggested, in the three languages', () => {
    for (const header of ['What is measured', 'Kennzahl', 'Chỉ số']) {
      const columns = [{ header: 'Plant', values: ['X', 'Y'], of: new Map() }, { header, values: ['Good', 'Input'], of: new Map() }];
      expect(suggestedMeasure(columns, []), header).toBe(header);
      expect(suggestedMeasure(columns, [header]), header).toBeNull();
    }
  });
});

describe('what the server is asked', () => {
  test('without groups nothing about a run changes', () => {
    for (const plain of [source(), asked({})]) {
      expect(structureConfig(plain)).toBeNull();
      const form = new FormData();
      appendForecastSourceForm(form, { ...plain, file: new Blob(['x']) } as unknown as ForecastSource);
      expect([...form.keys()]).not.toContain('structure');
      expect(reviewSignatures(plain).signature).toBe(reviewSignatures(source()).signature);
    }
  });

  test('groups, sums and complete ratios go along', () => {
    const structure = { groups: ['Category'], measure: 'Group', add_up: true, ratios: [{ ...YIELD, name: ' Yield ' }, { ...YIELD, name: 'Open', top: '' }] };
    expect(structureConfig(asked(structure))).toEqual({ groups: ['Category'], measure: 'Group', add_up: true, apart: [], ratios: [YIELD], subtotals: {} });
    const form = new FormData();
    appendForecastSourceForm(form, { ...asked(structure), file: new Blob(['x']) } as unknown as ForecastSource);
    expect(JSON.parse(String(form.get('structure')))).toEqual(structureConfig(asked(structure)));
  });

  test('a column that is used for something else now takes its sums and ratios with it', () => {
    const lost = asked({ groups: ['Category'], measure: 'Group', add_up: true, apart: ['Cold'], ratios: [YIELD] }, { mapping: { sku: 'Group', start: '2024-01', end: '2024-02' } } as Partial<ForecastSource>);
    expect(structureConfig(lost)).toEqual({ groups: ['Category'], measure: null, add_up: false, apart: [], ratios: [], subtotals: {} });
  });

  test('a ratio needs a name of its own and two different parts', () => {
    expect(ratioComplete(YIELD)).toBe(true);
    for (const patch of [{ name: ' ' }, { top: '' }, { bottom: '' }, { bottom: 'Good' }]) expect(ratioComplete({ ...YIELD, ...patch }), JSON.stringify(patch)).toBe(false);
    const twice = [{ ...YIELD }, { ...YIELD, top: 'Scrap' }];
    expect(ratioComplete(twice[0], twice)).toBe(false);
  });

  test('a subtotal taken before stays to be seen when the check no longer finds it', () => {
    const structure = { ...NO_STRUCTURE, subtotals: { All: ['A', 'B'], Old: ['A'] } };
    expect(knownSubtotals([{ line: 'All', lines: ['A', 'B'] }, { line: 'New', lines: ['C'] }], structure).map((item) => item.line)).toEqual(['All', 'New', 'Old']);
  });

  test('one total of everything is given only where all is added up', () => {
    expect(addsEverythingUp({ ...NO_STRUCTURE, add_up: true })).toBe(true);
    for (const patch of [{}, { add_up: true, measure: 'Group' }, { add_up: true, apart: ['A'] }]) expect(addsEverythingUp({ ...NO_STRUCTURE, ...patch })).toBe(false);
  });

  test('the sample files fit what the page sets for them', () => {
    const files = FORECAST_TYPES.flatMap((type) => FORECAST_TYPE_SETTINGS[type].templates.filter((sample) => sample.id === 'groups'));
    expect(files.map((sample) => sample.file)).toEqual(['Template-Sales-Groups.xlsx', 'Template-Production-Groups.xlsx']);
    for (const { file, structure } of files) {
      const path = new URL(`../../../assets/templates/${file}`, import.meta.url);
      expect(existsSync(path), file).toBe(true);
      const data = { ...readForecastUpload(readWorkbook(readFileSync(path), { type: 'buffer', cellDates: false, cellNF: true, raw: true })), structure } as unknown as ForecastSource;
      expect(structureConfig(data), file).toEqual(structure);
      const kinds = groupColumns(data).find((column) => column.header === structure!.measure)?.values || [];
      for (const ratio of structure!.ratios) expect(kinds, file).toEqual(expect.arrayContaining([ratio.top, ratio.bottom]));
    }
  });
});

const sum = (sku: string, lines: string[], more: Partial<CalculatedLine> = {}): CalculatedLine => ({ sku, role: 'sum', path: [], lines, ...more } as CalculatedLine);
const plan: StructurePlan = {
  outline: { name: null, path: [], calculated: ['Total'], items: [
    { name: 'Drinks', path: ['Drinks'], calculated: ['Drinks'], items: ['Cola', 'Water'] },
    { name: 'Food', path: ['Food'], calculated: ['Food'], items: [{ name: 'Bakery', path: ['Food', 'Bakery'], calculated: ['Food / Bakery'], items: ['Rye', 'Bun'] }, 'Salt'] },
  ] },
  calculated: [sum('Total', ['Cola', 'Water', 'Rye', 'Bun', 'Salt']), sum('Drinks', ['Cola', 'Water']), sum('Food', ['Rye', 'Bun', 'Salt']), sum('Food / Bakery', ['Rye', 'Bun'])],
} as unknown as StructurePlan;
const figures: Record<string, number> = { Total: 100, Drinks: 30, Food: 70, 'Food / Bakery': 60, Cola: 10, Water: 20, Rye: 45, Bun: 15, Salt: 10 };
const tree = (more: { closed?: string[]; query?: string; down?: boolean; plan?: StructurePlan } = {}) => {
  const { rows, lines } = treeRows<number>({
    plan: more.plan ?? plan, entryOf: (sku) => figures[sku] ?? 1, closed: new Set(more.closed), query: more.query,
    order: (siblings) => (more.down ? [...siblings].sort((a, b) => b.entry! - a.entry!) : siblings).map((item) => item.sku),
  });
  return { rows: rows.map((row) => `${'·'.repeat(row.depth)}${row.label}${row.group ? (row.group.open ? ' -' : ' +') : ''}`), lines, raw: rows };
};
const [drinks, food, bakery] = groupKeys(plan.outline);

describe('the order of the board', () => {
  test('every total stands above its lines, in the order of the file', () => {
    expect(tree().rows).toEqual(['Total', 'Drinks -', '·Cola', '·Water', 'Food -', '·Bakery -', '··Rye', '··Bun', '·Salt']);
    expect(tree().lines).toEqual(['Cola', 'Water', 'Rye', 'Bun', 'Salt']);
  });

  test('a closed group keeps its total and still has all of its lines', () => {
    const { rows, lines, raw } = tree({ closed: [food] });
    expect(rows).toEqual(['Total', 'Drinks -', '·Cola', '·Water', 'Food +']);
    expect(lines).toHaveLength(5);
    expect(raw.at(-1)!.group!.lines).toEqual(['Rye', 'Bun', 'Salt']);
    expect(tree({ closed: [drinks, food, bakery] }).rows).toEqual(['Total', 'Drinks +', 'Food +']);
  });

  test('sorting moves groups by their total and lines within their group', () => {
    expect(tree({ down: true }).rows).toEqual(['Total', 'Food -', '·Bakery -', '··Rye', '··Bun', '·Salt', 'Drinks -', '·Water', '·Cola']);
  });

  test('a search opens the groups and shows what is above a line it finds', () => {
    expect(tree({ query: 'rye', closed: [food, bakery] })).toMatchObject({ rows: ['Food -', '·Bakery -', '··Rye'], lines: ['Rye'] });
    expect(tree({ query: 'bakery' })).toMatchObject({ rows: ['Food -', '·Bakery -', '··Rye', '··Bun'], lines: ['Rye', 'Bun'] });
    expect(tree({ query: 'nothing like it' })).toMatchObject({ rows: [], lines: [] });
  });

  test('a group with several totals gets a heading, and they drop its name', () => {
    const plant = {
      outline: { name: null, path: [], calculated: [], items: [{ name: 'X', path: ['X'], calculated: ['X · Good', 'X · Yield'], items: ['G', 'I'] }] },
      calculated: [sum('X · Good', ['G'], { path: ['X'], measure: 'Good' }), { sku: 'X · Yield', role: 'ratio', path: ['X'], ratio: 'Yield', percent: true, top: ['G'], bottom: ['I'] }],
    } as unknown as StructurePlan;
    expect(tree({ plan: plant }).rows).toEqual(['X -', '·Good', '·Yield', '·G', '·I']);
  });
});

describe('what was calculated', () => {
  const ratio = {
    sku: 'Yield', role: 'ratio', percent: true, top: ['G'], bottom: ['I'], value_decimals: 4, upper_limit: 1, wape_validation: 1.2, mae_validation: 0.01, rmse_validation: 0.02, mse_validation: 0.0004,
    forecast_data: [{ date: '2024-01-01', actual_history: 0.95 }, { date: '2024-02-01', future_forecast: 0.96, quantiles: [0.9, 0.94, 0.96, 0.97, 1] }],
    outlook: { periods: 1, value: 0.96, before: 0.95 },
  } as unknown as CalculatedResult;

  test('a ratio in percent is shown times a hundred, its errors in points and its percentage errors as they are', () => {
    const shown = shownCalculated(ratio);
    expect(shown.forecast_data![1].quantiles).toEqual([90, 94, 96, 97, 100]);
    expect(shown).toMatchObject({ value_decimals: 1, upper_limit: 100, wape_validation: 1.2, mae_validation: 1, rmse_validation: 2, outlook: { value: 96, before: 95 } });
    expect(shown.mse_validation).toBeCloseTo(4);
    expect(unitOf(shown)).toBe('%');
    const plain = { ...ratio, percent: false } as CalculatedResult;
    expect(shownCalculated(plain)).toBe(plain);
    expect(unitOf(plain)).toBe('');
  });

  test('before a run the history of a total is put together from its lines, and open where one is unknown', () => {
    const at = (...values: Array<number | null>) => values.map((value, index) => ({ date: `2024-0${index + 1}-01`, value }));
    const lines = new Map([['G', at(90, 80, null)], ['I', at(100, 0, 100)]]);
    const made = historiesOfPlan({ outline: plan.outline, calculated: [sum('Both', ['G', 'I']), ratio] } as unknown as StructurePlan, lines);
    expect(made.get('Both')!.map((point) => point.value)).toEqual([190, 80, null]);
    expect(made.get('Yield')!.map((point) => point.value)).toEqual([90, null, null]);
  });
});
