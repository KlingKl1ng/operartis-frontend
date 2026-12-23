import { describe, expect, test } from 'vitest';
import {
  filterPreparationRecords, horizontalForecastPreview, horizontalPreviewCell, horizontalPreviewPageSize, indexPreviewRows, missingHandlingStatus,
  preparationPreviewCells, preparedPreviewCsv, previewSearchTerms, searchPreviewRows,
} from './preview';
import { PREPARATION_METHODS, verticalForecastPreviewRows } from './source';
import type { ForecastSource, PreparationRecord } from './types';

describe('search', () => {
  const cells = preparationPreviewCells, terms = previewSearchTerms, index = indexPreviewRows, search = searchPreviewRows;
  const filter = filterPreparationRecords, verticalize = verticalForecastPreviewRows;
  const find = (rows: PreparationRecord[], q: string) => search(index(rows, cells), terms(q));

  test('search spans all rows, columns and displayed status labels without changing source', () => {
    const rows = Array.from({ length: 50 }, (_, i): PreparationRecord => ({ unique_id: `CAL-${i}`, ds: '2026-02-14', original: i, prepared: i }));
    rows.push({ unique_id: 'Café', ds: '2026-02-15', original: null, original_kind: 'absent_period', prepared: 0, closed: true });
    const before = JSON.stringify(rows);
    expect(find(rows, 'cal-49')).toStrictEqual([rows[49]]);
    expect(find(rows, 'CAFE "missing period" "no record" 0')).toStrictEqual([rows[50]]);
    expect(find(rows, 'cal-49 2026-02-14 49 observed')).toStrictEqual([rows[49]]);
    expect(JSON.stringify(rows)).toBe(before);
  });

  test('literal words, quoted phrases, blanks and punctuation are safe and predictable', () => {
    const rows = [['Alpha [x]', 'Two words'], ['ALPHA', 'Two unrelated words']];
    const indexed = index(rows, (row) => row);
    expect(search(indexed, terms('alpha "two words"'))).toStrictEqual([rows[0]]);
    expect(search(indexed, terms('[x]'))).toStrictEqual([rows[0]]);
    expect(search(indexed, terms('   ""  '))).toStrictEqual(rows);
    expect(search(indexed, terms('.*'))).toStrictEqual([]);
    expect(search(indexed, terms('ALPHA words'))).toStrictEqual(rows);
  });

  test('distinguishes observed, missing, conflict and resolved calendar states', () => {
    const rows = ([
      { original: null, prepared: null, missing: true, kind: 'empty_quantity' },
      { original: 144, prepared: null, conflict: true },
      { original: 144, prepared: 0, closed: true, calendar_conflict_resolved: true, calendar_conflict_resolution: 'closed' },
      { original: 144, prepared: 144, calendar_conflict_resolved: true, calendar_conflict_resolution: 'open' },
    ] satisfies Array<Partial<PreparationRecord>>) as unknown as PreparationRecord[];
    expect(find(rows, 'empty unresolved')).toStrictEqual([rows[0]]);
    expect(find(rows, '"calendar conflict · no change"')).toStrictEqual([rows[1]]);
    expect(find(rows, '"closed · conflict resolved"')).toStrictEqual([rows[2]]);
    expect(find(rows, '"open · conflict resolved"')).toStrictEqual([rows[3]]);
    expect(cells(rows[2])[4]).toStrictEqual('Closed · conflict resolved');
    expect(cells(rows[3])[4]).toStrictEqual('Open · conflict resolved');
  });

  test('search composes with ID, unresolved and open-day filters', () => {
    const a = { unique_id: 'A', ds: '2026-02-14', original: 4, prepared: null, closed: true, conflict: true };
    const b = { unique_id: 'B', ds: '2026-02-14', original: 4, prepared: 4 };
    const review = { records: find([a, b], '2026-02'), items: [], policy: {} };
    expect(filter(review, 'A', true, true)).toStrictEqual([a]);
    expect(filter(review, 'B', true, false)).toStrictEqual([]);
  });

  test('template item selection uses the mapped column and combines with search for both layouts', () => {
    const verticalSource: Pick<ForecastSource, 'format' | 'headers' | 'mapping' | 'rows'> = { format: 'vertical', headers: ['Date', 'ID', 'Qty'], mapping: { sku: 'ID', date: 'Date', value: 'Qty' }, rows: [['2026-01-01', 'A', 10], ['2026-01-02', 'A', 12], ['2026-01-01', 'B', 10]] };
    const vertical = verticalize(verticalSource);
    expect([...new Set(vertical.map((row) => row.unique_id))]).toStrictEqual(['A', 'B']);
    expect(filter({ records: search(index(vertical, (row) => Object.values(row)), terms('2026-01-02')) }, 'A', false, false)).toStrictEqual([vertical[1]]);
    expect(filter({ records: vertical }, 'B', false, false)).toStrictEqual([vertical[2]]);
    const horizontalSource: Pick<ForecastSource, 'format' | 'headers' | 'mapping' | 'rows'> = { format: 'horizontal', headers: ['ID', 'Jan', 'Feb'], mapping: { sku: 'ID', start: 'Jan', end: 'Feb' }, rows: [[100, 2, 3], [200, 4, 5]] };
    const horizontal = verticalize(horizontalSource);
    expect([...new Set(horizontal.map((row) => row.unique_id))]).toStrictEqual(['100', '200']);
    expect(filter({ records: search(index(horizontal, (row) => Object.values(row)), terms('5')) }, '200', false, false)).toStrictEqual([horizontal[3]]);
    expect(filter({ records: horizontal }, '', false, false)).toStrictEqual(horizontal);
    expect(verticalize({ ...verticalSource, mapping: { ...verticalSource.mapping, sku: 'Missing' } })).toStrictEqual([]);
  });
});

