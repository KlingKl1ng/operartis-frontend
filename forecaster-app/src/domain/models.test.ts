import { afterEach, describe, expect, test, vi } from 'vitest';
import { translator } from '../i18n';
import {
  FORECAST_MODEL_GROUPS, KNOWN_FORECAST_MODELS_KEY, OPT_IN_FORECAST_MODELS_KEY, SELECTABLE_FORECAST_MODELS, VISIBLE_FORECAST_MODELS_KEY,
  availableVisibleForecastModels, deriveModelType, formatForecastModelLabel, formatForecastModelList, isAdvancedModelType, readVisibleForecastModels,
  writeVisibleForecastModels,
} from './models';

afterEach(() => { vi.unstubAllGlobals(); });

describe('which models are listed', () => {
  const load = (stored: Record<string, string[]>) => {
    vi.stubGlobal('localStorage', { getItem: (key: string) => (key in stored ? JSON.stringify(stored[key]) : null) });
    return { visible: readVisibleForecastModels(), all: SELECTABLE_FORECAST_MODELS };
  };
  const VISIBLE = 'fc-visible-forecast-models-v1';
  const KNOWN = 'fc-known-forecast-models-v1';
  const OPTED = 'fc-opt-in-forecast-models-v1';
  const OPT_IN = ['lightgbm', 'autotbats', 'automfles'];

  test('LightGBM, AutoTBATS and AutoMFLES can be chosen, and are the only opt-in models', () => {
    const { all } = load({});
    expect(all.filter((option) => option.optIn).map((option) => option.value)).toStrictEqual(OPT_IN);
    expect(all.filter((option) => option.optIn).every((option) => !option.disabled && option.advanced)).toBeTruthy();
  });

  test('a new visitor does not get the opt-in models', () => {
    const { visible, all } = load({});
    expect(visible).toStrictEqual(all.map((option) => option.value).filter((value) => !OPT_IN.includes(value)));
  });

  test('a list saved while the opt-in models could not be chosen does not switch them on', () => {
    // Every visitor has such a list: the page saved all models, disabled ones included, on its first load.
    const everything = load({}).all.map((option) => option.value);
    const { visible } = load({ [VISIBLE]: everything, [KNOWN]: everything });
    expect(visible).toStrictEqual(everything.filter((value) => !OPT_IN.includes(value)));
  });

  test('the other models keep following the saved list', () => {
    const { visible } = load({ [VISIBLE]: ['ses', 'arima'], [KNOWN]: ['ses', 'des', 'arima'] });
    expect(visible.includes('ses') && visible.includes('arima') && !visible.includes('des')).toBeTruthy();
    expect(visible.includes('croston'), 'a model added since the list was saved is shown').toBeTruthy();
    expect(OPT_IN.every((value) => !visible.includes(value))).toBeTruthy();
  });

  test('an opt-in model is listed once the user has switched it on', () => {
    const everything = load({}).all.map((option) => option.value);
    const { visible } = load({ [VISIBLE]: ['ses'], [KNOWN]: everything, [OPTED]: ['autotbats'] });
    expect(visible).toStrictEqual(['ses', 'autotbats']);
  });

  test('LightGBM is in the machine-learning group and says why it is off by default', () => {
    const { visible, all } = load({});
    const option = all.find((item) => item.value === 'lightgbm')!;
    expect(option && option.optIn && !option.disabled && option.advanced).toBeTruthy();
    expect(option.group).toBe('neural');
    expect(option.optInNoteKey).toBe('settings.models_opt_in_no_gain');
    expect(!visible.includes('lightgbm')).toBeTruthy();
    expect(load({ [OPTED]: ['lightgbm'] }).visible.includes('lightgbm')).toBeTruthy();
    for (const lang of ['en', 'vi', 'de'] as const) expect(translator(lang)('settings.models_opt_in_no_gain')).not.toBe('settings.models_opt_in_no_gain');
  });

  test('the machine-learning group explains LightGBM in every language', () => {
    for (const lang of ['en', 'vi', 'de'] as const) {
      expect(translator(lang)('sidebar.model_group_neural_note')).toMatch(/LightGBM/);
      expect(translator(lang)('sidebar.model_lightgbm')).toBe('LightGBM');
    }
    expect(FORECAST_MODEL_GROUPS.find((group) => group.id === 'neural')!.noteKey).toBe('sidebar.model_group_neural_note');
  });

  test('a saved choice comes back, and blocked storage changes nothing', () => {
    const stored: Record<string, string> = {};
    vi.stubGlobal('localStorage', { getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value; } });
    writeVisibleForecastModels(['ses', 'autotbats']);
    expect(Object.keys(stored)).toStrictEqual([VISIBLE_FORECAST_MODELS_KEY, KNOWN_FORECAST_MODELS_KEY, OPT_IN_FORECAST_MODELS_KEY]);
    expect(readVisibleForecastModels()).toStrictEqual(['ses', 'autotbats']);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    writeVisibleForecastModels(['ses']);
    expect(readVisibleForecastModels().includes('des')).toBe(true);
  });
});

describe('names and selections', () => {
  const modelLabel = formatForecastModelLabel, t = translator('en');

  test('the models that carry drivers have a readable name', () => {
    expect(modelLabel('regression_drivers', t)).toBe('Regression + drivers');
    expect(modelLabel('arima_drivers', t)).toBe('AutoARIMA + drivers');
    expect(modelLabel('arima_drivers', translator('vi'))).toBe('AutoARIMA + nhân tố');
    expect(modelLabel('unknown_model', t)).toBe('unknown_model');
  });

  test('a list of models is named in its order, else by the one model of the run', () => {
    expect(formatForecastModelList(['ses', 'lightgbm'], null, t)).toBe(`${t('sidebar.model_ses')}, LightGBM`);
    expect(formatForecastModelList([], 'arima', t)).toBe(t('sidebar.model_arima'));
    expect(formatForecastModelList(null, null, t)).toBe('—');
  });

  test('advanced models are offered once the server says it runs them', () => {
    expect(availableVisibleForecastModels({ status: 'loading', supportedModels: [], cloudEnabled: true }, ['ses', 'arima'])).toStrictEqual(['ses']);
    expect(availableVisibleForecastModels({ status: 'ready', supportedModels: ['arima'], cloudEnabled: false }, ['ses', 'arima', 'autoces'])).toStrictEqual(['ses', 'arima']);
    expect(availableVisibleForecastModels({ status: 'ready', supportedModels: ['advanced_auto'], cloudEnabled: false }, ['autoces', 'autoets'])).toStrictEqual(['autoces']);
    expect(deriveModelType(['ses'])).toBe('ses');
    expect(deriveModelType(['des', 'ses'])).toBe('custom');
    expect(isAdvancedModelType('custom', ['ses', 'arima'])).toBe(true);
    expect(isAdvancedModelType('arima', ['ses'])).toBe(false);
    expect(isAdvancedModelType('advanced_auto')).toBe(true);
  });
});
