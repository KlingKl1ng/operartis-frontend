import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, test } from 'vitest';
import {
  calendarDatePattern, chartTooltipEntryLabel, chartTooltipLabel, fmtNumber, formatCalendarMessage, fmtValue, formatChartAxis, formatEvaluationValue, formatForecastDate,
  formatForecastHeader, numberLocaleForLanguage, parseCalendarDateInput, partialCalendarDateInput, rowContestMetric,
} from './format';
import { preparedActualChartData } from './replay';

describe('dates', () => {
  const format = formatForecastDate, formatHeader = formatForecastHeader;
  const parse = parseCalendarDateInput, message = formatCalendarMessage;
  const partial = partialCalendarDateInput, datePattern = calendarDatePattern;

  test('Vietnamese and German dates are localized; English keeps ISO calendar order', () => {
    expect(format('2026-02-03', 'vi-VN')).toBe('03/02/2026');
    expect(format('2026-02-03', 'de-DE')).toBe('03.02.2026');
    expect(format('2026-02-03', 'en-US')).toBe('2026-02-03');
    expect(format('2024-02-29', 'vi-VN')).toBe('29/02/2024');
  });

  test('hourly timestamps retain their time, precision and timezone without date shifts', () => {
    expect(format('2026-01-01T00:00:00Z', 'vi-VN')).toBe('01/01/2026 00:00:00Z');
    expect(format('2025-12-31T23:30:00.125-05:00', 'de-DE')).toBe('31.12.2025 23:30:00.125-05:00');
    expect(format('2026-01-01 01:00', 'en-US')).toBe('2026-01-01 01:00');
  });

  test('missing labels and non-ISO values are not guessed or reinterpreted', () => {
    expect(format(null, 'vi-VN')).toBe('');
    expect(format('', 'de-DE')).toBe('');
    expect(format('01/02/2026', 'en-US')).toBe('01/02/2026');
    expect(format('2026', 'vi-VN')).toBe('2026');
  });

  test('calendar entry converts language-specific dates into canonical ISO without rollover', () => {
    expect(parse('03/02/2026', 'vi-VN')).toBe('2026-02-03');
    expect(parse('03.02.2026', 'de-DE')).toBe('2026-02-03');
    for (const locale of ['en-US', 'vi-VN', 'de-DE']) {
      expect(parse('2024-02-29', locale)).toBe('2024-02-29');
      expect(parse('2026-02-29', locale)).toBe(null);
      expect(parse('2026-04-31', locale)).toBe(null);
      expect(parse('', locale)).toBe('');
    }
    expect(parse('02/03/2026', 'en-US')).toBe(null);
    expect(parse('31.12.2026', 'vi-VN')).toBe(null);
    expect(parse('29/02/1900', 'vi-VN')).toBe(null);
    expect(parse('29/02/2000', 'vi-VN')).toBe('2000-02-29');
  });

  // The preview's own cell formatter was removed when the preview moved to observation rows.
  test('conflict dates in a message are shown in the reader\'s date format', () => {
    expect(message('Closed dates: 2026-02-03, 2026-02-04', 'vi-VN')).toBe('Closed dates: 03/02/2026, 04/02/2026');
  });

  test('compact calendar entry follows the displayed date order and produces ISO values', () => {
    expect(parse('20260101', 'en-US')).toBe('2026-01-01');
    expect(parse('20261203', 'en-US')).toBe('2026-12-03');
    expect(parse(' 20240229 ', 'en-US')).toBe('2024-02-29');
    for (const locale of ['vi-VN', 'de-DE']) {
      expect(parse('01012026', locale)).toBe('2026-01-01');
      expect(parse('03122026', locale)).toBe('2026-12-03');
      expect(parse('29022024', locale)).toBe('2024-02-29');
      expect(parse('29022000', locale)).toBe('2000-02-29');
    }
  });

  test('compact calendar entry rejects impossible dates, partial input and excess digits', () => {
    for (const value of ['20260229', '19000229', '20260431', '20260001', '20261301', '20260100', '2026010', '202601011', '2026a101']) {
      expect(parse(value, 'en-US'), value).toBe(null);
    }
    for (const locale of ['vi-VN', 'de-DE']) {
      for (const value of ['29022026', '29021900', '31042026', '01002026', '01132026', '00012026', '0101202', '010120261']) {
        expect(parse(value, locale), `${locale}: ${value}`).toBe(null);
      }
    }
  });

  test('horizontal named and ISO month headers use localized month precision', () => {
    for (const [locale, expected] of [['vi-VN', '01/2021'], ['de-DE', '01.2021'], ['en-US', '2021-01']]) {
      for (const header of ['Jan-21', 'January 2021', 'jan/2021', '2021-01']) {
        expect(formatHeader(header, locale)).toBe(expected);
      }
    }
    expect(formatHeader('Dec-23', 'vi-VN')).toBe('12/2023');
    expect(formatHeader('Dec-69', 'en-US')).toBe('2069-12');
    expect(formatHeader('Jan-70', 'en-US')).toBe('1970-01');
  });

  test('horizontal daily/hourly dates retain precision while non-date headers remain unchanged', () => {
    expect(formatHeader('2024-02-29', 'de-DE')).toBe('29.02.2024');
    expect(formatHeader('2026-01-01T00:15:30+07:00', 'vi-VN')).toBe('01/01/2026 00:15:30+07:00');
    for (const header of ['Item ID', '2021', '2021-13', 'Custom-21', 'Product Jan-21']) {
      expect(formatHeader(header, 'vi-VN')).toBe(header);
    }
  });

  test('progressive date mask preserves unfilled slots in each language', () => {
    for (const [locale, digits, pattern] of [['en-US', '20260101', 'YYYY-MM-DD'], ['vi-VN', '01012026', 'NN/TT/NNNN'], ['de-DE', '01012026', 'TT.MM.JJJJ']]) {
      for (let length = 1; length <= 8; length++) {
        const entered = partial(digits.slice(0, length), locale);
        expect(entered.replace(/\D/g, '')).toBe(digits.slice(0, length));
        expect((entered + pattern.slice(entered.length)).length).toBe(10);
      }
    }
    expect(partial('2', 'en-US') + 'YYYY-MM-DD'.slice(1)).toBe('2YYY-MM-DD');
    expect(partial('20260', 'en-US')).toBe('2026-0');
    expect(partial('2026-01-0', 'en-US')).toBe('2026-01-0');
    expect(partial('invalid', 'en-US')).toBe('invalid');
    expect(partial('202601011', 'en-US')).toBe('202601011');
  });

  test('date format letters and partially filled masks use the selected language', () => {
    expect(datePattern('en-US')).toBe('YYYY-MM-DD');
    expect(datePattern('vi-VN')).toBe('NN/TT/NNNN');
    expect(datePattern('de-DE')).toBe('TT.MM.JJJJ');
    for (const [locale, expected] of [['vi-VN', '01/0T/NNNN'], ['de-DE', '01.0M.JJJJ']]) {
      const entered = partial('010', locale);
      expect(entered + datePattern(locale).slice(entered.length)).toBe(expected);
      expect(parse(partial('01012026', locale), locale)).toBe('2026-01-01');
    }
  });
});