describe('handling status', () => {
  const status = missingHandlingStatus, filterRecords = filterPreparationRecords;
  const base = {
    missing_count: 4, unresolved: 0, policy: { frequency_confirmed: false, reviewed_items: [] }, items: [
      { id: 'A', missing: 2, unresolved: 0, review_required: false }, { id: 'B', missing: 2, unresolved: 0, review_required: false }]
  };

  test('filled values still require final confirmation', () => {
    const result = status(base, true, '');
    expect(result.readyToConfirm).toBe(true);
    expect(result.summary).toBe('All 4 gaps handled · Confirm frequency & handling');
    expect(result.items).toBe('All 2 items handled');
    expect(result.tone).not.toBe('success');
    expect(status({ ...base, policy: { ...base.policy, frequency_confirmed: true } }, true, '').tone).toBe('success');
  });

  test('unresolved gaps stay actionable while legacy item-review flags do not block handling', () => {
    const result = status({ ...base, unresolved: 2, items: [{ ...base.items[0], unresolved: 2 }, { ...base.items[1], review_required: true }] }, true, '');
    expect(result.readyToConfirm).toBe(false);
    expect(result.summary).toBe('2/4 gaps handled · 2 unresolved');
    expect(result.items).toBe('1/2 items need attention');
  });

  test('pending requests and errors cannot display completion', () => {
    expect(status(base, false, '').readyToConfirm).toBe(false);
    expect(status(base, false, '').items).toBe('Updating…');
    expect(status(base, true, 'Calendar mismatch').readyToConfirm).toBe(false);
    expect(status(base, true, 'Calendar mismatch').summary).toBe('Resolve the scan error first');
  });

  test('filled quantities are handled without per-item review acknowledgment', () => {
    const review = { ...base, items: [{ ...base.items[0], review_required: true }, base.items[1]] };
    expect(status(review, true, '').readyToConfirm).toBe(true);
    expect(status({ ...review, policy: { ...base.policy, reviewed_items: ['A'] } }, true, '').readyToConfirm).toBe(true);
  });

  test('unresolved preview includes conflicts and errors while excluding filled gaps and legacy review flags', () => {
    const review = {
      policy: { reviewed_items: [] as string[] }, items: [{ id: 'A', review_required: true }, { id: 'B' }], records: [
        { unique_id: 'B', ds: 'empty', missing: true, prepared: null },
        { unique_id: 'B', ds: 'absent', missing: true, kind: 'absent_period', prepared: null },
        { unique_id: 'B', ds: 'conflict', missing: false, closed: true, conflict: true, prepared: null },
        { unique_id: 'A', ds: 'pending-review', missing: true, prepared: 10 },
        { unique_id: 'B', ds: 'resolved', missing: true, prepared: 0 },
        { unique_id: 'B', ds: 'observed-zero', missing: false, prepared: 0 },
        { unique_id: 'B', ds: 'closure', missing: false, closed: true, prepared: 0 },
      ]
    };
    expect(filterRecords(review, '', true, false).map((r) => r.ds)).toStrictEqual(['empty', 'absent', 'conflict']);
    expect(filterRecords(review, 'B', true, true).map((r) => r.ds)).toStrictEqual(['empty', 'absent', 'conflict']);
    review.policy.reviewed_items = ['A'];
    expect(filterRecords(review, 'A', true, false)).toStrictEqual([]);
    expect(filterRecords(review, '', false, false).length).toBe(7);
    expect(filterRecords(null, '', true, false)).toStrictEqual([]);
  });
});

