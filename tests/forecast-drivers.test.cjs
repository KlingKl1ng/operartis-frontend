const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const XLSX = require('../vendor/xlsx-0.18.5.full.min.js');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const dates = source.slice(source.indexOf('const DEFAULT_FREQUENCY_PROFILES ='), source.indexOf('const parseForecastCapabilities ='));
const mapping = source.slice(source.indexOf('const suggestForecastMapping ='), source.indexOf('const datasetRequest ='));
const {templateFiles, templateFormat, templateDrivers, candidates, config, unread, append, upload, previewRows, forPreview} = new Function('XLSX', dates + mapping
    + ';return {templateFiles:FORECAST_TEMPLATE_FILES, templateFormat:forecastTemplateFormat, templateDrivers:forecastTemplateDrivers, candidates:forecastDriverCandidates, config:forecastDriverConfig, unread:forecastUnreadPlanRows, append:appendForecastSourceForm, upload:readForecastUpload, previewRows:verticalForecastPreviewRows, forPreview:preparationMapping};')(XLSX);
const context = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../forecast-dialog-i18n.js'), 'utf8'), context);
const tr = context.window.ForecastDialogI18n.translate;

// Two items, three months of sales and two planned months each.
const CSV = ['Item ID,Date,Quantity,Promotion,Price,Region,Note',
    'A,2026-01-01,10,0,9.5,1,first', 'A,2026-02-01,14,1,9.5,1,', 'A,2026-03-01,11,,9.9,1,', 'A,2026-04-01,,1,9.9,1,', 'A,2026-05-01,,,9.9,1,',
    'B,2026-01-01,20,0,4,2,', 'B,2026-02-01,26,1,4,2,', 'B,2026-03-01,21,0,4.2,2,', 'B,2026-04-01,,1,4.2,2,', 'B,2026-05-01,,0,4.2,2,'].join('\n');
const read = (text = CSV) => upload(XLSX.read(new TextEncoder().encode(text), {type:'array', cellDates:false, cellNF:true, raw:true}));
const form = () => { const fields = {}; return {fields, append:(key, value) => { fields[key] = value; }}; };

test('the numeric columns that are not mapped can be drivers, and 0/1 columns can be events', () => {
    const data = read();
    assert.equal(data.format, 'vertical');
    assert.deepEqual(data.mapping, {sku:'Item ID', date:'Date', value:'Quantity'});
    assert.deepEqual(candidates(data), [
        {header:'Promotion', column:3, binary:true, amount:true, zeroShare:4 / 6}, {header:'Price', column:4, binary:false, amount:false, zeroShare:0},
        {header:'Region', column:5, binary:false, amount:false, zeroShare:0}]);
    // Text is no driver; neither is a column without a value, nor one that is mapped.
    assert.ok(!candidates(data).some(candidate => candidate.header === 'Note'));
    assert.deepEqual(candidates({...data, mapping:{...data.mapping, value:'Price'}}).map(candidate => candidate.header), ['Quantity', 'Promotion', 'Region']);
    assert.deepEqual(candidates({...data, format:'horizontal'}), []);
    assert.deepEqual(candidates(null), []);
});

test('a date column is not offered as a driver', () => {
    const sheet = XLSX.utils.aoa_to_sheet([['Item ID', 'Date', 'Quantity', 'Delivered', 'Promotion'],
        ['A', new Date(Date.UTC(2026, 0, 1)), 10, new Date(Date.UTC(2026, 0, 9)), 1], ['A', new Date(Date.UTC(2026, 1, 1)), 12, new Date(Date.UTC(2026, 1, 9)), 0]], {cellDates:false});
    for (const cell of ['B2', 'B3', 'D2', 'D3']) sheet[cell].z = 'yyyy-mm-dd';
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Data');
    const data = upload(XLSX.read(XLSX.write(book, {type:'buffer', bookType:'xlsx'}), {type:'buffer', cellDates:false, cellNF:true, raw:true}));
    assert.deepEqual(candidates(data).map(candidate => candidate.header), ['Promotion']);
});

