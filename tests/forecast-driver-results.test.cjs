const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const slice = (from, to) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from)));
const code = slice('const fmtNumber =', 'const formatEvaluationValue =')
    + slice('const SELECTABLE_FORECAST_MODELS = [', 'const FORECAST_MODEL_GROUPS =')
    + slice('const FORECAST_MODEL_LABEL_KEYS =', 'const formatForecastModelList =')
    + slice('const driverScenarioColumns =', 'const DriversPanel =');
const {columnsOf, valueOf, forecast, effect, range, csv, modelLabel} = new Function(code
    + ';return {columnsOf:driverScenarioColumns, valueOf:driverScenarioValue, forecast:driverScenarioForecast, effect:driverEffectText, range:driverRangeText, csv:driverScenarioCsv, modelLabel:formatForecastModelLabel};')();

// The three language blocks of the Drivers view.
const blocks = [...source.matchAll(/\n                drivers: \{\n([\s\S]*?)\n                \},\n/g)].map(match =>
    Object.fromEntries([...match[1].matchAll(/^\s+(\w+): "((?:[^"\\]|\\.)*)",$/gm)].map(([, key, value]) => [key, JSON.parse('"' + value + '"')])));
const [en, vi, de] = blocks;
const translator = (catalog, locale) => Object.assign(key => key.startsWith('drivers.') ? catalog[key.slice(8)] ?? key : key === 'sidebar.model_arima' ? 'AutoARIMA' : key, {numberLocale: locale});
const t = translator(en, 'en-US');

// A result as the backend gives it: a promotion worth 262 units, a price that takes 10.9 units per unit.
const units = {used: true, model: 'regression_drivers', method: 'joint', scale: 'units', columns: [
    {name: 'Promotion', type: 'event', planned: true, status: 'estimated', future: [0, 1, 0], effect: 262.12, effect_low: 213.99, effect_high: 310.25, effect_unit: 'units', distinct_from_zero: true, coefficient: 262.12, reference: 0, logged: false},
    {name: 'Price', type: 'level', planned: true, status: 'estimated', future: [21, 21, 22], effect: -10.9, effect_low: -22.96, effect_high: 1.15, effect_unit: 'units', distinct_from_zero: false, coefficient: -10.9, reference: 20, logged: false},
    {name: 'Stores', type: 'level', planned: false, status: 'constant', future: [5, 5, 5]}]};
const percent = {used: true, model: 'regression_drivers', method: 'joint', scale: 'percent', columns: [
    {name: 'Promotion', type: 'event', planned: true, status: 'estimated', future: [0, 1, 0], effect: 29.87, effect_low: 24.71, effect_high: 35.25, effect_unit: 'percent', distinct_from_zero: true, coefficient: 0.261389, reference: 0, logged: false},
    {name: 'Price', type: 'level', planned: true, status: 'estimated', future: [22, 22, 21], effect: -0.1597, effect_low: -0.466, effect_high: 0.1467, effect_unit: 'elasticity', distinct_from_zero: false, coefficient: -0.159653, reference: 3.091, logged: true}]};
const plan = [{date: '2024-07-01', future_forecast: 1060}, {date: '2024-08-01', future_forecast: 1328}, {date: '2024-09-01', future_forecast: 975}];

test('without a change the what-if is the plan', () => {
    assert.deepEqual(forecast(units, plan, {}, 'nonnegative').map(row => [row.scenario, row.change]), [[1060, 0], [1328, 0], [975, 0]]);
    assert.deepEqual(columnsOf(units).map(column => column.name), ['Promotion', 'Price']);     // a driver without an effect cannot be changed
    assert.deepEqual(columnsOf({...units, used: false}), []);                                    // nor a forecast that does not use the drivers
    assert.deepEqual(columnsOf(null), []);
});

test('on the units scale a forecast moves by the effect times the change of the plan', () => {
    const rows = forecast(units, plan, {Promotion: {0: 1, 1: 0}, Price: {2: '24'}}, 'nonnegative');
    assert.deepEqual(rows.map(row => row.scenario), [1060 + 262, 1328 - 262, Math.round(975 - 10.9 * 2)]);
    assert.deepEqual(rows.map(row => row.change), [262, -262, -22]);
    // A forecast with decimals keeps them.
    const fine = forecast(units, plan.map(point => ({...point, future_forecast: point.future_forecast + 0.5})), {Price: {0: '22'}}, 'nonnegative');
    assert.ok(Math.abs(fine[0].scenario - (1060.5 - 10.9)) < 1e-9);
});

test('on the percent scale it moves by a factor, with the price in logarithms', () => {
    const rows = forecast(percent, plan, {Promotion: {0: 1}, Price: {1: '24.2'}}, 'nonnegative');
    assert.equal(rows[0].scenario, Math.round(1060 * Math.exp(0.261389)));
    assert.equal(rows[1].scenario, Math.round(1328 * Math.pow(24.2 / 22, -0.159653)));        // +10 % price, elasticity -0.16
    assert.equal(rows[2].scenario, 975);
});

test('a bias correction stays as it is: the factor acts on the forecast before it', () => {
    // Before correction 1000 (900 without drivers, 100 from the price), corrected by +60 to 1060.
    const corrected = {...percent, baseline: [900, 1200, 950], contributions: [{date: '2024-07-01', Promotion: 0, Price: 100}, {date: '2024-08-01', Promotion: 128, Price: 0}, {date: '2024-09-01', Promotion: 0, Price: 25}]};
    const rows = forecast(corrected, plan, {Promotion: {0: 1}}, 'nonnegative');
    assert.equal(rows[0].scenario, Math.round(1060 + 1000 * (Math.exp(0.261389) - 1)));
    assert.deepEqual(rows.slice(1).map(row => row.scenario), [1328, 975]);
});

test('an entry that is no value leaves the plan as it is', () => {
    for (const edits of [{Price: {0: ''}}, {Price: {0: 'abc'}}, {Promotion: {0: 2}}, {Price: {0: '21'}}, {Stores: {0: '9'}}])
        assert.equal(forecast(units, plan, edits, 'nonnegative')[0].scenario, 1060, JSON.stringify(edits));
    assert.equal(forecast(percent, plan, {Price: {0: '0'}}, 'nonnegative')[0].scenario, 1060);  // no logarithm of zero
    assert.deepEqual(valueOf(percent.columns[1], 0, {Price: {0: '-3'}}), {planned: 22, value: 22, edited: false, valid: false});
    assert.deepEqual(valueOf(units.columns[1], 0, {Price: {0: '23.5'}}), {planned: 21, value: 23.5, edited: true, valid: true});
});

test('a forecast of quantities does not go below zero, a signed one may', () => {
    const edits = {Price: {0: '200'}};
    assert.equal(forecast(units, plan, edits, 'nonnegative')[0].scenario, 0);
    assert.equal(forecast(units, plan, edits, 'signed')[0].scenario, Math.round(1060 - 10.9 * 179));
});

test('an effect is told in the words of its scale', () => {
    assert.equal(effect(units.columns[0], t), '+262.1 units in a period with the event');
    assert.equal(effect(units.columns[1], t), '-10.9 units for each +1');
    assert.equal(effect(percent.columns[0], t), '+29.9 % in a period with the event');
    assert.equal(effect(percent.columns[1], t), '-0.16 % for each +1 %');
    assert.equal(effect(units.columns[2], t), 'Never changed in the history, so no effect can be estimated');
    assert.equal(range(units.columns[0], t), '+214 – +310.3');
    assert.equal(range(percent.columns[1], t), '-0.47 – +0.15');
    assert.equal(range(units.columns[2], t), '—');
    assert.equal(range({...percent.columns[1], effect_high: 0.003}, t), '-0.47 – 0');                // what rounds to nothing has no sign
    assert.equal(range({...percent.columns[1], effect_high: -0.003}, t), '-0.47 – 0');
    // A small effect per unit, such as spend in dollars, keeps two significant digits.
    const spend = {name: 'Spend', type: 'amount', status: 'estimated', effect: 0.257296, effect_low: 0.228595, effect_high: 0.285997, effect_unit: 'units'};
    assert.equal(effect(spend, t), '+0.26 units for each +1');
    assert.equal(range(spend, t), '+0.23 – +0.29');
    assert.equal(effect({...spend, effect: 0.0123}, t), '+0.012 units for each +1');
    assert.equal(effect({...spend, effect: 0.00001234}, t), '0 units for each +1');
    assert.equal(effect(units.columns[0], translator(de, 'de-DE')), '+262,1 Einheiten in einer Periode mit dem Ereignis');
    assert.equal(effect(units.columns[1], translator(vi, 'vi-VN')), '-10,9 đơn vị cho mỗi +1');
});

test('the models that carry drivers have a readable name', () => {
    assert.equal(modelLabel('regression_drivers', t), 'Regression + drivers');
    assert.equal(modelLabel('arima_drivers', t), 'AutoARIMA + drivers');
    assert.equal(modelLabel('arima_drivers', translator(vi, 'vi-VN')), 'AutoARIMA + nhân tố');
    assert.equal(modelLabel('unknown_model', t), 'unknown_model');
});

test('the download holds the changed plan and both forecasts, and no header a spreadsheet would run', () => {
    const edits = {Promotion: {0: 1}};
    const text = csv([{...units.columns[0], name: '=Promo'}, units.columns[1]], forecast(units, plan, edits, 'nonnegative'), {'=Promo': {0: 1}},
        {period: 'Period', plan: 'Forecast (plan)', scenario: 'Forecast (what-if)', change: 'Change'});
    assert.deepEqual(text.split('\r\n'), [
        '"Period","\'=Promo","Price","Forecast (plan)","Forecast (what-if)","Change"',
        '"2024-07-01","1","21","1060","1322","262"', '"2024-08-01","1","21","1328","1328","0"', '"2024-09-01","0","22","975","975","0"']);
});

test('every text of the Drivers view exists in English, Vietnamese and German', () => {
    assert.equal(blocks.length, 3);
    assert.deepEqual(Object.keys(vi), Object.keys(en));
    assert.deepEqual(Object.keys(de), Object.keys(en));
    for (const [key, value] of Object.entries(en)) for (const other of [vi, de]) {
        assert.ok(other[key].trim(), key);
        assert.deepEqual((other[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort(), key);
    }
    const used = new Set([...source.matchAll(/t\('drivers\.(\w+)'\)/g)].map(match => match[1]));
    for (const key of ['effect_units_event', 'effect_units_level', 'effect_percent_event', 'effect_percent_level', 'effect_elasticity', 'type_event', 'type_level', 'type_amount',
        'status_constant', 'status_too_few_changes', 'status_follows_season', 'status_follows_other_driver', 'used_joint', 'used_cleansed', 'used_learned', 'not_used',
        'plan_file', 'plan_none_event', 'plan_none_level', 'plan_none_amount', 'evidence_clear', 'evidence_unclear']) used.add(key);
    for (const key of used) assert.ok(key in en, key);
    for (const key of Object.keys(en)) assert.ok(used.has(key), key + ' is not used');
    for (const value of Object.values(vi)) assert.ok(!/ràng buộc/i.test(value));
});

test('the Drivers view is offered only for a result with drivers', () => {
    assert.ok(source.includes("const detailViews = skuData?.drivers?.columns?.length ? ['summary', 'visualization', 'replay', 'drivers'] : ['summary', 'visualization', 'replay'];"));
    assert.ok(source.includes("const detailView = detailViews.includes(chosenDetailView) ? chosenDetailView : 'summary';"));
    assert.ok(source.includes('<DriversPanel data={skuData} t={t} saved={driverScenarios} />'));
});
