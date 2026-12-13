const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const methods = source.slice(source.indexOf('const PREPARATION_METHODS ='), source.indexOf('\n', source.indexOf('const PREPARATION_METHODS =')));
const helpers = methods + '\n' + source.slice(source.indexOf('const filterPreparationRecords ='), source.indexOf('const MissingDataReview ='));
const {pivot, cell, pageSize, search, index, terms} = new Function(helpers
    + ';return {pivot:horizontalForecastPreview, cell:horizontalPreviewCell, pageSize:horizontalPreviewPageSize, search:searchPreviewRows, index:indexPreviewRows, terms:previewSearchTerms};')();

// As read from a horizontal file: one record per item and period, in the order of the file's columns.
const raw = [
    {unique_id:'A', ds:'2021-01', quantity:10}, {unique_id:'A', ds:'2021-02', quantity:12}, {unique_id:'A', ds:'2021-03', quantity:''},
    {unique_id:'B', ds:'2021-01', quantity:7}, {unique_id:'B', ds:'2021-02', quantity:9}, {unique_id:'B', ds:'2021-03', quantity:8}];

test('a horizontal file is previewed with one row per item and one column per period', () => {
    const table = pivot(raw);
    assert.deepEqual(table.dates, ['2021-01', '2021-02', '2021-03']);
    assert.deepEqual(table.items.map(item => item.id), ['A', 'B']);
    assert.equal(table.total, 2);
    assert.equal(table.searched, false);
    assert.deepEqual(table.dates.map(date => cell(table.items[0].cells[date], false).text), ['10', '12', '']);
    assert.deepEqual(table.dates.map(date => cell(table.items[1].cells[date], false).text), ['7', '9', '8']);
    assert.deepEqual(pivot([]), {dates:[], total:0, searched:false, items:[]});
});

test('the columns keep the order of the file, and prepared periods are put in date order', () => {
    const shuffled = [{unique_id:'A', ds:'Mar', quantity:1}, {unique_id:'A', ds:'Jan', quantity:2}];
    assert.deepEqual(pivot(shuffled).dates, ['Mar', 'Jan']);
    // An item that starts later must not push its first period in front of the others.
    const prepared = [{unique_id:'A', ds:'2021-02-01'}, {unique_id:'A', ds:'2021-03-01'}, {unique_id:'B', ds:'2021-01-01'}, {unique_id:'B', ds:'2021-02-01'}];
    assert.deepEqual(pivot(prepared, prepared, true).dates, ['2021-01-01', '2021-02-01', '2021-03-01']);
    assert.equal(cell(pivot(prepared, prepared, true).items[0].cells['2021-01-01'], true).text, '');   // no such period for A
});

test('a search keeps the items with a matching period and marks those periods', () => {
    const found = search(index(raw, row => [row.unique_id, row.ds, row.quantity]), terms('9'));
    const table = pivot(raw, found);
    assert.equal(table.searched, true);
    assert.equal(table.total, 2);
    assert.deepEqual(table.items.map(item => item.id), ['B']);
    assert.deepEqual([...table.items[0].matches], ['2021-02']);
    assert.deepEqual(Object.keys(table.items[0].cells), ['2021-01', '2021-02', '2021-03']);          // the whole row stays
    assert.deepEqual(pivot(raw, []).items, []);
});

test('a prepared cell shows the prepared value and says how it came about', () => {
    const observed = cell({unique_id:'A', ds:'2021-01-01', original:982, prepared:982, method:'observed'}, true);
    assert.equal(observed.text, 982);
    assert.equal(observed.tone, null);
    const filled = cell({unique_id:'A', ds:'2021-02-01', original:null, prepared:12.5, missing:true, method:'interpolation', kind:'empty_value'}, true);
    assert.equal(filled.text, 12.5);
    assert.equal(filled.tone, 'estimate');
    assert.equal(filled.original, 'Empty');
    const open = cell({unique_id:'A', ds:'2021-03-01', original:null, prepared:null, missing:true, method:'none'}, true);
    assert.equal(open.text, 'Unresolved');
    assert.equal(open.tone, 'missing');
    assert.equal(cell({unique_id:'A', ds:'2021-04-01', original:5, prepared:null, conflict:true}, true).text, 'Conflict');
    assert.equal(cell({unique_id:'A', ds:'2021-05-01', original:900, prepared:900, unusual:true}, true).tone, 'unusual');
    assert.equal(cell({unique_id:'A', ds:'2021-06-01', original:900, prepared:310, unusual:true, set_aside:true}, true).tone, 'estimate');
});

test('a page holds fewer items when there are very many periods', () => {
    assert.equal(pageSize(36), 20);
    assert.equal(pageSize(300), 20);
    assert.equal(pageSize(600), 10);
    assert.equal(pageSize(5000), 5);
    assert.equal(pageSize(0), 20);
});

test('the data window uses that layout for horizontal sources only', () => {
    assert.ok(source.includes("if (source?.format !== 'horizontal') return null;"));
    assert.ok(source.includes('{widePreview ? <>'));
    assert.ok(source.includes('<table className="fc-source-table" data-format="horizontal">'));
    assert.ok(source.includes('</> : preparedPreview ? <>'));
});
