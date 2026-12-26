import { describe, expect, test } from 'vitest';
import { read as readWorkbook, utils, write } from 'xlsx';
import {
  DEFAULT_FREQUENCY_PROFILES, inferFrequencyFromHeaders, parseForecastCapabilities, parseForecastHeaderDate, readForecastWorksheet, recommendValidationSplit,
} from './frequency';
import type { Frequency, ValidationSplit } from './types';

describe('dates in a file', () => {
  const infer = inferFrequencyFromHeaders, parse = parseForecastHeaderDate, read = readForecastWorksheet;
  const daily = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString());

  test('regular supported calendars use all timestamps, including year-end and leap years', () => {
    expect(infer(daily)).toBe('daily');
    expect(infer(['2020-01-30', '2021-01-30', '2022-01-30'])).toBe('yearly');
    expect(infer(daily.filter((d) => ![0, 6].includes(new Date(d).getUTCDay())))).toBe('business_daily');
    expect(infer(daily.filter((_, i) => i % 7 === 0))).toBe('weekly');
    expect(infer(Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2025, 0, 1, i)).toISOString()))).toBe('hourly');
    for (const [months, name] of [[1, 'monthly'], [3, 'quarterly'], [12, 'yearly']] as const) {
      for (const day of [1, 15]) {
        expect(infer(Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2018, months * i, day)).toISOString()))).toBe(name);
      }
      expect(infer(Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2018, months * i + 1, 0)).toISOString()))).toBe(name);
    }
  });

  test('irregular, missing, duplicate, reversed and unsupported intervals never become monthly', () => {
    for (const headers of [[], ['SKU', ...daily], daily.filter((_, i) => i !== 15), [...daily, daily[39]], [...daily].reverse(), ['2025-01-01', 'bad-date']]) {
      expect(infer(headers)).toBe('unsupported');
    }
    for (const hours of [1 / 60, 3, 48]) {
      expect(infer(Array.from({ length: 20 }, (_, i) => new Date(Date.UTC(2025, 0, 1) + i * hours * 3600000).toISOString()))).toBe('unsupported');
    }
    expect(infer(['2020-01-01', '2020-07-01', '2021-01-01'])).toBe('unsupported');
    expect(infer(['2020-01-01', '2022-01-01', '2024-01-01'])).toBe('unsupported');
  });

  test('date parsing is independent of browser timezone and ambiguous locales', () => {
    for (const [header, expected] of [['2020', '2020-01-01'], ['2020-02', '2020-02-01'], ['January 2021', '2021-01-01'], ['Jan-21', '2021-01-01'], ['2020-02-29 12:30:00', '2020-02-29T12:30:00'], ['2025-01-01T12:30:00+02:00', '2025-01-01T10:30:00']]) {
      expect(parse(header)).toBe(Date.parse(expected + 'Z'));
    }
    for (const header of ['01/02/2025', '2025-02-30', '2025-01-01.1', '2025-01-01 25:00']) expect(Number.isNaN(parse(header))).toBeTruthy();
  });

  for (const [hourly, format, expected] of [[false, 'dd/mm/yyyy', 'daily'], [true, 'yyyy-mm-dd', 'hourly'], [true, 'yyyy-mm-dd hh:mm:ss', 'hourly']]) {
    for (const date1904 of [false, true]) test(`raw Excel timestamps survive ${format}, epoch ${date1904 ? 1904 : 1900}`, () => {
      const start = Date.UTC(2025, 0, 1);
      const timestamps = Array.from({ length: 16 }, (_, i) => start + i * (hourly ? 3600000 : 86400000));
      const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
      const sheet = utils.aoa_to_sheet([['SKU', ...timestamps.map((time) => (time - epoch) / 86400000)], [123, ...timestamps.map(() => 10)]]);
      for (let c = 1; c <= timestamps.length; c++) sheet[utils.encode_cell({ r: 0, c })].z = format;
      sheet.A2.z = '000000';
      const workbook = utils.book_new();
      workbook.Workbook = { WBProps: { date1904 } };
      utils.book_append_sheet(workbook, sheet, 'Data');
      const imported = readWorkbook(write(workbook, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: false, cellNF: true, raw: true });
      const result = read(imported);
      expect(result.headers.slice(1).map(parse)).toStrictEqual(timestamps);
      expect(infer(result.headers.slice(1))).toBe(expected);
      expect(result.rows[0][0]).toBe('000123');
    });
  }

  test('CSV text dates and numeric annual headers are not coerced to Excel serial dates', () => {
    const csv = 'SKU,2020,2021,2022,2023\nA,1,2,3,4';
    const result = read(readWorkbook(csv, { type: 'string', cellDates: false, cellNF: true, raw: true }));
    expect(infer(result.headers.slice(1))).toBe('yearly');
    const ambiguous = read(readWorkbook('SKU,01/02/2025,02/02/2025,03/02/2025\nA,1,2,3', { type: 'string', raw: true }));
    expect(infer(ambiguous.headers.slice(1))).toBe('unsupported');
  });
});

