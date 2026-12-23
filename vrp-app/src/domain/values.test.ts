import { describe, expect, test } from 'vitest';
import { costChange } from './library';
import type { SavedScenarioVersion } from './types';
import { clock, readClock, readNumber, readPlace, writeNumber, writePlace } from './values';

describe('times', () => {
  test('are read as people type them', () => {
    expect(['8', '8:30', '08.30', '0830', '24:15'].map(readClock)).toEqual([28800, 30600, 30600, 30600, 87300]);
    expect(['', 'x', '8:75', '49:00', '8:3'].map(readClock)).toEqual([null, null, null, null, null]);
  });
  test('are written with two digits, also after midnight', () => { expect([clock(28800), clock(87300)]).toEqual(['08:00', '24:15']); });
});

describe('numbers', () => {
  test('follow the language: its sign for thousands never becomes a decimal one', () => {
    expect([readNumber('1,500', 'en'), readNumber('1.5', 'en'), readNumber('1,5', 'en')]).toEqual([1500, 1.5, 1.5]);
    for (const lang of ['vi', 'de'] as const) expect([readNumber('350.000', lang), readNumber('1,5', lang), readNumber('1.5', lang), readNumber('1.234,5', lang)]).toEqual([350000, 1.5, 1.5, 1234.5]);
    expect([readNumber('', 'en'), readNumber('ten', 'en')]).toEqual([null, null]);
  });
  test.each([['en', 'en-US'], ['vi', 'vi-VN'], ['de', 'de-DE']] as const)('%s: a number written into a field is read back as the same one', (lang, locale) => {
    for (const value of [0, 0.35, 12.5, 999, 1500, 7000, 350000, 1234567.89]) expect(readNumber(writeNumber(value, locale), lang), `${value}`).toBe(value);
  });
});

describe('places', () => {
  test('are written latitude first and kept longitude first', () => {
    expect(writePlace([106.6881, 10.8])).toBe('10.8000, 106.6881');
    expect(['10.8, 106.6881', '10.8 106.6881', '10.8;106.6881'].map(readPlace)).toEqual([[106.6881, 10.8], [106.6881, 10.8], [106.6881, 10.8]]);
    expect(['', '10.8', '106.6881, 10.8', 'a, b'].map(readPlace)).toEqual([null, null, null, null]);
  });
});

describe('the saved versions', () => {
  const version = (number: number, total_cost?: number, currency = 'EUR') => ({ id: `v${number}`, version_number: number, latest_plan: total_cost === undefined ? null : { summary: { total_cost, currency } }, summary: {} }) as unknown as SavedScenarioVersion;
  test('a plan is compared with the version before it that has one', () => {
    const versions = [version(3, 90), version(2), version(1, 100)];
    expect(costChange(versions, 0)).toMatchObject({ difference: -10, against: 1, currency: 'EUR' });
    expect(costChange(versions, 1)).toBeNull();
    expect(costChange([version(2, 90, 'VND'), version(1, 100)], 0)).toBeNull();
  });
});
