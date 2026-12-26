import { describe, expect, test, vi } from 'vitest';
import {
  belowZero, firstHorizonOf, FORECAST_TYPE_KEY, FORECAST_TYPE_SETTINGS, normalizeForecastType, rateLimitOf, rateLimitsOf, readForecastType, showsAverage, startingChoiceOf, typeFields, writeForecastType,
} from './forecastTypes';

const line = (...values: Array<number | null>) => values.map((value) => ({ value }));

describe('the starting values of a type', () => {
  test('follow the plan: only finance goes below zero, only sales has slow movers, only production holds rates', () => {
    const all = Object.entries(FORECAST_TYPE_SETTINGS);
    // Only a finance forecast starts with all models together; the others keep the best one until the user says otherwise.
    expect(all.filter(([, is]) => is.modelChoice === 'combined').map(([type]) => type)).toStrictEqual(['finance']);
    expect((['monthly', 'quarterly', 'yearly', 'weekly', 'daily'] as const).map((frequency) => startingChoiceOf('finance', frequency))).toStrictEqual(['combined', 'combined', 'best', 'best', 'best']);
    expect(startingChoiceOf('sales', 'monthly')).toBe('best');
    expect(all.map(([type, is]) => [type, is.valueDomain, is.slowMovers, is.limitsRates, is.addsUp])).toStrictEqual([
      ['sales', 'nonnegative', true, false, true], ['production', 'nonnegative', false, true, false], ['finance', 'signed', false, false, false], ['other', 'auto', false, false, false],
    ]);
  });

  test('finance starts with a year, the others with 6 periods, and none with more than half of the history', () => {
    expect(firstHorizonOf('finance', 'monthly', 36)).toBe(12);
    expect(firstHorizonOf('finance', 'quarterly', 20)).toBe(4);
    expect(firstHorizonOf('finance', 'weekly', 100)).toBe(6);
    expect(firstHorizonOf('finance', 'monthly', 18)).toBe(9);
    expect(firstHorizonOf('finance', 'monthly', 36, 10)).toBe(10);
    for (const type of ['sales', 'production', 'other'] as const) expect(firstHorizonOf(type, 'monthly', 36)).toBe(6);
    expect(firstHorizonOf('sales', 'monthly', 9)).toBe(4);
  });

  test('the last choice is remembered, and anything unknown is sales', () => {
    const stored: Record<string, string> = {};
    vi.stubGlobal('localStorage', { getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value; } });
    expect(readForecastType()).toBe('sales');
    writeForecastType('finance');
    expect(readForecastType()).toBe('finance');
    stored[FORECAST_TYPE_KEY] = 'toString';
    expect(readForecastType()).toBe('sales');
    expect(normalizeForecastType(undefined)).toBe('sales');
    vi.unstubAllGlobals();
  });
});

describe('values below zero', () => {
  test('are counted in the lines to forecast only', () => {
    const histories = new Map([['Profit', line(-3, 4, -1, null)], ['Revenue', line(1, 0, 2)], ['Cash', line(-9)]]);
    expect(belowZero(histories, ['Profit', 'Revenue'])).toStrictEqual({ values: 2, lines: 1 });
    expect(belowZero(histories, ['Profit', 'Cash', 'Unknown'])).toStrictEqual({ values: 3, lines: 2 });
    expect(belowZero(histories, ['Revenue'])).toStrictEqual({ values: 0, lines: 0 });
  });
});

describe('rates', () => {
  test('a share between 0 and 1 and a named percentage have a limit', () => {
    expect(rateLimitOf('Yield line 1', line(0.95, 0.97, 1))).toBe(1);
    expect(rateLimitOf('First pass', line(0.9, 0.93))).toBe(1);
    expect(rateLimitOf('OEE', line(71, 74.5))).toBe(100);
    expect(rateLimitOf('Ausschussquote', line(2.1, 3))).toBe(100);
    expect(rateLimitOf('Tỷ lệ đạt', line(92, 95))).toBe(100);
    expect(rateLimitOf('Gross margin %', line(31.2, 33))).toBe(100);
  });

  test('amounts that only happen to be small, and anything below zero, have none', () => {
    expect(rateLimitOf('Downtime hours', line(12, 40))).toBeNull();
    expect(rateLimitOf('Gross margin', line(31.2, 33))).toBeNull();
    expect(rateLimitOf('Share capital', line(50, 50))).toBeNull();
    expect(rateLimitOf('Separate orders', line(40, 60))).toBeNull();
    expect(rateLimitOf('Machine stops', line(0, 1, 1, 0))).toBeNull();
    expect(rateLimitOf('Growth rate', line(-0.1, 0.2))).toBeNull();
    expect(rateLimitOf('Defects per unit', line(0.02, 0.03))).toBeNull();
    expect(rateLimitOf('Yield', line(98, 104))).toBeNull();
    expect(rateLimitOf('Yield', [])).toBeNull();
    expect([...rateLimitsOf(new Map([['OEE', line(70, 71)], ['Output', line(500)]]))]).toStrictEqual([['OEE', 100]]);
  });

  test('a run names its type, and the limits of its own lines that are held to them', () => {
    const rates = new Map([['Yield', 1], ['OEE', 100], ['Scrap %', 100]]);
    expect(typeFields('finance', ['Rent'], rates, new Set())).toStrictEqual([['forecast_type', 'finance']]);
    expect(typeFields('production', ['Yield', 'OEE', 'Output'], rates, new Set(['Yield', 'Scrap %', 'Output']))).toStrictEqual([['forecast_type', 'production'], ['upper_limits', '{"Yield":1}']]);
  });

  test('an average stands where a sum may mean nothing, and never for sales', () => {
    const data = (sku: string, values: number[]) => ({ sku, forecast_data: values.map((actual_history, index) => ({ date: `2025-0${index + 1}-01`, actual_history })) });
    expect(showsAverage('production', data('Output', [500, 510]))).toBe(true);
    expect(showsAverage('other', data('Visits', [500, 510]))).toBe(true);
    expect(showsAverage('finance', data('Revenue', [500, 510]))).toBe(false);
    expect(showsAverage('finance', data('Margin %', [31, 33]))).toBe(true);
    expect(showsAverage('sales', data('Rate', [0.4, 0.6]))).toBe(false);
  });
});