test('the request names drivers by their position in the file', () => {
    const data = read();
    assert.equal(config(data), null);
    assert.equal(config({...data, drivers:{columns:[], scale:'percent'}}), null);
    const drivers = {scale:'percent', columns:[{header:'Promotion', type:'event'}, {header:'Price', type:'level', direction:'lowers'}]};
    const expected = {scale:'percent', columns:[{column:3, type:'event'}, {column:4, type:'level', direction:'lowers'}]};
    assert.deepEqual(config({...data, drivers}), expected);
    // A column that is mapped, or no longer in the file, is left out; so are drivers of a horizontal file.
    assert.deepEqual(config({...data, mapping:{...data.mapping, value:'Price'}, drivers}).columns, [{column:3, type:'event'}]);
    assert.deepEqual(config({...data, drivers:{columns:[{header:'Gone', type:'level'}, {header:'Region'}]}}), {scale:'units', columns:[{column:5, type:'level'}]});
    assert.equal(config({...data, format:'horizontal', drivers}), null);

    const run = form();
    append(run, {...data, file:'file', drivers});
    assert.deepEqual(JSON.parse(run.fields.drivers), expected);
    assert.equal(run.fields.quantity_col_idx, 2);
    const plain = form();
    append(plain, {...data, file:'file'});
    assert.ok(!('drivers' in plain.fields));
    // The preview and a saved dataset read the file the same way.
    assert.deepEqual(forPreview({...data, drivers}), {data_format:'vertical', sku_col_idx:0, date_col_idx:1, quantity_col_idx:2, drivers:expected});
    assert.ok(!('drivers' in forPreview(data)));
});

test('rows with a driver value and no quantity are counted as possible plans', () => {
    const data = read();
    assert.equal(unread(data, candidates(data)), 4);
    assert.equal(unread(data, []), 0);
    assert.equal(unread(read(CSV.replace(/,,/g, ',5,')), candidates(data)), 0);
});

test('the preview shows the driver values beside each row once they are used', () => {
    const data = read();
    assert.deepEqual(previewRows(data)[3], {unique_id:'A', ds:'2026-04-01', quantity:''});
    const rows = previewRows({...data, drivers:{columns:[{header:'Promotion', type:'event'}, {header:'Price', type:'level'}]}});
    assert.deepEqual(rows[1], {unique_id:'A', ds:'2026-02-01', quantity:'14', drivers:['1', '9.5']});
    assert.deepEqual(rows[3], {unique_id:'A', ds:'2026-04-01', quantity:'', drivers:['1', '9.9']});
});

test('the section status and the server messages read in Vietnamese and German', () => {
    assert.equal(tr('2 of 3 columns used · Planned periods: 6', 'vi-VN'), 'Dùng 2 trong 3 cột · Số kỳ có kế hoạch: 6');
    assert.equal(tr('2 of 3 columns used · Planned periods: 6', 'de-DE'), '2 von 3 Spalten verwendet · Geplante Perioden: 6');
    assert.equal(tr('4 rows without a quantity may be plans', 'de-DE'), '4 Zeilen ohne Menge könnten Pläne sein');
    assert.equal(tr('Optional: promotions, prices, events', 'vi-VN'), 'Tùy chọn: khuyến mãi, giá, sự kiện');
    assert.equal(tr('None: last level kept', 'de-DE'), 'Keiner: letztes Niveau bleibt');
    assert.equal(tr('Driver Price is an event: use 1 for a period with the event and 0 or empty for one without.', 'vi-VN'),
        'Nhân tố Price là sự kiện: dùng 1 cho kỳ có sự kiện và 0 hoặc để trống cho kỳ không có.');
    assert.equal(tr('Driver Note must be numeric.', 'de-DE'), 'Der Treiber Note muss numerisch sein.');
    for (const key of Object.keys(context.window.ForecastDialogI18n.messages)) assert.ok(!/ràng buộc/i.test(context.window.ForecastDialogI18n.messages[key].vi), key);
});

