// The uploaded file: reading it, proposing which column is what, checking the
// choice, the drivers in it, and the form fields the server takes.
import { SSF, utils, type WorkBook, type WorkSheet } from 'xlsx';
import { inferFrequencyFromHeaders, parseForecastHeaderDate, readForecastWorksheet } from './frequency';
import { readResponseError } from './jobs';
import type {
  Cell, ColumnMapping, DataFormat, DriverCandidate, DriverConfig, DriverType, ForecastSource, MappingCheck, Preparation,
  PreparationMapping, PreparationMethod, SheetData, SourceDrivers, SourceRecord, TemplateId,
} from './types';
import { readStructureSheet } from './statement';
import { linesOfSource, NO_STRUCTURE, structureConfig } from './structure';
import type { TextKey } from '../i18n';

type HorizontalMapping = Required<Pick<ColumnMapping, 'sku' | 'start' | 'end'>>;
type VerticalMapping = Required<Pick<ColumnMapping, 'sku' | 'date' | 'value'>>;
type Maybe<T> = T | null | undefined;

// Column names of files that are not about products. They are looked at only where no name of the older lists fits.
const plainName = (header: string) => header.normalize('NFC').toLowerCase().replace(/[_\s-]+/g, ' ').trim();
const LINE_NAMES = /^(account|account name|gl account|measure|kpi|metric|konto|kontobezeichnung|kennzahl|artikel|produkt|tài khoản|chỉ tiêu|chỉ số|sản phẩm|mã hàng|mặt hàng)$/;
const VALUE_NAMES = /^(actual|actuals|net amount|balance|total|betrag|wert|ist|menge|saldo|umsatz|số tiền|giá trị|thực tế|số lượng|doanh số|số dư)$/;

export const suggestForecastMapping = (headers: string[]): HorizontalMapping => {
  const dates = headers.map((h, i) => (Number.isFinite(parseForecastHeaderDate(h)) ? i : -1)).filter((i) => i >= 0);
  const ids = headers.flatMap((h, i) => (!dates.includes(i) && /sku|item|product|(^|[_\s])id($|[_\s])/i.test(h) ? [i] : []));
  // "Product group" names many products: it is the line only where nothing else could be.
  const idIndex = ids.find((i) => !/group|category|family|gruppe|kategorie/i.test(headers[i])) ?? ids[0] ?? -1;
  const lineIndex = headers.findIndex((h, i) => !dates.includes(i) && LINE_NAMES.test(plainName(h)));
  const fallback = headers.findIndex((_, i) => !dates.includes(i));
  return { sku: headers[idIndex >= 0 ? idIndex : lineIndex >= 0 ? lineIndex : fallback] || '', start: headers[dates[0]] || '', end: headers[dates[dates.length - 1]] || '' };
};

// --- Templates ---

// Each forecast type has its own sample files, see forecastTypes.ts; what a layout is called is the same for all.
export const FORECAST_TEMPLATE_LABELS: Record<TemplateId, TextKey> = {
  vertical: 'mapping.vertical_format', drivers: 'mapping.drivers_format', horizontal: 'mapping.horizontal_format', groups: 'mapping.groups_format', statement: 'mapping.statement_format',
};
// The template with drivers is a vertical file whose driver columns are already chosen; the ones with groups and with a P&L are horizontal.
export const forecastTemplateFormat = (template: TemplateId): DataFormat => (template === 'drivers' ? 'vertical' : template === 'groups' || template === 'statement' ? 'horizontal' : template);
export const forecastTemplateDrivers = (source: Maybe<DriverSource>): SourceDrivers | undefined => {
  const columns = forecastDriverCandidates(source).slice(0, MAX_FORECAST_DRIVERS)
    .map((item) => ({ header: item.header, type: forecastDriverDefaultType(item) }));
  return columns.length ? { columns, scale: 'units' } : undefined;
};

// --- Reading a file ---