describe('numbers', () => {
  const locale = numberLocaleForLanguage, format = fmtNumber, metric = formatEvaluationValue, axis = formatChartAxis;

  test('selected app language determines grouping and decimal separators', () => {
    expect(format(1999.999, 0, 3, locale('en'))).toBe('1,999.999');
    for (const lang of ['vi', 'de']) expect(format(1999.999, 0, 3, locale(lang))).toBe('1.999,999');
    expect(locale('unknown')).toBe('en-US');
  });

  test('metrics and axes use the same locale while preserving display precision', () => {
    for (const lang of ['vi', 'de']) {
      expect(metric(28.4, 'mape', locale(lang))).toBe('28,4%');
      expect(metric(1234.5, 'rmse', locale(lang))).toBe('1.235');
      expect(format(1234.5, 1, 1, locale(lang))).toBe('1.234,5');
      expect(axis(1234.5, locale(lang))).toBe('1.234,5');
      expect(axis(0.0015, locale(lang))).toBe('1,5E-3');
    }
    expect(metric(28.4, 'mape', locale('en'))).toBe('28.4%');
    expect(metric(43, 'wape', locale('en'))).toBe('43.0%');
    expect(metric(43.04, 'wape', locale('de'))).toBe('43,0%');
  });

  test('zero, negatives and unavailable values retain their meaning', () => {
    expect(format(0, 1, 1, locale('vi'))).toBe('0,0');
    expect(format(-1999.125, 0, 3, locale('de'))).toBe('-1.999,125');
    for (const value of [null, undefined, '-']) expect(format(value, 0, 3, locale('vi'))).toBe('-');
    expect(metric(NaN, 'rmse', locale('de'))).toBe('-');
  });

  test('small errors keep their decimals instead of rounding to 0', () => {
    expect(metric(0.3, 'mae', locale('en'))).toBe('0.30');
    expect(metric(0.3, 'mae', locale('vi'))).toBe('0,30');
    expect(metric(5.94, 'rmse', locale('en'))).toBe('5.94');
    expect(metric(75.66, 'rmse', locale('en'))).toBe('75.7');
    expect(metric(99.96, 'rmse', locale('en'))).toBe('100.0');
    expect(metric(120.4, 'rmse', locale('en'))).toBe('120');
    expect(metric(0, 'mae', locale('en'))).toBe('0.00');
  });

  test('formatting does not change numeric source values or API serialization', () => {
    const row = { forecast: 1999.999, mape: 28.4 };
    const original = JSON.stringify(row);
    for (const lang of ['en', 'vi', 'de']) format(row.forecast, 0, 3, locale(lang));
    expect(JSON.stringify(row)).toBe(original);
  });

  test('shared formatting agrees with forecaster display rules', () => {
    // The script that formats for the other tools of the site.
    const context = { window: {} as Window, Date };
    vm.runInNewContext(readFileSync(new URL('../../../operartis-format.js', import.meta.url), 'utf8'), context);
    const shared = context.window.OperartisFormat!.forLanguage;
    for (const language of ['en', 'vi', 'de']) {
      const locale = numberLocaleForLanguage(language);
      expect(shared(language).number(1999.999)).toBe(fmtNumber(1999.999, 0, 3, locale));
      expect(shared(language).date('2026-01-01T14:30:00Z')).toBe(formatForecastDate('2026-01-01T14:30:00Z', locale));
    }
  });

  test('the measure of a row is the one it was compared by, else the chosen one', () => {
    expect(rowContestMetric({ evaluation_metric: 'mae' })).toBe('mae');
    expect(rowContestMetric({ evaluation_metric: 'mape' }, 'mae')).toBe('rmse');
    expect(rowContestMetric({ evaluation_metric: null }, 'mae')).toBe('mae');
    expect(rowContestMetric(null)).toBe('rmse');
  });
});