test('the section is offered for vertical files with other numeric columns, before the missing-data review', () => {
    const section = source.indexOf("{source.format==='vertical' && driverCandidates.length>0 && <details");
    assert.ok(section > 0 && section < source.indexOf('{gapPreview && <details className="fc-source-foldout"'));
    // A change of drivers asks for a new review and unlinks the saved version.
    assert.ok(source.includes("JSON.stringify([source.mapping,source.preparation,source.format,source.drivers || null])"));
    assert.ok(source.includes("const changeDrivers = drivers => setSources(prev => ({ ...prev, [sourceKey]: { ...prev[sourceKey], versionId:null, drivers } }));"));
    for (const key of ['drivers_used: "Drivers"', 'drivers_used: "Nhân tố tác động"', 'drivers_used: "Treiber"']) assert.ok(source.includes(key), key);
});

test('the template with drivers opens with its promotion and price columns already chosen', async () => {
    assert.equal(templateFiles.drivers, 'Template-Vertical-Drivers.xlsx');
    assert.equal(templateFormat('drivers'), 'vertical');
    assert.equal(templateFormat('horizontal'), 'horizontal');
    const bytes = fs.readFileSync(path.join(__dirname, '../assets/templates', templateFiles.drivers));
    const data = upload(XLSX.read(bytes, {type:'buffer', cellDates:false, cellNF:true, raw:true}), templateFormat('drivers'));
    assert.equal(data.format, 'vertical');
    assert.deepEqual(data.headers, ['Item ID', 'Date', 'Quantity', 'Promotion', 'Price']);
    assert.deepEqual(data.mapping, {sku:'Item ID', date:'Date', value:'Quantity'});
    data.drivers = templateDrivers(data);
    assert.deepEqual(data.drivers, {columns:[{header:'Promotion', type:'event'}, {header:'Price', type:'level'}], scale:'units'});
    // Six items, 36 months of history and six planned months each.
    assert.equal(data.rows.length, 6 * 42);
    assert.equal(unread(data, candidates(data)), 6 * 6);
    const sent = form();
    append(sent, {...data, file:new File([bytes], templateFiles.drivers)});
    assert.deepEqual(JSON.parse(sent.fields.drivers), {columns:[{column:3, type:'event'}, {column:4, type:'level'}], scale:'units'});
    // A template without other numeric columns chooses nothing.
    const plain = upload(XLSX.read(fs.readFileSync(path.join(__dirname, '../assets/templates', templateFiles.vertical)), {type:'buffer', cellDates:false, cellNF:true, raw:true}), 'vertical');
    assert.equal(templateDrivers(plain), undefined);
});

test('the data window offers the template with drivers in every language', () => {
    assert.ok(source.includes(`{ value: 'drivers', labelKey: 'mapping.drivers_format' },`));
    assert.ok(source.includes('{FORECAST_TEMPLATE_CHOICES.map(choice => <option key={choice.value} value={choice.value}>{t(choice.labelKey)}</option>)}'));
    assert.equal([...source.matchAll(/\n +drivers_format: "[^"]+",\n +template_drivers_note: "[^"]+",\n/g)].length, 3);
    // The Drivers section is shown for the template too, so its columns can be seen and changed.
    assert.ok(source.includes("{source.format==='vertical' && driverCandidates.length>0 && <details"));
    const backendCopy = path.join(__dirname, '../../backend/forecasting/templates', templateFiles.drivers);
    if (fs.existsSync(backendCopy)) assert.ok(fs.readFileSync(backendCopy).equals(fs.readFileSync(path.join(__dirname, '../assets/templates', templateFiles.drivers))));
});
