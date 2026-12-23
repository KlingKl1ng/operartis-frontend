// The first sheet of an uploaded file as it reads, for the preview beside the choice of columns.
import * as XLSX from 'xlsx';
import { parseHeaderDate } from './dates';

export interface FilePreview {
  /** `name` is the header the mapping knows the column by; `date` is set where the header is a day. */
  columns: Array<{ name: string; date: string | null }>;
  rows: string[][];
}

const LEADING_COLUMNS = 40;

/** The rows below the header row. Very wide files show their first columns only; `inspectFile` reads them all. */
export function readPreview(data: ArrayBuffer, headerRow = 0): FilePreview & { hidden: number } {
  const workbook = XLSX.read(data, { type: 'array', cellDates: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  // Once as stored, which gives the names the mapping uses, and once as displayed.
  const stored = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true });
  const displayed = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, dateNF: 'yyyy-mm-dd', defval: '' });
  const names = Array.from(stored[headerRow] ?? [], (cell) => (cell == null ? '' : String(cell)));
  const used = names.flatMap((name, index) => (name ? [index] : []));
  const shown = used.slice(0, LEADING_COLUMNS);
  return {
    columns: shown.map((index) => ({ name: names[index], date: parseHeaderDate(names[index]) })),
    rows: displayed.slice(headerRow + 1).map((row) => shown.map((index) => String(row[index] ?? ''))).filter((row) => row.some((cell) => cell !== '')),
    hidden: used.length - shown.length,
  };
}
