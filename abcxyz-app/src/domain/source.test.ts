import { beforeAll, describe, expect, test } from 'vitest';
import { utils, write } from 'xlsx';
import { amount, changeMapping, fromServer, guessMapping, isComplete, readTable, sameMapping, toServer, uniqueNames, unlinked } from './source';
import type { Table } from './types';
import server from './server-answers.json';

const text = (name: string, content: string | Uint8Array) => new File([content as BlobPart], name);
const book = (name: string, rows: unknown[][]) => {
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, utils.aoa_to_sheet(rows, { cellDates: true, dateNF: 'yyyy-mm' }), 'S');
  return new File([write(workbook, { type: 'array', bookType: 'xlsx' })], name);
};
beforeAll(() => { (globalThis as unknown as { window: object }).window ??= {}; });

describe('reading a file', () => {
  test('takes the first filled row as headers and leaves empty rows out', async () => {
    const table = await readTable(book('a.xlsx', [[], ['Item', 'Unit value', new Date(Date.UTC(2026, 0, 1, 12)), '2026-02'], ['P-1', 2.5, 10, 11], [], ['P-2', 3, 0, 7]]));
    expect(table).toEqual({ headers: ['Item', 'Unit value', '2026-01', '2026-02'], rows: [['P-1', 2.5, 10, 11], ['P-2', 3, 0, 7]] });
  });
  test('a text file keeps its headings and the names of its items', async () => {
    const table = await readTable(text('a.csv', 'SKU,Unit Value,2026-01,Jan 26\n1/2,2,1,1\n007,3.5,10,20\n'));
    expect(table).toEqual({ headers: ['SKU', 'Unit Value', '2026-01', 'Jan 26'], rows: [['1/2', 2, 1, 1], ['007', 3.5, 10, 20]] });
  });
  test('accents are read in both usual encodings', async () => {
    expect((await readTable(text('a.csv', 'Mã hàng,Giá\nỐc vít,3\n'))).headers).toEqual(['Mã hàng', 'Giá']);
    expect((await readTable(text('a.csv', Uint8Array.from('Stückpreis,Menge\n1,2\n', (letter) => letter.charCodeAt(0))))).headers).toEqual(['Stückpreis', 'Menge']);
  });
  test('with semicolons a comma is the decimal sign', async () => {
    const table = await readTable(text('a.csv', 'Artikel;Preis;2026-01;Notiz\nA;3,5;1.200;1,2,3\nB;1.234,50;7,25;x\nC;4;-1,5;\n'));
    expect(table.rows).toEqual([['A', 3.5, 1200, '1,2,3'], ['B', 1234.5, 7.25, 'x'], ['C', 4, -1.5, '']]);
  });
  test('says when there is nothing in it', async () => {
    await expect(readTable(text('a.csv', '\n\n'))).rejects.toThrow('The file is empty.');
    await expect(readTable(text('a.csv', 'SKU,Price\n'))).rejects.toThrow('at least one data row');
  });
  test('every column has a name of its own', () => { expect(uniqueNames(['A', '', 'A', 'A (2)', 'A'])).toEqual(['A', 'Column 2', 'A (2)', 'A (2) (2)', 'A (3)']); });
});

describe('the columns', () => {
  const example: Table = { headers: server.headers, rows: server.rows as Table['rows'] };
  test('are guessed from their names and their numbers', () => {
    expect(guessMapping(example)).toEqual({ sku: 0, cost: 2, data: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] });
    expect(guessMapping({ headers: ['Tháng 1', 'Mã hàng', 'Giá', 'Ghi chú'], rows: [[5, 'A', 2, 'x'], [6, 'B', 3, 'y']] })).toEqual({ sku: 1, cost: 2, data: [0] });
    expect(guessMapping({ headers: ['Name', 'Note'], rows: [['A', 'x']] })).toEqual({ sku: 0, cost: null, data: [] });
  });
  test('have one role each, and the periods follow the file', () => {
    const mapping = { sku: 0, cost: 2, data: [3, 4] };
    expect(changeMapping(mapping, { cost: 3 })).toEqual({ sku: 0, cost: 3, data: [4] });
    expect(changeMapping(mapping, { data: [4, 1, 3, 4] })).toEqual({ sku: 0, cost: 2, data: [1, 3, 4] });
  });
  test('are complete only with an item, a value and a period', () => {
    expect(isComplete({ sku: 0, cost: 1, data: [2] })).toBe(true);
    expect(isComplete({ sku: 0, cost: 0, data: [2] })).toBe(false);
    expect(isComplete({ sku: 0, cost: null, data: [2] })).toBe(false);
    expect(isComplete({ sku: 0, cost: 1, data: [] })).toBe(false);
    expect(isComplete(undefined)).toBe(false);
  });
  test('go to the library and back unchanged', () => {
    const mapping = { sku: 0, cost: 2, data: [3, 5] };
    expect(toServer(mapping)).toEqual({ sku_col: 0, cost_col: 2, data_cols: [3, 5] });
    expect(sameMapping(mapping, fromServer(toServer(mapping)))).toBe(true);
    expect(sameMapping(mapping, { ...mapping, data: [3] })).toBe(false);
    expect(sameMapping(mapping, undefined)).toBe(false);
  });
  test('amounts are read as the server reads them', () => { expect(['1e2', ' 4 pcs', '', null, true, -3, 'x'].map(amount)).toEqual([100, 4, 0, 0, 0, -3, 0]); });
});

describe('a dataset removed from the library', () => {
  const source = { mode: 'custom' as const, fileName: 'parts.xlsx', file: new File([], 'parts.xlsx'), headers: ['SKU'], rows: [['A']], mapping: { sku: 0, cost: null, data: [] }, datasetId: 'one', datasetName: 'Parts', versionId: 'v2', savedVersionId: 'v2', savedMapping: { sku: 0, cost: null, data: [] } };
  test('leaves the data on the page, but no longer as a saved one', () => {
    const left = unlinked(source, 'one');
    expect([left.datasetId, left.datasetName, left.versionId, left.savedVersionId, left.savedMapping]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    expect([left.rows, left.mapping]).toEqual([source.rows, source.mapping]);
  });
  test('changes nothing about other data', () => { expect(unlinked(source, 'two')).toBe(source); expect(unlinked(null, 'one')).toBeNull(); });
});
