import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { read as readWorkbook, utils, write } from 'xlsx';
import { translator } from '../i18n';
import { readForecastWorksheet } from './frequency';
import {
  FORECAST_TEMPLATE_LABELS, appendForecastSourceForm, datasetRequest, forecastDriverCandidates, forecastDriverConfig, forecastDriverDefaultType,
  forecastDriverType, forecastTemplateDrivers, forecastTemplateFormat, forecastUnreadPlanRows, inspectForecastMapping, inspectVerticalForecastSource,
  preparationMapping, readForecastUpload, readVerticalForecastTemplate, suggestForecastMapping, suggestVerticalForecastMapping, verticalForecastPreviewRows,
} from './source';
import { FORECAST_TYPES, FORECAST_TYPE_SETTINGS, templateOf } from './forecastTypes';
import type { Cell, ForecastSource, SourceDrivers } from './types';

const templatePath = (name: string) => fileURLToPath(new URL(`../../../assets/templates/${name}`, import.meta.url));
const template = (name: string) => readFileSync(templatePath(name));

type Layout = Pick<ForecastSource, 'format' | 'headers' | 'rows' | 'mapping'>;

describe('columns of a file', () => {
  const suggest = suggestForecastMapping, inspect = inspectForecastMapping, read = readForecastWorksheet, pivot = inspectVerticalForecastSource;
  const append = appendForecastSourceForm, upload = readForecastUpload, suggestVertical = suggestVerticalForecastMapping, previewRows = verticalForecastPreviewRows;

  test('files that are not about products are read by the names of their columns', () => {
    expect(suggest(['Company', 'Account', 'Jan-25', 'Feb-25'])).toStrictEqual({ sku: 'Account', start: 'Jan-25', end: 'Feb-25' });
    expect(suggest(['Werk', 'Kennzahl', 'Jan-25', 'Feb-25']).sku).toBe('Kennzahl');
    // A name of the older list still comes first, and without any the first column is taken.
    expect(suggest(['Account', 'SKU', 'Jan-25', 'Feb-25']).sku).toBe('SKU');
    expect(suggest(['Part', 'Name', 'Jan-25', 'Feb-25']).sku).toBe('Part');
    const rows = [['North', 'Rent', '2025-01-01', 'x', -5]];
    expect(suggestVertical({ headers: ['Region', 'Konto', 'Datum', 'Text', 'Betrag'], rows })).toStrictEqual({ sku: 'Konto', date: 'Datum', value: 'Betrag' });
    expect(suggestVertical({ headers: ['Đơn vị', 'Khoản', 'Ngày', 'Ghi chú', 'Số tiền'], rows })).toMatchObject({ date: 'Ngày', value: 'Số tiền' });
  });

  test('the supplied template has a valid default mapping for every item and period', () => {
    const workbook = readWorkbook(template('Template-Horizontal-Format.xlsx'), { type: 'buffer', cellNF: true });
    const sheet = read(workbook), data = { ...sheet, mapping: suggest(sheet.headers) };
    expect(data.mapping).toStrictEqual({ sku: 'Item ID', start: 'Jan-21', end: 'Dec-23' });
    expect(inspect(data)).toStrictEqual({ valid: true, count: 36, items: 20, frequency: 'monthly' });
  });

  test('custom file suggestions exclude metadata and preserve leading-zero identifiers', () => {
    const headers = ['Description', 'Item ID', '2026-01-01', '2026-02-01', '2026-03-01', 'Total'];
    const data = { headers, rows: [['Widget', '000123', 0, 12, 13, 25]], mapping: suggest(headers) };
    expect(data.mapping.sku).toBe('Item ID');
    expect(inspect(data)).toStrictEqual({ valid: true, count: 3, items: 1, frequency: 'monthly' });
    data.mapping.end = 'Total';
    expect(inspect(data).valid).toBe(false);
  });

  test('invalid mappings cannot be confirmed', () => {
    const headers = ['Item ID', '2026-01-01', '2026-02-01', '2026-03-01'];
    const data = { headers, rows: [['SKU-1', 1, 2, 3]], mapping: suggest(headers) };
    for (const mapping of [
      { ...data.mapping, sku: '2026-02-01' },
      { ...data.mapping, start: '2026-03-01', end: '2026-01-01' },
      { ...data.mapping, sku: '' },
      { ...data.mapping, start: '' },
    ]) expect(inspect({ ...data, mapping }).valid).toBe(false);
    expect(inspect({ ...data, rows: [] }).valid).toBe(false);
    expect(inspect(null).valid).toBe(false);
    expect(suggest(['Code', 'Description'])).toStrictEqual({ sku: 'Code', start: '', end: '' });
  });

  test('vertical and horizontal templates both validate with the same item and period counts', () => {
    const load = (name: string) => readWorkbook(template(name), { type: 'buffer', cellNF: true });
    for (const format of ['Vertical', 'Horizontal']) {
      const data = upload(load(`Template-${format}-Format.xlsx`));
      expect(inspect(data)).toStrictEqual({ valid: true, count: 36, items: 20, frequency: 'monthly' });
    }
  });

  test('data preview always normalizes horizontal and vertical inputs to observation rows', () => {
    const expected = [
      { unique_id: 'A', ds: '2026-01-01', quantity: 1 },
      { unique_id: 'A', ds: '2026-02-01', quantity: 2 },
      { unique_id: 'B', ds: '2026-01-01', quantity: 3 },
      { unique_id: 'B', ds: '2026-02-01', quantity: 4 },
    ];
    const horizontal: Layout = {
      format: 'horizontal',
      headers: ['SKU', '2026-01-01', '2026-02-01'],
      rows: [['A', 1, 2], ['B', 3, 4]],
      mapping: { sku: 'SKU', start: '2026-01-01', end: '2026-02-01' },
    };
    const vertical: Layout = {
      format: 'vertical',
      headers: ['Quantity', 'SKU', 'Date'],
      rows: [[1, 'A', '2026-01-01'], [2, 'A', '2026-02-01'], [3, 'B', '2026-01-01'], [4, 'B', '2026-02-01']],
      mapping: { sku: 'SKU', date: 'Date', value: 'Quantity' },
    };
    expect(previewRows(horizontal)).toStrictEqual(expected);
    expect(previewRows(vertical)).toStrictEqual(expected);
  });

  test('confirmation sends original vertical file bytes and explicit mappings without pivoting', async () => {
    const bytes = template('Template-Vertical-Format.xlsx');
    const file = new File([bytes], 'Template-Vertical-Format.xlsx');
    const data = { ...upload(readWorkbook(bytes, { type: 'buffer', cellNF: true })), file };
    const form = new FormData();
    append(form, data);
    expect(Buffer.from(await (form.get('file') as File).arrayBuffer()).equals(bytes)).toBe(true);
    expect(form.get('data_format')).toBe('vertical');
    expect(form.get('sku_col_idx')).toBe('0');
    expect(form.get('date_col_idx')).toBe('1');
    expect(form.get('quantity_col_idx')).toBe('2');
    expect(form.has('start_col_idx')).toBe(false);
    expect(data.rows.length).toBe(720);
  });

  test('vertical normalization preserves zeros and rejects duplicates, gaps and invalid values', () => {
    const rows: Cell[][] = [['00123', '2025-01-01', 0], ['00123', '2025-02-01', 2], ['00456', '2025-01-01', 3], ['00456', '2025-02-01', 4]];
    expect(pivot({ rows })).toStrictEqual({ valid: true, count: 2, items: 2, frequency: 'monthly' });
    expect(pivot({ rows: [...rows, rows[0]] })).toBe(null);
    expect(pivot({ rows: rows.slice(1) })).toBe(null);
    expect(pivot({ rows: [['00123', 'bad date', 1]] })).toBe(null);
    expect(pivot({ rows: [['00123', '2025-01-01', '']] })).toBe(null);
  });

  test('custom uploads automatically recognize both supplied Excel formats', () => {
    for (const format of ['Vertical', 'Horizontal']) {
      const data = upload(readWorkbook(template(`Template-${format}-Format.xlsx`), { type: 'buffer', cellNF: true, raw: true }));
      expect(data.format).toBe(format.toLowerCase());
      expect(inspect(data)).toStrictEqual({ valid: true, count: 36, items: 20, frequency: 'monthly' });
    }
  });

  test('vertical CSV detects reordered aliases and sends the original CSV with matching column indices', async () => {
    const csv = 'Description,y,unique_id,ds\nWidget,0,00123,2025-01-01\nWidget,1200.5,00123,2025-02-01\nPart,3,00456,2025-01-01\nPart,4,00456,2025-02-01';
    const data = { ...upload(readWorkbook(csv, { type: 'string', raw: true, cellNF: true })), file: { name: 'sales.csv' } };
    expect(data.format).toBe('vertical');
    expect(data.mapping).toStrictEqual({ sku: 'unique_id', date: 'ds', value: 'y' });
    expect(inspect(data).valid).toBe(true);
    const form = new FormData();
    data.file = new File([csv], 'sales.csv');
    append(form, data);
    expect((form.get('file') as File).name).toBe('sales.csv');
    expect(await (form.get('file') as File).text()).toBe(csv);
    expect(form.get('sku_col_idx')).toBe('2');
    expect(form.get('date_col_idx')).toBe('3');
    expect(form.get('quantity_col_idx')).toBe('1');
  });

  test('horizontal CSV detection takes precedence over metadata named Date', () => {
    const data = upload(readWorkbook('SKU,Date,2025-01-01,2025-02-01\n00123,created,0,2', { type: 'string', raw: true }));
    expect(data.format).toBe('horizontal');
    expect(data.mapping).toStrictEqual({ sku: 'SKU', start: '2025-01-01', end: '2025-02-01' });
    expect(inspect(data).valid).toBe(true);
  });

  test('Excel vertical uploads preserve formatted IDs, raw quantities and hourly dates in both epochs', () => {
    for (const date1904 of [false, true]) {
      const book = utils.book_new();
      book.Workbook = { WBProps: { date1904 } };
      const sheet = utils.aoa_to_sheet([['SKU', 'Date', 'Quantity'], [123, 45000, 1234.567], [123, 45000 + 1 / 24, 0]]);
      for (const address of ['A2', 'A3']) sheet[address].z = '000000';
      for (const address of ['B2', 'B3']) sheet[address].z = 'dd/mm/yyyy';
      for (const address of ['C2', 'C3']) sheet[address].z = '#,##0.00';
      utils.book_append_sheet(book, sheet, 'Data');
      const data = upload(readWorkbook(write(book, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellNF: true }));
      expect(data.format).toBe('vertical');
      expect(inspect(data).frequency).toBe('hourly');
      expect(inspect(data).valid).toBe(true);
      expect(data.rows[0][0]).toBe('000123');
      expect(data.rawRows[0][2]).toBe(1234.567);
    }
  });

  test('date values detect unfamiliar headers and manual mappings control normalization', () => {
    const book = utils.book_new();
    utils.book_append_sheet(book, utils.aoa_to_sheet([['Reference', 'Observation', 'Recorded', 'Adjusted'], ['A', '2025-01-01', 1, 10], ['A', '2025-02-01', 2, 20]]), 'Data');
    const data = upload(book);
    expect(data.format).toBe('vertical');
    expect(inspect({ ...data, mapping: { sku: 'Reference', date: 'Observation', value: 'Adjusted' } }).valid).toBe(true);
    expect(inspect({ ...data, mapping: { sku: 'Reference', date: 'Observation', value: 'Observation' } }).valid).toBe(false);
    const overridden = upload(book, 'horizontal');
    expect(overridden.format).toBe('horizontal');
    expect(overridden.detectedFormat).toBe('vertical');
    expect(inspect(overridden).valid).toBe(false);
    expect(suggestVertical(data).date).toBe('Observation');
  });

  test('vertical custom validation blocks missing, nonnumeric and duplicate observations', () => {
    const csv = 'SKU,Date,Quantity\nA,2025-01-01,0\nA,2025-02-01,2';
    const readCSV = (text: string) => upload(readWorkbook(text, { type: 'string', raw: true }));
    expect(inspect(readCSV(csv)).valid).toBe(true);
    for (const text of [csv.replace(',2', ','), csv.replace(',2', ',unknown'), csv + '\nA,2025-01-01,3', csv + '\nB,2025-01-01,3']) expect(inspect(readCSV(text)).valid).toBe(false);
  });

  test('forecast requests retain preparation rules and saved version identity', () => {
    const data: Omit<ForecastSource, 'file' | 'rows'> & { file: Blob } = {
      file: new Blob(['original']), format: 'vertical', headers: ['ID', 'Date', 'Quantity'], mapping: { sku: 'ID', date: 'Date', value: 'Quantity' },
      preparation: { method: 'forward', frequency: 'monthly' }, versionId: 'version-1',
    };
    const form = new FormData(); append(form, data);
    expect(form.get('preparation')).toBe(JSON.stringify(data.preparation));
    expect(form.get('dataset_version_id')).toBe('version-1');
  });

  test('cells shown as dates keep the number of the file', () => {
    const sheet = utils.aoa_to_sheet([['SKU', 'Date', 'Quantity'], ['A', 45000, 45000], ['A', 45001, 45001.5]]);
    for (const address of ['B2', 'B3', 'C2', 'C3']) sheet[address].z = 'yyyy-mm-dd';
    const book = utils.book_new();
    utils.book_append_sheet(book, sheet, 'Data');
    const data = upload(readWorkbook(write(book, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: false, cellNF: true, raw: true }));
    expect(data.rows[0]).toStrictEqual(['A', '2023-03-15', '2023-03-15']);
    expect(data.rawRows).toStrictEqual([['A', 45000, 45000], ['A', 45001, 45001.5]]);
    expect(inspect(data)).toStrictEqual({ valid: true, count: 2, items: 1, frequency: 'daily' });
  });

  test('the vertical template reads as rows of item, date and quantity', () => {
    const { headers, rows } = readVerticalForecastTemplate(readWorkbook(template('Template-Vertical-Format.xlsx'), { type: 'buffer', cellNF: true }));
    expect(headers).toStrictEqual(['Item ID', 'Date', 'Quantity']);
    expect(rows.length).toBe(720);
    expect(rows.every(([id, date]) => id !== '' && /^\d{4}-\d{2}-\d{2}$/.test(date))).toBe(true);
    expect(() => readVerticalForecastTemplate(readWorkbook('A,B\n1,2', { type: 'string' }))).toThrow('Expected Item ID, Date and Quantity columns.');
  });
});