// The cells as the file stores them. sheet_to_json gives date cells as Date objects in the
// browser's timezone (since xlsx 0.20); the page works with the number underneath.
const storedRows = (sheet: WorkSheet): Cell[][] => {
  const { s: first } = utils.decode_range(sheet['!ref'] || 'A1');
  return utils.sheet_to_json<Array<Cell | Date>>(sheet, { header: 1, raw: true, defval: '' }).map((row, r) => (
    row.map((value, c): Cell => (value instanceof Date ? sheet[utils.encode_cell({ r: first.r + r, c: first.c + c })].v : value))
  ));
};

/** An Excel date number as ISO text; '' when it is no date. */
export const forecastSerialDate = (value: number, date1904 = false): string => {
  const parts = SSF.parse_date_code(value, { date1904 });
  return parts ? new Date(Date.UTC(parts.y, parts.m - 1, parts.d, parts.H, parts.M, parts.S, Math.round((parts.u || 0) * 1000))).toISOString().replace(/T00:00:00\.000Z$/, '') : '';
};

export const suggestVerticalForecastMapping = ({ headers, rows }: Pick<SheetData, 'headers' | 'rows'>): VerticalMapping => {
  const names = headers.map(plainName);
  const sample = rows.slice(0, 200);
  const known = names.findIndex((name) => /^(unique id|item id|product id|sku|sku id|item|product|id|code|item code|product code)$/.test(name));
  const namedId = known >= 0 ? known : names.findIndex((name) => LINE_NAMES.test(name));
  let date = names.findIndex((name) => /^(date|ds|period|time|timestamp|month|year|sales date|order date)$/.test(name));
  if (date < 0) date = headers.findIndex((_, col) => col !== namedId && sample.length > 0 && sample.filter((row) => {
    const text = String(row[col] ?? '').trim();
    return !/^\d+$/.test(text) && Number.isFinite(parseForecastHeaderDate(text));
  }).length / sample.length >= 0.8);
  let value = names.findIndex((name, col) => col !== date && /^(quantity|qty|value|y|sales|demand|units|volume|amount|sales quantity|sales qty)$/.test(name));
  if (value < 0) value = names.findIndex((name, col) => col !== date && col !== namedId && VALUE_NAMES.test(name));
  const sku = namedId >= 0 ? namedId : headers.findIndex((_, col) => col !== date && col !== value);
  if (value < 0) value = headers.findIndex((_, col) => col !== date && col !== sku && sample.length > 0 && sample.every((row) => String(row[col] ?? '').trim() !== '' && Number.isFinite(Number(row[col]))));
  return { sku: headers[sku] || '', date: headers[date] || '', value: headers[value] || '' };
};

/** Everything read from an upload; the page adds the file itself. */
export type UploadedSheet = Required<SheetData> & { format: DataFormat; detectedFormat: DataFormat; mapping: ColumnMapping } & Pick<ForecastSource, 'structure' | 'structureSheet'>;

