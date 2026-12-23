// The input: the first sheet of a file, and which of its columns are the item, its unit value and the demand per period.
import { read, utils, type WorkBook } from 'xlsx';
import type { CellValue, Mapping, ServerMapping, Source, Table } from './types';

export const cellText = (value: unknown) => (value == null ? '' : String(value).trim());
export const isNumber = (value: unknown) => value !== '' && value != null && typeof value !== 'boolean' && Number.isFinite(Number(value));

export const EMPTY_FILE = 'The file is empty.';
export const NO_ROWS = 'The file needs a header row and at least one data row.';

/** Every column gets a name of its own, so a column chosen by name is always the right one. */
export function uniqueNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name, index) => {
    const base = name || `Column ${index + 1}`;
    let unique = base;
    for (let count = 2; used.has(unique); count++) unique = `${base} (${count})`;
    used.add(unique);
    return unique;
  });
}

const COMMA_NUMBER = /^[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/;
/** Files with semicolons write decimals with a comma: 3,5 or 1.234,50. Such a column is read as numbers, not as text. */
function commaColumns(shown: string[][]): Set<number> {
  const width = Math.max(0, ...shown.map((row) => row.length));
  return new Set(Array.from({ length: width }, (_, index) => index).filter((index) => {
    const texts = shown.map((row) => cellText(row[index])).filter(Boolean);
    return texts.some((text) => text.includes(',')) && texts.every((text) => COMMA_NUMBER.test(text));
  }));
}

/** The first sheet: headers as the sheet shows them (a month stays readable), values as they are for the arithmetic. */
export function tableOf(workbook: WorkBook, text?: string): Table {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const shown = utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '' });
  const raw = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  const first = shown.findIndex((row) => row.some((value) => cellText(value)));
  if (first < 0) throw new Error(EMPTY_FILE);
  const firstLine = text?.split(/\r?\n/).find((line) => line.trim()) ?? '';
  const commas = firstLine.split(';').length > firstLine.split(',').length ? commaColumns(shown.slice(first + 1)) : new Set<number>();
  const value = (cell: unknown, seen: string, index: number): CellValue => {
    if (commas.has(index) && cellText(seen)) return Number(seen.trim().replaceAll('.', '').replace(',', '.'));
    // An item called 1/2 or 007 in a text file is a name, not a date or a seven.
    if (cell instanceof Date || (text != null && /^0\d+$/.test(cellText(seen)))) return seen;
    return cell as CellValue;
  };
  const rows = raw.slice(first + 1)
    .map((row, index) => row.map((cell, column) => value(cell, shown[first + 1 + index]?.[column] ?? '', column)))
    .filter((row) => row.some((cell) => cellText(cell)));
  if (!rows.length) throw new Error(NO_ROWS);
  return { headers: uniqueNames(shown[first].map(cellText)), rows };
}

/** Text files are UTF-8, or else in the older western encoding, as on the server. */
function decode(content: ArrayBuffer): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(content); } catch { return new TextDecoder('windows-1252').decode(content); }
}

export async function readTable(file: File): Promise<Table> {
  window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.csv'] });
  const content = await file.arrayBuffer();
  const text = /\.csv$/i.test(file.name) ? decode(content) : undefined;
  const workbook = text == null ? read(content, { type: 'array', cellDates: true }) : read(text, { type: 'string', cellDates: true });
  window.OperartisSecurity?.validateWorkbook(workbook);
  return tableOf(workbook, text);
}

/** Whether a column holds numbers: at least four in five of the first 200 rows. */
export function isNumberColumn({ rows }: Pick<Table, 'rows'>, index: number): boolean {
  const sample = rows.slice(0, 200);
  return sample.length > 0 && sample.filter((row) => isNumber(row[index])).length / sample.length >= 0.8;
}

const ITEM_NAMES = /sku|item|product|part|article|artikel|code|mã|(^|[^a-z])id([^a-z]|$)/i;
const VALUE_NAMES = /cost|price|value|unit|eur|usd|vnd|giá|preis|wert|kosten/i;

/** A first guess: the item and the unit value by their names, the periods as the other number columns. */
export function guessMapping(table: Table): Mapping {
  const { headers } = table;
  const numeric = (index: number) => isNumberColumn(table, index);
  const sku = Math.max(0, headers.findIndex((header) => ITEM_NAMES.test(header)));
  let cost = headers.findIndex((header, index) => index !== sku && VALUE_NAMES.test(header) && numeric(index));
  if (cost < 0) cost = headers.findIndex((_, index) => index !== sku && numeric(index));
  return { sku, cost: cost < 0 ? null : cost, data: numberColumns(table, { sku, cost: cost < 0 ? null : cost }) };
}

/** All number columns that are not the item or the unit value. */
export const numberColumns = (table: Table, { sku, cost }: Pick<Mapping, 'sku' | 'cost'>) => table.headers.map((_, index) => index).filter((index) => index !== sku && index !== cost && isNumberColumn(table, index));

/** A change of columns: the periods keep the order of the file, and a column has one role only. */
export function changeMapping(mapping: Mapping, change: Partial<Mapping>): Mapping {
  const next = { ...mapping, ...change };
  return { ...next, data: [...new Set(next.data)].filter((index) => index !== next.sku && index !== next.cost).sort((one, two) => one - two) };
}
export const isComplete = (mapping: Mapping | undefined): mapping is Mapping & { sku: number; cost: number } => !!mapping && mapping.sku != null && mapping.cost != null && mapping.sku !== mapping.cost && mapping.data.length > 0;

export const sameMapping = (one?: Mapping, two?: Mapping) => !!one && !!two && one.sku === two.sku && one.cost === two.cost && one.data.length === two.data.length && one.data.every((value, index) => value === two.data[index]);
export const toServer = (mapping: Mapping): ServerMapping => ({ sku_col: mapping.sku, cost_col: mapping.cost, data_cols: mapping.data });
export const fromServer = (saved: ServerMapping): Mapping => ({ sku: saved.sku_col, cost: saved.cost_col, data: [...saved.data_cols] });

/** A number as the server reads it: the digits at the start of the cell, otherwise nothing. */
export const amount = (value: unknown) => { const number = typeof value === 'boolean' ? NaN : parseFloat(String(value ?? '')); return Number.isFinite(number) ? number : 0; };

/** The same data without its place in the library, once the dataset there has been removed. */
export const unlinked = <T extends Source | null | undefined>(source: T, id: string): T =>
  (source?.datasetId === id ? { ...source, datasetId: undefined, datasetName: undefined, versionId: undefined, savedVersionId: undefined, savedMapping: undefined } : source);
