import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { readPreview } from './preview';
import { inspectFile } from './workbook';

const load = (name: string) => { const bytes = readFileSync(new URL(`./fixtures/${name}`, import.meta.url)); return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer; };

describe('the preview of a file', () => {
  test.each(['vertical', 'horizontal', 'prefixed', 'forecaster', 'residual', 'residual-validated'])('%s: has the columns the mapping knows, in their order', (name) => {
    const data = load(`${name}.xlsx`);
    const { headers, metadata } = inspectFile(data);
    const preview = readPreview(data, metadata.headerRowIndex ?? 0);
    expect(preview.columns.map((column) => column.name)).toEqual(headers.slice(0, 40));
    expect(preview.hidden).toBe(Math.max(0, headers.length - 40));
    expect(preview.rows.length).toBeGreaterThan(0);
    expect(preview.rows.every((row) => row.length === preview.columns.length)).toBe(true);
  });
  test('a report starts below its title, and a day in a header is known as one', () => {
    const data = load('residual.xlsx');
    const { metadata } = inspectFile(data);
    const preview = readPreview(data, metadata.headerRowIndex);
    expect(preview.columns.some((column) => /^\d{4}-\d{2}-\d{2}$/.test(column.date ?? ''))).toBe(true);
    expect(preview.columns[0].date).toBeNull();
  });
});