/** The first sheet, and the P&L in a sheet "Structure", of a workbook read with { cellDates: false, cellNF: true, raw: true }. */
export const readForecastUpload = (workbook: WorkBook, requestedFormat?: DataFormat | null): UploadedSheet => {
  const horizontal = readForecastWorksheet(workbook);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const raw = storedRows(sheet);
  const range = utils.decode_range(sheet['!ref'] || 'A1');
  const date1904 = !!workbook.Workbook?.WBProps?.date1904;
  const rawRows: Cell[][] = [];
  const rows = horizontal.rows.flatMap((row, index): Cell[][] => {
    const values = raw[index + 1] || [];
    if (!values.some((value) => String(value ?? '').trim() !== '')) return [];
    rawRows.push(values);
    return [horizontal.headers.map((_, col): Cell => {
      const cell = sheet[utils.encode_cell({ r: range.s.r + index + 1, c: range.s.c + col })];
      return cell?.t === 'n' && cell.z && SSF.is_date(cell.z) ? forecastSerialDate(cell.v, date1904) : (row[col] ?? '');
    })];
  });
  const data = { headers: horizontal.headers, rows, rawRows, date1904 };
  const verticalMapping = suggestVerticalForecastMapping(data);
  const dateHeaders = data.headers.filter((header) => Number.isFinite(parseForecastHeaderDate(header)));
  const detectedFormat = dateHeaders.length >= 2 ? 'horizontal' : verticalMapping.date ? 'vertical' : 'horizontal';
  const format = requestedFormat || detectedFormat;
  const upload: UploadedSheet = { ...data, format, detectedFormat, mapping: format === 'vertical' ? verticalMapping : suggestForecastMapping(data.headers) };
  const described = readStructureSheet(workbook, [...linesOfSource(upload)]);
  if (!described) return upload;
  const { statement, ratios, unknown } = described;
  return { ...upload, structureSheet: { unknown }, ...(statement || ratios.length ? { structure: { ...NO_STRUCTURE, ratios, statement } } : {}) };
};

/** The vertical template as rows of item, ISO date and quantity. */
export const readVerticalForecastTemplate = (workbook: WorkBook): { headers: string[]; rows: Array<[string, string, Cell]> } => {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const raw = storedRows(sheet);
  const formatted = utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: false, defval: '' });
  const headers = (raw[0] || []).map(String);
  if (headers.length !== 3 || headers[0] !== 'Item ID' || headers[1] !== 'Date' || headers[2] !== 'Quantity') throw new Error('Expected Item ID, Date and Quantity columns.');
  const rows = raw.slice(1).map((row, i): [string, string, Cell] | null => {
    if (!row.some((value) => value !== '')) return null;
    let date = row[1];
    if (typeof date === 'number') {
      const parts = SSF.parse_date_code(date, { date1904: !!workbook.Workbook?.WBProps?.date1904 });
      date = parts ? new Date(Date.UTC(parts.y, parts.m - 1, parts.d, parts.H, parts.M, parts.S)).toISOString().replace(/T00:00:00\.000Z$/, '') : '';
    }
    return [String(formatted[i + 1]?.[0] ?? row[0]), String(date), row[2]];
  }).filter((row) => row !== null);
  return { headers, rows };
};

// --- Checking the choice of columns ---

/** What the checks need of a source. */
type TableSource = Partial<Pick<ForecastSource, 'format' | 'mapping' | 'drivers' | 'headers' | 'rawRows' | 'date1904'>> & Pick<SheetData, 'rows'>;

// Preview validation only. Original files and mappings go to the backend,
// which owns canonical normalization and authoritative validation.
export const inspectVerticalForecastSource = (source: TableSource): MappingCheck | null => {
  const headers = source.headers || ['Item ID', 'Date', 'Quantity'];
  const mapping: ColumnMapping = source.mapping || { sku: headers[0], date: headers[1], value: headers[2] };
  const indices = (['sku', 'date', 'value'] as const).map((key) => headers.indexOf(mapping[key] as string));
  if (indices.some((index) => index < 0) || new Set(indices).size !== 3 || new Set(headers).size !== headers.length) return null;
  const [idIndex, dateIndex, valueIndex] = indices;
  const items = new Map<string, Map<string, number>>(), dates = new Set<string>();
  for (const [index, row] of source.rows.entries()) {
    const rawId = row[idIndex];
    let rawDate = row[dateIndex];
    const rawValues = source.rawRows?.[index] || row;
    const rawDateValue = rawValues[dateIndex];
    if (typeof rawDateValue === 'number' && !Number.isFinite(parseForecastHeaderDate(rawDate))) rawDate = forecastSerialDate(rawDateValue, source.date1904);
    const rawQuantity = rawValues[valueIndex];
    const quantity = typeof rawQuantity === 'number' ? rawQuantity : typeof rawQuantity === 'string' && rawQuantity.trim() !== '' ? Number(rawQuantity) : NaN;
    const id = String(rawId ?? '').trim();
    const time = parseForecastHeaderDate(rawDate);
    if (!id || !Number.isFinite(time) || typeof quantity !== 'number' || !Number.isFinite(quantity)) return null;
    const date = new Date(time).toISOString().replace(/T00:00:00\.000Z$/, '');
    if (!items.has(id)) items.set(id, new Map());
    const series = items.get(id)!;
    if (series.has(date)) return null;
    series.set(date, quantity);
    dates.add(date);
  }
  const periods = Array.from(dates).sort();
  if (!items.size || inferFrequencyFromHeaders(periods) === 'unsupported' || Array.from(items.values()).some((series) => series.size !== periods.length)) return null;
  return { valid: true, count: periods.length, items: items.size, frequency: inferFrequencyFromHeaders(periods) };
};

