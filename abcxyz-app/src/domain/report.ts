// The Excel report: matrix summary and one row per item. The layout is the one customers already know; change it on purpose only.
import { CLASSES } from './classes';
import type { ClassCode, Item, Matrix, Summary } from './types';

/** The part of ExcelJS used here. The library is large and loaded only when a report is made (vendor/exceljs-4.4.0.min.js). */
export interface ExcelCell { value: unknown; font: object; fill: object; border: object; alignment: object; numFmt: string }
export interface ExcelRow { values: unknown[]; getCell: (column: number) => ExcelCell; eachCell: (each: (cell: ExcelCell, column: number) => void) => void }
export interface ExcelSheet { columns: Array<{ width: number }>; getCell: (address: string) => ExcelCell; getRow: (row: number) => ExcelRow; mergeCells: (range: string) => void; addImage: (id: number, place: object) => void }
export interface ExcelBook { addWorksheet: (name: string) => ExcelSheet; addImage: (image: { buffer: ArrayBuffer; extension: string }) => number; xlsx: { writeBuffer: () => Promise<ArrayBuffer> } }

const GOLD = { argb: 'FFE38800' };
const WHITE = { argb: 'FFFFFFFF' };
const solid = (argb: string) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = { style: 'thin' };
const frame = { top: thin, left: thin, bottom: thin, right: thin };
const classColour = (code: ClassCode) => (code[0] === 'C' ? 'FFF1F5F9' : { X: 'FFCFFAFE', Y: 'FFFEF3C7', Z: 'FFFFE4E6' }[code[1]] ?? 'FFFFFFFF');

export function fillReport(book: ExcelBook, { items, matrix, summary, logo, date, currency, safe }: {
  items: readonly Item[]; matrix: Matrix; summary: Summary; logo: ArrayBuffer | null;
  /** Today and the whole value, written in the language of the page. */
  date: string; currency: string;
  /** Keeps a text that begins like a formula from being run by Excel. */
  safe: (value: unknown) => unknown;
}): void {
  const sheet = book.addWorksheet('Analysis Report');
  if (logo) sheet.addImage(book.addImage({ buffer: logo, extension: 'png' }), { tl: { col: 1.2, row: 0 }, ext: { width: 60, height: 60 } });

  sheet.mergeCells('C1:I2');
  const title = sheet.getCell('C1');
  title.value = 'OPERARTIS ANALYTICS REPORT';
  title.font = { name: 'Arial', size: 24, bold: true, color: GOLD };
  title.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.mergeCells('C3:I3');
  const slogan = sheet.getCell('C3');
  slogan.value = 'Optimizing Today, Growing Tomorrow.';
  slogan.font = { name: 'Arial', size: 12, italic: true, color: GOLD };

  const facts: Array<[string, unknown, string, unknown]> = [
    ['Report By:', 'Operartis Analytics', 'Report Date:', date],
    ['Report For:', 'ABC-XYZ Analysis', 'Total SKUs:', summary.totalSkus],
    ['Version:', '1.0', 'Total Value:', currency],
  ];
  facts.forEach(([label, value, second, secondValue], index) => {
    const row = 5 + index;
    for (const [address, text, isLabel] of [[`B${row}`, label, true], [`C${row}`, value, false], [`E${row}`, second, true], [`F${row}`, secondValue, false]] as const) {
      const cell = sheet.getCell(address);
      cell.value = text;
      if (isLabel) { cell.fill = solid('FFEFEFEF'); cell.font = { bold: true }; }
      cell.border = frame;
    }
  });

  const heading = sheet.getCell('B10');
  heading.value = 'MATRIX SUMMARY';
  heading.font = { bold: true, size: 12, color: WHITE };
  sheet.getRow(11).values = ['', '', 'X (Low Var)', 'Y (Med Var)', 'Z (High Var)'];
  ['A (High Val)', 'B (Med Val)', 'C (Low Val)'].forEach((label, index) => {
    sheet.getRow(12 + index).values = ['', label, ...CLASSES.slice(index * 3, index * 3 + 3).map((code) => matrix[code]?.count || 0)];
  });
  for (let column = 3; column <= 5; column++) {
    const cell = sheet.getRow(11).getCell(column);
    cell.fill = solid('FF101F3A');
    cell.font = { color: WHITE, bold: true };
    cell.alignment = { horizontal: 'center' };
  }

  const first = 17;
  const head = sheet.getRow(first);
  head.values = ['', 'Class', 'SKU', 'Total Value', 'Total Qty', 'Avg Demand', 'CV', 'ABC', 'XYZ'];
  head.eachCell((cell, column) => {
    if (column === 1) return;
    cell.fill = solid('FF101F3A');
    cell.font = { bold: true, color: WHITE };
    cell.alignment = { horizontal: 'center' };
  });
  items.forEach((item, index) => {
    const row = sheet.getRow(first + 1 + index);
    row.values = ['', safe(item.class), safe(item.sku), item.totalValue, item.totalQty, item.avgDemand, item.cv, safe(item.abc), safe(item.xyz)];
    row.getCell(4).numFmt = '"$"#,##0';
    row.getCell(5).numFmt = '#,##0.0';
    row.getCell(6).numFmt = '#,##0.0';
    row.getCell(7).numFmt = '0.00';
    const code = row.getCell(2);
    code.fill = solid(classColour(item.class));
    code.font = { bold: true };
    code.alignment = { horizontal: 'center' };
    for (let column = 2; column <= 9; column++) row.getCell(column).border = frame;
  });

  const last = first + items.length + 2;
  const foot = sheet.getRow(last).getCell(2);
  foot.value = '© 2025 Operartis Analytics. All rights reserved.';
  foot.font = { italic: true, color: { argb: 'FF888888' }, size: 9 };
  sheet.mergeCells(`B${last}:D${last}`);
  sheet.columns = [5, 12, 25, 18, 15, 15, 10, 8, 8].map((width) => ({ width }));
}

/** The day where the reader is, as 2026-12-22. */
export const dayOf = (now: Date) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
export const reportName = (now: Date) => `Operartis_ABC_Report_${dayOf(now)}.xlsx`;
