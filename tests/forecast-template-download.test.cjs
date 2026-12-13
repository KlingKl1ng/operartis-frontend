const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const lists = source.slice(source.indexOf('const FORECAST_TEMPLATE_FILES ='), source.indexOf('const forecastTemplateFormat ='));
const {files, choices} = new Function(lists + ';return {files:FORECAST_TEMPLATE_FILES, choices:FORECAST_TEMPLATE_CHOICES};')();
const menu = source.slice(source.indexOf('const TemplateDownloadMenu ='), source.indexOf('const MappingModal ='));

test('the download menu offers the three templates, in the order of the format list', () => {
    assert.deepEqual(choices.map(choice => choice.value), ['vertical', 'drivers', 'horizontal']);
    assert.deepEqual(Object.keys(files).sort(), ['drivers', 'horizontal', 'vertical']);
    for (const choice of choices) {
        assert.ok(fs.existsSync(path.join(__dirname, '../assets/templates', files[choice.value])), files[choice.value]);
        // Every label is in the three languages.
        const key = choice.labelKey.split('.')[1];
        assert.equal([...source.matchAll(new RegExp(`\\n +${key}: "[^"]+",\\n`, 'g'))].length, 3, key);
    }
    assert.ok(menu.includes('{FORECAST_TEMPLATE_CHOICES.map(choice => <a key={choice.value} role="menuitem"'));
    assert.ok(menu.includes('href={`./assets/templates/${FORECAST_TEMPLATE_FILES[choice.value]}`} download={FORECAST_TEMPLATE_FILES[choice.value]}'));
    assert.ok(menu.includes('data-current={choice.value === current}'));
});

test('the menu is a button with a popup that Escape closes without closing the data window', () => {
    assert.ok(menu.includes('aria-haspopup="menu" aria-expanded={open}'));
    assert.ok(menu.includes("document.addEventListener('keydown', onKey, true);"));
    assert.ok(menu.includes('event.stopPropagation();'));
    assert.ok(source.includes('<TemplateDownloadMenu current={templateFormat} t={t} />'));
    // The single link to the previewed template is gone.
    assert.ok(!source.includes('<a className="fc-source-download"'));
});