/** Where the form fields go: a FormData. */
interface FormTarget {
  append(name: string, value: unknown): void;
}
/** The fields of a forecast request that say what file it is and how to read it. */
export const appendForecastSourceForm = (
  form: FormTarget,
  source: Pick<ForecastSource, 'headers' | 'mapping'> & { file: unknown; format?: DataFormat; preparation?: Preparation; drivers?: SourceDrivers; versionId?: string | null } & Partial<Pick<ForecastSource, 'structure'>>,
): void => {
  const { file, headers, mapping } = source;
  form.append('file', file);
  form.append('data_format', source.format || 'horizontal');
  if (source.preparation) form.append('preparation', JSON.stringify(source.preparation));
  if (source.versionId) form.append('dataset_version_id', source.versionId);
  const drivers = forecastDriverConfig(source);
  if (drivers) form.append('drivers', JSON.stringify(drivers));
  const structure = structureConfig(source);
  if (structure) form.append('structure', JSON.stringify(structure));
  form.append('sku_col_idx', headers.indexOf(mapping.sku));
  if (source.format === 'vertical') {
    form.append('date_col_idx', headers.indexOf(mapping.date as string));
    form.append('quantity_col_idx', headers.indexOf(mapping.value as string));
  } else {
    form.append('start_col_idx', headers.indexOf(mapping.start as string));
    form.append('end_col_idx', headers.indexOf(mapping.end as string));
  }
};

export const inspectForecastMapping = (source: Maybe<TableSource & Pick<ForecastSource, 'headers' | 'mapping'>>): MappingCheck => {
  if (!source) return { valid: false, count: 0, items: 0 };
  if (source.format === 'vertical') {
    return inspectVerticalForecastSource(source) || { valid: false, count: 0, items: 0 };
  }
  const { headers, rows, mapping } = source;
  const sku = headers.indexOf(mapping.sku), start = headers.indexOf(mapping.start as string), end = headers.indexOf(mapping.end as string);
  const count = start >= 0 && end >= start ? end - start + 1 : 0;
  const items = new Set(rows.map((row) => String(row[sku] ?? '').trim()).filter(Boolean)).size;
  const frequency = inferFrequencyFromHeaders(count ? headers.slice(start, end + 1) : []);
  const valid = sku >= 0 && count > 0 && (sku < start || sku > end) && items > 0 && frequency !== 'unsupported';
  return { valid, count, items, frequency };
};

