const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const slice = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
const code = slice('const SELECTABLE_FORECAST_MODELS = [', 'const FORECAST_MODEL_GROUPS =')
    + slice("const VISIBLE_FORECAST_MODELS_KEY =", 'const HEAVY_SELECTABLE_MODELS =');
const load = (stored) => new Function('localStorage', code
    + '\nreturn {visible: readVisibleForecastModels(), all: SELECTABLE_FORECAST_MODELS};')({
    getItem: (key) => (key in stored ? JSON.stringify(stored[key]) : null),
});
const VISIBLE = 'fc-visible-forecast-models-v1';
const KNOWN = 'fc-known-forecast-models-v1';
const OPTED = 'fc-opt-in-forecast-models-v1';
const OPT_IN = ['lightgbm', 'autotbats', 'automfles'];

test('LightGBM, AutoTBATS and AutoMFLES can be chosen, and are the only opt-in models', () => {
    const {all} = load({});
    assert.deepEqual(all.filter((option) => option.optIn).map((option) => option.value), OPT_IN);
    assert.ok(all.filter((option) => option.optIn).every((option) => !option.disabled && option.advanced));
});
test('a new visitor does not get the opt-in models', () => {
    const {visible, all} = load({});
    assert.deepEqual(visible, all.map((option) => option.value).filter((value) => !OPT_IN.includes(value)));
});
test('a list saved while the opt-in models could not be chosen does not switch them on', () => {
    // Every visitor has such a list: the page saved all models, disabled ones included, on its first load.
    const everything = load({}).all.map((option) => option.value);
    const {visible} = load({[VISIBLE]: everything, [KNOWN]: everything});
    assert.deepEqual(visible, everything.filter((value) => !OPT_IN.includes(value)));
});
test('the other models keep following the saved list', () => {
    const {visible} = load({[VISIBLE]: ['ses', 'arima'], [KNOWN]: ['ses', 'des', 'arima']});
    assert.ok(visible.includes('ses') && visible.includes('arima') && !visible.includes('des'));
    assert.ok(visible.includes('croston'), 'a model added since the list was saved is shown');
    assert.ok(OPT_IN.every((value) => !visible.includes(value)));
});
test('an opt-in model is listed once the user has switched it on', () => {
    const everything = load({}).all.map((option) => option.value);
    const {visible} = load({[VISIBLE]: ['ses'], [KNOWN]: everything, [OPTED]: ['autotbats']});
    assert.deepEqual(visible, ['ses', 'autotbats']);
});
test('LightGBM is in the machine-learning group and says why it is off by default', () => {
    const {visible, all} = load({});
    const option = all.find((item) => item.value === 'lightgbm');
    assert.ok(option && option.optIn && !option.disabled && option.advanced);
    assert.equal(option.group, 'neural');
    assert.equal(option.optInNoteKey, 'settings.models_opt_in_no_gain');
    assert.ok(!visible.includes('lightgbm'));
    assert.ok(load({[OPTED]: ['lightgbm']}).visible.includes('lightgbm'));
    assert.equal((source.match(/models_opt_in_no_gain: "/g) || []).length, 3);
    assert.ok(source.includes("t(option.optInNoteKey || 'settings.models_opt_in')"));
});
test('the machine-learning group explains LightGBM in every language', () => {
    assert.equal((source.match(/model_group_neural_note: "/g) || []).length, 3);
    assert.equal((source.match(/model_lightgbm: "LightGBM"/g) || []).length, 3);
    assert.ok(source.includes("noteKey: 'sidebar.model_group_neural_note'"));
});
