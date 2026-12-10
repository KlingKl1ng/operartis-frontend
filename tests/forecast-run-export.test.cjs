const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const slice = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
const {downloadFilename, exportJobIdsFor, toggleShownSelection, MAX_EXPORT_JOBS} = new Function(
    slice('const downloadFilename =', '// Site storage can be blocked')
    + ';return {downloadFilename, exportJobIdsFor, toggleShownSelection, MAX_EXPORT_JOBS};')();
const {compareOverviewMetric} = new Function(
    slice('const compareOverviewMetric =', 'const BatchOverview =') + ';return {compareOverviewMetric};')();

test('a download takes the full file name, with any letters, before the plain one', () => {
    const header = `attachment; filename="Operartis_Forecast_Doanh so 2024.xlsx"; filename*=UTF-8''Operartis_Forecast_Doanh%20s%E1%BB%91%202024.xlsx`;
    assert.equal(downloadFilename(header, 'fallback.xlsx'), 'Operartis_Forecast_Doanh số 2024.xlsx');
    assert.equal(downloadFilename('attachment; filename="report.xlsx"', 'fallback.xlsx'), 'report.xlsx');
    assert.equal(downloadFilename('attachment; filename=report.xlsx', 'fallback.xlsx'), 'report.xlsx');
    assert.equal(downloadFilename(`attachment; filename="plain.xlsx"; filename*=UTF-8''%E0%A4%A`, 'fallback.xlsx'), 'plain.xlsx');
    assert.equal(downloadFilename(null, 'fallback.xlsx'), 'fallback.xlsx');
    assert.equal(downloadFilename('inline', 'fallback.xlsx'), 'fallback.xlsx');
});

test('the report is built from the runs whose results the table shows, oldest first', () => {
    const results = [{sku: 'A'}, {sku: 'B'}, {sku: 3}];
    // Run 2 re-ran A and B, run 3 was canceled after B: run 1 still gives 3, run 2 gives A, run 3 gives B.
    assert.deepEqual(exportJobIdsFor(['j1', 'j2', 'j3'], {A: 'j2', B: 'j3', 3: 'j1'}, results), ['j1', 'j2', 'j3']);
    // A run whose results were all replaced is left out, so old runs do not pile up.
    assert.deepEqual(exportJobIdsFor(['j1', 'j2'], {A: 'j2', B: 'j2', 3: 'j2'}, results), ['j2']);
    // A run that is not finished yet is not part of a report.
    assert.deepEqual(exportJobIdsFor(['j1'], {A: 'j1', B: 'j9'}, results), ['j1']);
    assert.deepEqual(exportJobIdsFor([], {}, null), []);
    assert.equal(MAX_EXPORT_JOBS, 100);
});

test('select all works on the rows the table shows', () => {
    // No search: all rows.
    assert.deepEqual(toggleShownSelection([], ['A', 'B', 'C']), ['A', 'B', 'C']);
    assert.deepEqual(toggleShownSelection(['A', 'B', 'C'], ['A', 'B', 'C']), []);
    // A search shows B and C: ticking adds the missing one, rows the search hides stay as they are.
    assert.deepEqual(toggleShownSelection(['A', 'B'], ['B', 'C']), ['A', 'B', 'C']);
    assert.deepEqual(toggleShownSelection(['A', 'B', 'C'], ['B', 'C']), ['A']);
    // A search without rows changes nothing.
    assert.deepEqual(toggleShownSelection(['A'], []), ['A']);
});

test('rows without a figure stay last when sorting by an error measure, in both directions', () => {
    const rows = [{v: 5}, {v: null}, {v: 1}, {v: undefined}, {v: 9}];
    const sorted = dir => [...rows].sort((a, b) => compareOverviewMetric(a.v, b.v, dir)).map(row => row.v ?? null);
    assert.deepEqual(sorted(1), [1, 5, 9, null, null]);
    assert.deepEqual(sorted(-1), [9, 5, 1, null, null]);
});