/** The rows of a file of either layout as one row per item and period, for the preview. */
export const verticalForecastPreviewRows = (source: Maybe<Partial<TableSource>>): SourceRecord[] => {
  if (!source) return [];
  const headers = source.headers || [];
  const rows = source.rows || [];
  const mapping: Partial<ColumnMapping> = source.mapping || {};
  const skuIndex = headers.indexOf(mapping.sku as string);
  if (skuIndex < 0) return [];
  if (source.format === 'vertical') {
    const dateIndex = headers.indexOf(mapping.date as string);
    const valueIndex = headers.indexOf(mapping.value as string);
    if (dateIndex < 0 || valueIndex < 0 || new Set([skuIndex, dateIndex, valueIndex]).size !== 3) return [];
    const drivers = forecastDriverConfig(source);
    return rows.map((row) => ({
      unique_id: String(row[skuIndex] ?? ''),
      ds: row[dateIndex],
      quantity: row[valueIndex],
      ...(drivers ? { drivers: drivers.columns.map((item) => row[item.column]) } : {}),
    }));
  }
  const startIndex = headers.indexOf(mapping.start as string);
  const endIndex = headers.indexOf(mapping.end as string);
  if (startIndex < 0 || endIndex < startIndex || (startIndex <= skuIndex && skuIndex <= endIndex)) return [];
  return rows.flatMap((row) => {
    const uniqueId = String(row[skuIndex] ?? '');
    return headers.slice(startIndex, endIndex + 1).map((date, offset) => ({
      unique_id: uniqueId,
      ds: date,
      quantity: row[startIndex + offset],
    }));
  });
};

// --- Drivers ---

/** What the driver helpers need of a source. */
export type DriverSource = Partial<Pick<ForecastSource, 'format' | 'mapping' | 'drivers' | 'headers' | 'rows' | 'rawRows'>>;

// Drivers: other numeric columns of a vertical file that move demand (a promotion, a price, an event).
// The source keeps them by header, like the column mapping; the backend takes column positions.
export const MAX_FORECAST_DRIVERS = 8;
export const blankForecastCell = (value: unknown): boolean => value == null || String(value).trim() === '';
// Driver types: an event is 0 or 1; an amount is a number where 0 means none (spend, a discount);
// a level is always there (a price). Where the plan says nothing, events and amounts are 0 and a
// level keeps its last value, so a column never at 0 in the history cannot be an amount.
export const FORECAST_DRIVER_TYPES: readonly DriverType[] = ['event', 'level', 'amount'];
export const forecastDriverType = (type: unknown): DriverType => (FORECAST_DRIVER_TYPES.includes(type as DriverType) ? type as DriverType : 'level');
// A share of history periods at 0 from which a column starts as an amount.
export const FORECAST_AMOUNT_ZERO_SHARE = 0.25;
export const forecastDriverDefaultType = (candidate: Pick<DriverCandidate, 'binary' | 'amount' | 'zeroShare'>): DriverType => (
  candidate.binary ? 'event' : candidate.amount && candidate.zeroShare >= FORECAST_AMOUNT_ZERO_SHARE ? 'amount' : 'level'
);
/** The columns that can be drivers: numeric, and not mapped as item, date or quantity. */
export const forecastDriverCandidates = (source: Maybe<DriverSource>): DriverCandidate[] => {
  if (!source || source.format !== 'vertical') return [];
  const mapped = new Set<string | undefined>(Object.values(source.mapping || {}));
  const quantity = (source.headers || []).indexOf(source.mapping?.value as string);
  return (source.headers || []).map((header, column): DriverCandidate | null => {
    if (mapped.has(header) || blankForecastCell(header)) return null;
    let filled = 0, binary = true, negative = false, history = 0, zeros = 0;
    for (const [index, row] of (source.rows || []).entries()) {
      const raw = source.rawRows?.[index]?.[column] ?? row[column];
      // A history row has a quantity; an empty amount cell there counts as 0.
      const past = quantity < 0 || !blankForecastCell(source.rawRows?.[index]?.[quantity] ?? row[quantity]);
      if (past) history += 1;
      if (blankForecastCell(raw)) { if (past) zeros += 1; continue; }
      // A date cell is a number underneath: it is no driver.
      if (typeof raw === 'number' && /^\d{4}-\d{2}-\d{2}/.test(String(row[column]))) return null;
      const number = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
      if (!Number.isFinite(number)) return null;
      filled += 1;
      if (number !== 0 && number !== 1) binary = false;
      if (number < 0) negative = true;
      if (past && number === 0) zeros += 1;
    }
    const amount = !negative && zeros > 0;
    return filled ? { header, column, binary, amount, zeroShare: history ? zeros / history : 0 } : null;
  }).filter((candidate) => candidate !== null);
};
/** The chosen drivers as the server takes them; null without any. */
export const forecastDriverConfig = (source: Maybe<Pick<DriverSource, 'format' | 'mapping' | 'drivers' | 'headers'>>): DriverConfig | null => {
  if (!source || source.format !== 'vertical' || !source.drivers?.columns?.length) return null;
  const headers = source.headers as string[];
  const mapped = new Set<string | undefined>(Object.values(source.mapping || {}));
  const columns = source.drivers.columns
    .filter((item) => headers.includes(item.header) && !mapped.has(item.header))
    .slice(0, MAX_FORECAST_DRIVERS)
    .map((item) => ({ column: headers.indexOf(item.header), type: forecastDriverType(item.type), ...(item.direction ? { direction: item.direction } : {}) }));
  return columns.length ? { columns, scale: source.drivers.scale === 'percent' ? 'percent' : 'units' } : null;
};
// Rows that hold a driver value and no quantity: plans, once their columns are used as drivers.
export const forecastUnreadPlanRows = (
  source: Maybe<Pick<ForecastSource, 'headers' | 'mapping' | 'rows' | 'rawRows'> & { format?: DataFormat }>,
  candidates: ReadonlyArray<Pick<DriverCandidate, 'column'>>,
): number => {
  const value = source?.format === 'vertical' ? source.headers.indexOf(source.mapping.value as string) : -1;
  if (!source || value < 0 || !candidates.length) return 0;
  return source.rows.reduce((count, row, index) => {
    const raw = source.rawRows?.[index] || row;
    return count + (blankForecastCell(raw[value]) && candidates.some((candidate) => !blankForecastCell(raw[candidate.column])) ? 1 : 0);
  }, 0);
};