describe('requests', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  test('a refused request becomes an error with the reason of the server', async () => {
    const calls: unknown[][] = [];
    const answers = [new Response('{}'), new Response('{"detail":"Dataset not found."}', { status: 404 }), new Response('<html>', { status: 502 })];
    vi.stubGlobal('fetch', async (...args: unknown[]) => { calls.push(args); return answers.shift(); });
    expect((await datasetRequest('/api', '/datasets')).ok).toBe(true);
    await expect(datasetRequest('/api', '/datasets/1', { method: 'DELETE' })).rejects.toThrow('Dataset not found.');
    await expect(datasetRequest('/api', '/datasets')).rejects.toThrow('Could not complete this request.');
    expect(calls.slice(0, 2)).toStrictEqual([['/api/datasets', {}], ['/api/datasets/1', { method: 'DELETE' }]]);
  });
});

describe('templates', () => {
  test('sales keeps its three templates, in the order of the format list, with the groups after them', () => {
    expect(FORECAST_TYPE_SETTINGS.sales.templates.map(({ id, file }) => ({ id, file }))).toStrictEqual([
      { id: 'vertical', file: 'Template-Vertical-Format.xlsx' }, { id: 'drivers', file: 'Template-Vertical-Drivers.xlsx' }, { id: 'horizontal', file: 'Template-Horizontal-Format.xlsx' },
      { id: 'groups', file: 'Template-Sales-Groups.xlsx' },
    ]);
  });

  test('every type has its own files, and each is read with the right columns and no gap', () => {
    const names = { sales: 'Item ID', production: 'Measure', finance: 'Account', other: 'Line' };
    for (const type of FORECAST_TYPES) for (const { id, file } of FORECAST_TYPE_SETTINGS[type].templates) {
      expect(existsSync(templatePath(file)), file).toBeTruthy();
      const data = readForecastUpload(readWorkbook(template(file), { type: 'buffer', cellDates: false, cellNF: true, raw: true }));
      expect(data.format, file).toBe(forecastTemplateFormat(id));
      expect(data.mapping.sku, file).toBe(type === 'sales' && id === 'groups' ? 'Product' : names[type]);
      if (id === 'drivers') expect(forecastTemplateDrivers(data)?.columns.length, file).toBe(2);
      else expect(inspectForecastMapping(data), file).toMatchObject({ valid: true, frequency: 'monthly' });
      // Every label is in the three languages.
      for (const lang of ['en', 'vi', 'de'] as const) expect(translator(lang, type)(FORECAST_TEMPLATE_LABELS[id])).not.toBe(FORECAST_TEMPLATE_LABELS[id]);
    }
  });

  test('a layout a type has no sample for falls back to its first one', () => {
    expect(templateOf('other', 'drivers').id).toBe('horizontal');
    expect(templateOf('finance', 'drivers').file).toBe('Template-Finance-Drivers.xlsx');
    expect(templateOf('sales').id).toBe('vertical');
  });

  test('the data window offers the template with drivers in every language', () => {
    for (const lang of ['en', 'vi', 'de'] as const) expect(translator(lang)('mapping.template_drivers_note')).not.toBe('mapping.template_drivers_note');
    const backendCopy = fileURLToPath(new URL(`../../../../backend/forecasting/templates/${templateOf('sales', 'drivers').file}`, import.meta.url));
    if (existsSync(backendCopy)) expect(readFileSync(backendCopy).equals(template(templateOf('sales', 'drivers').file))).toBeTruthy();
  });
});

