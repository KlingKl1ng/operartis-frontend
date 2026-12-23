import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import { fillReport, reportName, type ExcelBook, type ExcelSheet } from './report';
import type { Item, Matrix, Summary } from './types';
import server from './server-answers.json';

const { Workbook } = createRequire(import.meta.url)('../../../vendor/exceljs-4.4.0.min.js') as { Workbook: new () => ExcelBook & { getWorksheet: (name: string) => ExcelSheet } };

describe('the Excel report', () => {
  const items = (server.items as unknown as Item[]).map((item, index) => (index ? item : { ...item, sku: '=1+1' }));
  const book = new Workbook();
  fillReport(book, { items, matrix: server.answers[0].matrix as Matrix, summary: server.summary as Summary, logo: null, date: '2026-12-22', currency: '$16,277,762', safe: (value) => (typeof value === 'string' && value.startsWith('=') ? `'${value}` : value) });
  const sheet = book.getWorksheet('Analysis Report');
  const value = (address: string) => sheet.getCell(address).value;

  test('has its head, the matrix and one row per item', () => {
    expect(value('C1')).toBe('OPERARTIS ANALYTICS REPORT');
    expect([value('F5'), value('F6'), value('F7')]).toEqual(['2026-12-22', 36, '$16,277,762']);
    expect(['C12', 'D12', 'E12', 'C13', 'D13', 'E13', 'C14', 'D14', 'E14'].map(value)).toEqual([3, 2, 2, 3, 4, 2, 7, 7, 6]);
    expect(['B17', 'C17', 'D17', 'I17'].map(value)).toEqual(['Class', 'SKU', 'Total Value', 'XYZ']);
    expect(['B18', 'D18', 'G18'].map(value)).toEqual(['AX', 2398750, items[0].cv]);
    expect(value('B53')).toBe(items[35].class);
    expect(value('B55')).toContain('Operartis Analytics');
  });
  test('never holds a formula from the file', () => { expect(value('C18')).toBe("'=1+1"); });
  test('is named after the day', () => { expect(reportName(new Date(2026, 11, 22, 0, 30))).toBe('Operartis_ABC_Report_2026-12-22.xlsx'); });
});