describe('training and test periods', () => {
  const profiles = DEFAULT_FREQUENCY_PROFILES;
  const models = ['ses', 'des', 'tes', 'prophet', 'arima', 'autoces', 'autotheta'];
  const recommend = (total: number, options: Partial<Parameters<typeof recommendValidationSplit>[0]> = {}) => (
    recommendValidationSplit({ total, horizon: 6, models, profile: profiles.monthly, ...options }) as ValidationSplit
  );

  test('five complete six-step evaluations use ten test periods, retaining the remaining history', () => {
    expect(recommend(36)).toStrictEqual({ train: 26, test: 10, minimumTrain: 24, evaluations: 5 });
  });

  test('short history preserves eligible models before increasing evaluation count', () => {
    expect(recommend(32)).toStrictEqual({ train: 24, test: 8, minimumTrain: 24, evaluations: 3 });
    expect(recommend(30)).toStrictEqual({ train: 24, test: 6, minimumTrain: 24, evaluations: 1 });
    expect(recommend(32, { models: ['ses'] })).toStrictEqual({ train: 22, test: 10, minimumTrain: 4, evaluations: 5 });
  });

  test('AutoTBATS needs 16 training periods and AutoMFLES 8, as in the backend', () => {
    expect(recommend(40, { models: ['ses', 'autotbats'] }).minimumTrain).toBe(16);
    expect(recommend(40, { models: ['ses', 'automfles'] }).minimumTrain).toBe(8);
  });

  test('already ineligible models do not block evaluation of other selected models', () => {
    expect(recommend(24)).toStrictEqual({ train: 16, test: 8, minimumTrain: 16, evaluations: 3 });
    expect(recommend(72, { profile: profiles.hourly })).toStrictEqual({ train: 62, test: 10, minimumTrain: 48, evaluations: 5 });
  });

  test('frequency-specific seasonal and Prophet training floors are respected', () => {
    for (const [frequency, minimum] of [['hourly', 336], ['daily', 14], ['business_daily', 10], ['weekly', 104], ['monthly', 24], ['quarterly', 8], ['yearly', 8]] as Array<[Frequency, number]>) {
      const result = recommend(minimum + 8, { profile: profiles[frequency], models: ['tes', 'prophet'] });
      expect(result).toStrictEqual({ train: minimum, test: 8, minimumTrain: minimum, evaluations: 3 });
    }
    expect(recommend(12, { profile: profiles.yearly, models: ['tes'] }).minimumTrain).toBe(4);
  });

  test('forecast and capability limits bound the recommendation', () => {
    expect(recommend(36, { horizon: 8 })).toStrictEqual({ train: 24, test: 12, minimumTrain: 24, evaluations: 5 });
    expect(recommend(36, { maxEvaluations: 3 })).toStrictEqual({ train: 28, test: 8, minimumTrain: 24, evaluations: 3 });
    const result = recommend(120, { horizon: 60 });
    expect(result.test).toBe(60);
    expect(result.evaluations).toBe(1);
  });

  test('daily sixty-period forecasts retain four extra validation origins', () => {
    expect(profiles.daily.max_test_horizon).toBe(184);
    expect(profiles.business_daily.max_test_horizon).toBe(184);
    expect(profiles.daily.max_forecast_horizon).toBe(180);
    expect(profiles.business_daily.max_forecast_horizon).toBe(180);
    expect(recommend(730, { horizon: 60, profile: profiles.daily })).toStrictEqual({
      train: 666, test: 64, minimumTrain: 16, evaluations: 5,
    });
    expect(recommend(730, { horizon: 60, profile: profiles.business_daily })).toStrictEqual({
      train: 666, test: 64, minimumTrain: 16, evaluations: 5,
    });
  });

  test('daily 180-period forecasts use the full 184-period validation cap', () => {
    expect(recommend(730, { horizon: 180, profile: profiles.daily })).toStrictEqual({
      train: 546, test: 184, minimumTrain: 16, evaluations: 5,
    });
    expect(recommend(730, { horizon: 180, profile: profiles.business_daily })).toStrictEqual({
      train: 546, test: 184, minimumTrain: 16, evaluations: 5,
    });
    expect(recommend(730, { horizon: 181, profile: profiles.daily })).toBe(null);
  });

  test('incomplete input or impossible full-horizon validation has no recommendation', () => {
    for (const options of [{ horizon: 0 }, { horizon: 6.5 }, { horizon: 61 }, { profile: undefined }]) expect(recommend(36, options)).toBe(null);
    expect(recommend(9)).toBe(null);
    expect(recommend(241)).toBe(null);
  });

  test('LightGBM needs its lag window and 8 more training periods, as in the backend', () => {
    expect(recommend(40, { models: ['ses', 'lightgbm'] }).minimumTrain).toBe(profiles.monthly.mlp_lag_window + 8);
  });
});

describe('what the server can run', () => {
  test('models are read from a list or from their settings, the profiles over the built-in ones', () => {
    const listed = parseForecastCapabilities({
      cloud_forecasting: { enabled: true, available_models: ['ARIMA', { model_type: 'autoces' }, { name: '' }], frequency_profiles: { monthly: { max_forecast_horizon: 24 } } },
      validation_policy: { max_evaluations: 7 },
    });
    expect(listed.cloudEnabled).toBe(true);
    expect(listed.supportedModels).toStrictEqual(['arima', 'autoces']);
    expect(listed.maxValidationEvaluations).toBe(7);
    expect(listed.frequencyProfiles.monthly).toStrictEqual({ ...DEFAULT_FREQUENCY_PROFILES.monthly, max_forecast_horizon: 24 });
    expect(listed.frequencyProfiles.daily).toStrictEqual(DEFAULT_FREQUENCY_PROFILES.daily);
    expect(parseForecastCapabilities({ models: { arima: { available: true }, mlp: { available: false } } }).supportedModels).toStrictEqual(['arima']);
    expect(parseForecastCapabilities(null)).toStrictEqual({ cloudEnabled: false, supportedModels: [], maxValidationEvaluations: 5, frequencyProfiles: DEFAULT_FREQUENCY_PROFILES, combines: false });
  });
});