describe('drivers of a file', () => {
  const candidates = forecastDriverCandidates, config = forecastDriverConfig, unread = forecastUnreadPlanRows, append = appendForecastSourceForm;
  const upload = readForecastUpload, previewRows = verticalForecastPreviewRows, forPreview = preparationMapping;
  const templateFiles = { drivers: templateOf('sales', 'drivers').file, vertical: templateOf('sales', 'vertical').file }, templateFormat = forecastTemplateFormat, templateDrivers = forecastTemplateDrivers;
  // Two items, three months of sales and two planned months each.
  const CSV = ['Item ID,Date,Quantity,Promotion,Price,Region,Note',
    'A,2026-01-01,10,0,9.5,1,first', 'A,2026-02-01,14,1,9.5,1,', 'A,2026-03-01,11,,9.9,1,', 'A,2026-04-01,,1,9.9,1,', 'A,2026-05-01,,,9.9,1,',
    'B,2026-01-01,20,0,4,2,', 'B,2026-02-01,26,1,4,2,', 'B,2026-03-01,21,0,4.2,2,', 'B,2026-04-01,,1,4.2,2,', 'B,2026-05-01,,0,4.2,2,'].join('\n');
  const read = (text = CSV) => upload(readWorkbook(new TextEncoder().encode(text), { type: 'array', cellDates: false, cellNF: true, raw: true }));
  const form = () => {
    const fields: Record<string, unknown> & { drivers?: string } = {};
    return { fields, append: (key: string, value: unknown) => { fields[key] = value; } };
  };

  test('the numeric columns that are not mapped can be drivers, and 0/1 columns can be events', () => {
    const data = read();
    expect(data.format).toBe('vertical');
    expect(data.mapping).toStrictEqual({ sku: 'Item ID', date: 'Date', value: 'Quantity' });
    expect(candidates(data)).toStrictEqual([
      { header: 'Promotion', column: 3, binary: true, amount: true, zeroShare: 4 / 6 }, { header: 'Price', column: 4, binary: false, amount: false, zeroShare: 0 },
      { header: 'Region', column: 5, binary: false, amount: false, zeroShare: 0 }]);
    // Text is no driver; neither is a column without a value, nor one that is mapped.
    expect(!candidates(data).some((candidate) => candidate.header === 'Note')).toBeTruthy();
    expect(candidates({ ...data, mapping: { ...data.mapping, value: 'Price' } }).map((candidate) => candidate.header)).toStrictEqual(['Quantity', 'Promotion', 'Region']);
    expect(candidates({ ...data, format: 'horizontal' })).toStrictEqual([]);
    expect(candidates(null)).toStrictEqual([]);
  });

  test('a date column is not offered as a driver', () => {
    const sheet = utils.aoa_to_sheet([['Item ID', 'Date', 'Quantity', 'Delivered', 'Promotion'],
    ['A', new Date(Date.UTC(2026, 0, 1)), 10, new Date(Date.UTC(2026, 0, 9)), 1], ['A', new Date(Date.UTC(2026, 1, 1)), 12, new Date(Date.UTC(2026, 1, 9)), 0]], { cellDates: false });
    for (const cell of ['B2', 'B3', 'D2', 'D3']) sheet[cell].z = 'yyyy-mm-dd';
    const book = utils.book_new();
    utils.book_append_sheet(book, sheet, 'Data');
    const data = upload(readWorkbook(write(book, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: false, cellNF: true, raw: true }));
    expect(candidates(data).map((candidate) => candidate.header)).toStrictEqual(['Promotion']);
  });

  test('the request names drivers by their position in the file', () => {
    const data = read();
    expect(config(data)).toBe(null);
    expect(config({ ...data, drivers: { columns: [], scale: 'percent' } })).toBe(null);
    const drivers: SourceDrivers = { scale: 'percent', columns: [{ header: 'Promotion', type: 'event' }, { header: 'Price', type: 'level', direction: 'lowers' }] };
    const expected = { scale: 'percent', columns: [{ column: 3, type: 'event' }, { column: 4, type: 'level', direction: 'lowers' }] };
    expect(config({ ...data, drivers })).toStrictEqual(expected);
    // A column that is mapped, or no longer in the file, is left out; so are drivers of a horizontal file.
    expect(config({ ...data, mapping: { ...data.mapping, value: 'Price' }, drivers })!.columns).toStrictEqual([{ column: 3, type: 'event' }]);
    expect(config({ ...data, drivers: { columns: [{ header: 'Gone', type: 'level' }, { header: 'Region' }] } })).toStrictEqual({ scale: 'units', columns: [{ column: 5, type: 'level' }] });
    expect(config({ ...data, format: 'horizontal', drivers })).toBe(null);

    const run = form();
    append(run, { ...data, file: 'file', drivers });
    expect(JSON.parse(run.fields.drivers!)).toStrictEqual(expected);
    expect(run.fields.quantity_col_idx).toBe(2);
    const plain = form();
    append(plain, { ...data, file: 'file' });
    expect(!('drivers' in plain.fields)).toBeTruthy();
    // The preview and a saved dataset read the file the same way.
    expect(forPreview({ ...data, drivers })).toStrictEqual({ data_format: 'vertical', sku_col_idx: 0, date_col_idx: 1, quantity_col_idx: 2, drivers: expected });
    expect(!('drivers' in forPreview(data))).toBeTruthy();
  });

  test('rows with a driver value and no quantity are counted as possible plans', () => {
    const data = read();
    expect(unread(data, candidates(data))).toBe(4);
    expect(unread(data, [])).toBe(0);
    expect(unread(read(CSV.replace(/,,/g, ',5,')), candidates(data))).toBe(0);
  });

  test('the preview shows the driver values beside each row once they are used', () => {
    const data = read();
    expect(previewRows(data)[3]).toStrictEqual({ unique_id: 'A', ds: '2026-04-01', quantity: '' });
    const rows = previewRows({ ...data, drivers: { columns: [{ header: 'Promotion', type: 'event' }, { header: 'Price', type: 'level' }] } });
    expect(rows[1]).toStrictEqual({ unique_id: 'A', ds: '2026-02-01', quantity: '14', drivers: ['1', '9.5'] });
    expect(rows[3]).toStrictEqual({ unique_id: 'A', ds: '2026-04-01', quantity: '', drivers: ['1', '9.9'] });
  });

  test('the template with drivers opens with its promotion and price columns already chosen', async () => {
    expect(templateFiles.drivers).toBe('Template-Vertical-Drivers.xlsx');
    expect(templateFormat('drivers')).toBe('vertical');
    expect(templateFormat('horizontal')).toBe('horizontal');
    const bytes = template(templateFiles.drivers);
    const data: Omit<ForecastSource, 'file'> = upload(readWorkbook(bytes, { type: 'buffer', cellDates: false, cellNF: true, raw: true }), templateFormat('drivers'));
    expect(data.format).toBe('vertical');
    expect(data.headers).toStrictEqual(['Item ID', 'Date', 'Quantity', 'Promotion', 'Price']);
    expect(data.mapping).toStrictEqual({ sku: 'Item ID', date: 'Date', value: 'Quantity' });
    data.drivers = templateDrivers(data);
    expect(data.drivers).toStrictEqual({ columns: [{ header: 'Promotion', type: 'event' }, { header: 'Price', type: 'level' }], scale: 'units' });
    // Six items, 36 months of history and six planned months each.
    expect(data.rows.length).toBe(6 * 42);
    expect(unread(data, candidates(data))).toBe(6 * 6);
    const sent = form();
    append(sent, { ...data, file: new File([bytes], templateFiles.drivers) });
    expect(JSON.parse(sent.fields.drivers!)).toStrictEqual({ columns: [{ column: 3, type: 'event' }, { column: 4, type: 'level' }], scale: 'units' });
    // A template without other numeric columns chooses nothing.
    const plain = upload(readWorkbook(template(templateFiles.vertical), { type: 'buffer', cellDates: false, cellNF: true, raw: true }), 'vertical');
    expect(templateDrivers(plain)).toBe(undefined);
  });
});