describe('chart tooltips', () => {
  const display = preparedActualChartData, label = chartTooltipEntryLabel;

  test('all filling methods use localized Estimation labels only for estimated tooltip values', () => {
    for (const method of ['interpolation', 'forward', 'backward', 'seasonal', 'zero']) {
      for (const [locale, base, train, testLabel] of [['en-US', 'Estimation', 'Train', 'Test'], ['vi-VN', 'Ước tính', 'Huấn luyện', 'Kiểm tra'], ['de-DE', 'Schätzung', 'Training', 'Test']]) {
        for (const [key, suffix] of [['actual_train', train], ['training', train], ['actual_test', testLabel], ['actual', testLabel], ['actual_history', null]] as Array<[string, string | null]>) {
          const point = display([{ [key]: null, prepared_actual: method === 'zero' ? 0 : 105, preparation_method: method }], [key])[0];
          const entry = { dataKey: key, name: 'Actual', payload: point };
          expect(label(entry, false, locale)).toBe(suffix ? `${base} (${suffix})` : base);
          expect(label(entry, true, locale)).toBe(base);
          expect(label({ ...entry, payload: { [key]: 105 } }, false, locale)).toBe('Actual');
          expect(label({ dataKey: 'final_fit', name: 'Fit', payload: point }, false, locale)).toBe('Fit');
        }
      }
    }
  });

  test('a name loses its brackets on a small screen only', () => {
    expect(chartTooltipLabel('Forecast (units)', true)).toBe('Forecast');
    expect(chartTooltipLabel('Forecast (units)', false)).toBe('Forecast (units)');
    expect(chartTooltipLabel(undefined, true)).toBe(undefined);
  });
});

describe('values in the decimals of their history', () => {
  test('whole numbers stand as before, rates keep theirs, and large amounts need none', () => {
    expect(fmtValue(1234.4)).toBe('1,234');
    expect(fmtValue(4.25)).toBe('4.3');
    expect(fmtValue(0.9671, 3)).toBe('0.967');
    expect(fmtValue(87.25, 2)).toBe('87.25');
    expect(fmtValue(187.25, 2)).toBe('187.3');
    expect(fmtValue(-48210.55, 2)).toBe('-48,211');
    expect(fmtValue(0.967, 3, 'de-DE')).toBe('0,967');
  });

  test('a small error is not shown as nothing', () => {
    expect(formatEvaluationValue(0.0123, 'rmse')).toBe('0.012');
    expect(formatEvaluationValue(0.00123, 'mae')).toBe('0.0012');
    expect(formatEvaluationValue(0.53, 'rmse')).toBe('0.53');
    expect(formatEvaluationValue(0, 'rmse')).toBe('0.00');
  });
});
