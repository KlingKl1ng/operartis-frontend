const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const XLSX = require('../vendor/xlsx-0.18.5.full.min.js');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const dates = source.slice(source.indexOf('const DEFAULT_FREQUENCY_PROFILES ='), source.indexOf('const parseForecastCapabilities ='));
const mapping = source.slice(source.indexOf('const suggestForecastMapping ='), source.indexOf('const datasetRequest ='));
const {candidates, defaultType, type, config, templateDrivers, upload} = new Function('XLSX', dates + mapping
    + ';return {candidates:forecastDriverCandidates, defaultType:forecastDriverDefaultType, type:forecastDriverType, config:forecastDriverConfig, templateDrivers:forecastTemplateDrivers, upload:readForecastUpload};')(XLSX);
const context = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../forecast-dialog-i18n.js'), 'utf8'), context);
const tr = context.window.ForecastDialogI18n.translate;
const read = text => upload(XLSX.read(new TextEncoder().encode(text), {type:'array', cellDates:false, cellNF:true, raw:true}));

// Spend is 0 or empty in most months; the price never is; the discount is negative once.
const CSV = ['Item ID,Date,Quantity,Spend,Price,Discount,Ads',
    'A,2026-01-01,10,0,9.5,0,2', 'A,2026-02-01,14,1000,9.5,-5,3', 'A,2026-03-01,11,,9.9,0,2', 'A,2026-04-01,12,0,9.9,0,0',
    'A,2026-05-01,,2000,9.9,0,', 'A,2026-06-01,,,9.9,,'].join('\n');

test('a column with periods at 0 can be an amount and starts as one when many are 0', () => {
    const byName = Object.fromEntries(candidates(read(CSV)).map(candidate => [candidate.header, candidate]));
    // Spend: 0, 1000, empty, 0 in the history: three of four at 0. The plan rows do not count.
    assert.deepEqual(byName.Spend, {header:'Spend', column:3, binary:false, amount:true, zeroShare:0.75});
    assert.equal(defaultType(byName.Spend), 'amount');
    // A price is never 0: no amount.
    assert.equal(byName.Price.amount, false);
    assert.equal(defaultType(byName.Price), 'level');
    // A negative value is no amount.
    assert.equal(byName.Discount.amount, false);
    assert.equal(defaultType(byName.Discount), 'level');
    // One month of four at 0 is enough to allow an amount, and exactly a quarter starts as one.
    assert.equal(byName.Ads.amount, true);
    assert.equal(byName.Ads.zeroShare, 0.25);
    assert.equal(defaultType(byName.Ads), 'amount');
    assert.equal(defaultType({...byName.Ads, zeroShare:0.2}), 'level');
    // A 0/1 column stays an event.
    assert.equal(defaultType({binary:true, amount:true, zeroShare:0.9}), 'event');
});

test('the request carries the amount type and an unknown type is a level', () => {
    const data = read(CSV);
    assert.deepEqual(config({...data, drivers:{columns:[{header:'Spend', type:'amount'}, {header:'Price', type:'odd'}]}}),
        {scale:'units', columns:[{column:3, type:'amount'}, {column:4, type:'level'}]});
    assert.equal(type('amount'), 'amount');
    assert.equal(type(undefined), 'level');
    assert.deepEqual(templateDrivers(data).columns.map(column => column.type), ['amount', 'level', 'level', 'amount']);
});

test('the editor offers Amount next to Event and Level and greys it out for a column never at 0', () => {
    const editor = source.slice(source.indexOf('const DriversEditor ='), source.indexOf('const UnusualValuesReview ='));
    assert.match(editor, /<option value="amount" disabled=\{!candidate\.amount\}>\{tr\("Amount \(0 = none\)"\)\}<\/option>/);
    assert.match(editor, /item\.type==='amount' \? tr\("None: 0 assumed"\)/);
    assert.match(editor, /type:forecastDriverDefaultType\(candidate\)/);
    for (const text of ['Amount (0 = none)', 'None: 0 assumed',
        'Use Amount for a number where 0 means none, such as promotion spend or a discount. Use Level for a value that is always there, such as a price: as an amount it would drop to 0 after the plan.',
        'To give the plan, add rows after the last sale of each item: the date and the driver values, with the quantity left empty. Where there is no plan, the forecast takes events and amounts as 0 and keeps the last level.']) {
        assert.ok(editor.includes(`tr("${text}")`), text);
        assert.notEqual(tr(text, 'vi'), text, text);
        assert.notEqual(tr(text, 'de'), text, text);
    }
    assert.equal(tr('Amount (0 = none)', 'de'), 'Betrag (0 = keiner)');
});

test('the results name the amount type, its plan rule, and refuse a negative what-if value', () => {
    const scenario = source.slice(source.indexOf('const driverScenarioValue ='), source.indexOf('const driverScenarioForecast ='));
    const value = new Function(scenario + ';return driverScenarioValue;')();
    const column = {name:'Spend', type:'amount', future:[1000, 0]};
    assert.deepEqual(value(column, 0, {Spend:{0:'-10'}}), {planned:1000, value:1000, edited:false, valid:false});
    assert.deepEqual(value(column, 1, {Spend:{1:'500'}}), {planned:0, value:500, edited:true, valid:true});
    for (const language of ['en', 'vi', 'de']) {
        const start = source.indexOf(`${language}: {`, source.indexOf('const translations ='));
        assert.ok(start > 0, language);
    }
    assert.equal((source.match(/type_amount: "/g) || []).length, 3);
    assert.equal((source.match(/plan_none_amount: "/g) || []).length, 3);
    assert.match(source, /t\(`drivers\.type_\$\{forecastDriverType\(column\.type\)\}`\)/);
    assert.match(source, /`drivers\.plan_none_\$\{forecastDriverType\(column\.type\)\}`/);
    assert.equal((source.match(/plan_gap: "[^"]*(amounts|khoản|Beträge)/g) || []).length, 3);
});