describe('drivers that are amounts', () => {
  const candidates = forecastDriverCandidates, defaultType = forecastDriverDefaultType, type = forecastDriverType, config = forecastDriverConfig, templateDrivers = forecastTemplateDrivers;
  const read = (text: string) => readForecastUpload(readWorkbook(new TextEncoder().encode(text), { type: 'array', cellDates: false, cellNF: true, raw: true }));
  // Spend is 0 or empty in most months; the price never is; the discount is negative once.
  const CSV = ['Item ID,Date,Quantity,Spend,Price,Discount,Ads',
    'A,2026-01-01,10,0,9.5,0,2', 'A,2026-02-01,14,1000,9.5,-5,3', 'A,2026-03-01,11,,9.9,0,2', 'A,2026-04-01,12,0,9.9,0,0',
    'A,2026-05-01,,2000,9.9,0,', 'A,2026-06-01,,,9.9,,'].join('\n');

  test('a column with periods at 0 can be an amount and starts as one when many are 0', () => {
    const byName = Object.fromEntries(candidates(read(CSV)).map((candidate) => [candidate.header, candidate]));
    // Spend: 0, 1000, empty, 0 in the history: three of four at 0. The plan rows do not count.
    expect(byName.Spend).toStrictEqual({ header: 'Spend', column: 3, binary: false, amount: true, zeroShare: 0.75 });
    expect(defaultType(byName.Spend)).toBe('amount');
    // A price is never 0: no amount.
    expect(byName.Price.amount).toBe(false);
    expect(defaultType(byName.Price)).toBe('level');
    // A negative value is no amount.
    expect(byName.Discount.amount).toBe(false);
    expect(defaultType(byName.Discount)).toBe('level');
    // One month of four at 0 is enough to allow an amount, and exactly a quarter starts as one.
    expect(byName.Ads.amount).toBe(true);
    expect(byName.Ads.zeroShare).toBe(0.25);
    expect(defaultType(byName.Ads)).toBe('amount');
    expect(defaultType({ ...byName.Ads, zeroShare: 0.2 })).toBe('level');
    // A 0/1 column stays an event.
    expect(defaultType({ binary: true, amount: true, zeroShare: 0.9 })).toBe('event');
  });

  test('the request carries the amount type and an unknown type is a level', () => {
    const data = read(CSV);
    expect(config({ ...data, drivers: { columns: [{ header: 'Spend', type: 'amount' }, { header: 'Price', type: 'odd' as 'level' }] } })).toStrictEqual({ scale: 'units', columns: [{ column: 3, type: 'amount' }, { column: 4, type: 'level' }] });
    expect(type('amount')).toBe('amount');
    expect(type(undefined)).toBe('level');
    expect(templateDrivers(data)!.columns.map((column) => column.type)).toStrictEqual(['amount', 'level', 'level', 'amount']);
  });
});