// --- Preparation ---

/** The ways to fill a gap, in English: t.dialog gives the reader's language. */
export const PREPARATION_METHODS: Record<PreparationMethod, string> = { none: 'Leave unresolved', forward: 'Forward Fill', backward: 'Backward Fill', interpolation: 'Interpolation', seasonal: 'Seasonal Imputation', zero: 'Zero Imputation' };

/** The columns as the preview and the saved datasets take them. */
export const preparationMapping = (source: Pick<ForecastSource, 'headers' | 'mapping'> & { format?: DataFormat; drivers?: SourceDrivers } & Partial<Pick<ForecastSource, 'structure' | 'forecastType'>>): PreparationMapping => {
  const mapping: PreparationMapping = { data_format: source.format || 'horizontal', sku_col_idx: source.headers.indexOf(source.mapping.sku) };
  if (source.format === 'vertical') {
    mapping.date_col_idx = source.headers.indexOf(source.mapping.date as string);
    mapping.quantity_col_idx = source.headers.indexOf(source.mapping.value as string);
  } else {
    mapping.start_col_idx = source.headers.indexOf(source.mapping.start as string);
    mapping.end_col_idx = source.headers.indexOf(source.mapping.end as string);
  }
  const drivers = forecastDriverConfig(source);
  if (drivers) mapping.drivers = drivers;
  const structure = structureConfig(source);
  if (structure) mapping.structure = structure;
  // The server then also says what the file looks like as a P&L.
  if (source.forecastType === 'finance') mapping.forecast_type = 'finance';
  return mapping;
};

/** A request to the data endpoints; an answer that is not OK becomes an error with the server's reason. */
export const datasetRequest = async (baseUrl: string, path: string, options: RequestInit = {}): Promise<Response> => {
  const response = await fetch(`${baseUrl}${path}`, options);
  if (!response.ok) throw new Error(await readResponseError(response, 'Could not complete this request.'));
  return response;
};