describe('horizontal layout', () => {
  const pivot = horizontalForecastPreview, cell = horizontalPreviewCell, pageSize = horizontalPreviewPageSize;
  const search = searchPreviewRows, index = indexPreviewRows, terms = previewSearchTerms;
  // As read from a horizontal file: one record per item and period, in the order of the file's columns.
  const raw = [
    { unique_id: 'A', ds: '2021-01', quantity: 10 }, { unique_id: 'A', ds: '2021-02', quantity: 12 }, { unique_id: 'A', ds: '2021-03', quantity: '' },
    { unique_id: 'B', ds: '2021-01', quantity: 7 }, { unique_id: 'B', ds: '2021-02', quantity: 9 }, { unique_id: 'B', ds: '2021-03', quantity: 8 }];

  test('a horizontal file is previewed with one row per item and one column per period', () => {
    const table = pivot(raw);
    expect(table.dates).toStrictEqual(['2021-01', '2021-02', '2021-03']);
    expect(table.items.map((item) => item.id)).toStrictEqual(['A', 'B']);
    expect(table.total).toBe(2);
    expect(table.searched).toBe(false);
    expect(table.dates.map((date) => cell(table.items[0].cells[date], false).text)).toStrictEqual(['10', '12', '']);
    expect(table.dates.map((date) => cell(table.items[1].cells[date], false).text)).toStrictEqual(['7', '9', '8']);
    expect(pivot([])).toStrictEqual({ dates: [], total: 0, searched: false, items: [] });
  });

  test('the columns keep the order of the file, and prepared periods are put in date order', () => {
    const shuffled = [{ unique_id: 'A', ds: 'Mar', quantity: 1 }, { unique_id: 'A', ds: 'Jan', quantity: 2 }];
    expect(pivot(shuffled).dates).toStrictEqual(['Mar', 'Jan']);
    // An item that starts later must not push its first period in front of the others.
    const prepared = [{ unique_id: 'A', ds: '2021-02-01' }, { unique_id: 'A', ds: '2021-03-01' }, { unique_id: 'B', ds: '2021-01-01' }, { unique_id: 'B', ds: '2021-02-01' }];
    expect(pivot(prepared, prepared, true).dates).toStrictEqual(['2021-01-01', '2021-02-01', '2021-03-01']);
    expect(cell(pivot(prepared, prepared, true).items[0].cells['2021-01-01'], true).text).toBe('');   // no such period for A
  });

  test('a search keeps the items with a matching period and marks those periods', () => {
    const found = search(index(raw, (row) => [row.unique_id, row.ds, row.quantity]), terms('9'));
    const table = pivot(raw, found);
    expect(table.searched).toBe(true);
    expect(table.total).toBe(2);
    expect(table.items.map((item) => item.id)).toStrictEqual(['B']);
    expect([...table.items[0].matches]).toStrictEqual(['2021-02']);
    expect(Object.keys(table.items[0].cells)).toStrictEqual(['2021-01', '2021-02', '2021-03']);          // the whole row stays
    expect(pivot(raw, []).items).toStrictEqual([]);
  });

  test('a prepared cell shows the prepared value and says how it came about', () => {
    const observed = cell({ unique_id: 'A', ds: '2021-01-01', original: 982, prepared: 982, method: 'observed' }, true);
    expect(observed.text).toBe(982);
    expect(observed.tone).toBe(null);
    const filled = cell({ unique_id: 'A', ds: '2021-02-01', original: null, prepared: 12.5, missing: true, method: 'interpolation', kind: 'empty_value' }, true);
    expect(filled.text).toBe(12.5);
    expect(filled.tone).toBe('estimate');
    expect(filled.original).toBe('Empty');
    const open = cell({ unique_id: 'A', ds: '2021-03-01', original: null, prepared: null, missing: true, method: 'none' }, true);
    expect(open.text).toBe('Unresolved');
    expect(open.tone).toBe('missing');
    expect(cell({ unique_id: 'A', ds: '2021-04-01', original: 5, prepared: null, conflict: true }, true).text).toBe('Conflict');
    expect(cell({ unique_id: 'A', ds: '2021-05-01', original: 900, prepared: 900, unusual: true }, true).tone).toBe('unusual');
    expect(cell({ unique_id: 'A', ds: '2021-06-01', original: 900, prepared: 310, unusual: true, set_aside: true }, true).tone).toBe('estimate');
  });

  test('a page holds fewer items when there are very many periods', () => {
    expect(pageSize(36)).toBe(20);
    expect(pageSize(300)).toBe(20);
    expect(pageSize(600)).toBe(10);
    expect(pageSize(5000)).toBe(5);
    expect(pageSize(0)).toBe(20);
  });
});

describe('download and methods', () => {
  test('the page offers no "level" among the ways to fill a gap', () => {
    expect(Object.hasOwn(PREPARATION_METHODS, 'level')).toBe(false);
  });

  test('the download quotes every value, and an item ID is no formula', () => {
    const text = preparedPreviewCsv({ records: [
      { unique_id: '=1+1', ds: '2026-01-01', original: null, prepared: 12.5, missing: true, method: 'interpolation', kind: 'empty_value' },
      { unique_id: 'A "x" B', ds: '2026-01-02', original: -3, prepared: -3, missing: false, method: null, kind: 'observed', closed: true, unusual: 'low', set_aside: true },
    ] });
    expect(text.split('\r\n')).toStrictEqual([
      '"Item ID","Date","Quantity","Original Quantity","Imputed","Method","Missing type","Closed","Unusual","Set aside"',
      '"\'=1+1","2026-01-01","12.5","","true","interpolation","empty_value","false","","false"',
      '"A ""x"" B","2026-01-02","-3","-3","false","","observed","true","low","true"',
    ]);
  });
});
