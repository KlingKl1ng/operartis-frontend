import { describe, expect, test } from 'vitest';
import type { ForecastResult } from '../domain/types';
import { buildTimeline, changeFrom, dayKey, outlook, stripOf } from './timeline';

const point = (date: string, value: number | null) => ({ date, value });
const histories = new Map([
  ['A', [point('2024-01-01', 10), point('2024-02-01', 20), point('2024-03-01', null), point('2024-04-01', 40)]],
  ['B', [point('2024-03-01', 3), point('2024-04-01', 4)]],
]);
const result = {
  sku: 'A',
  forecast_data: [
    { date: '2024-01-01T00:00:00', actual_history: 10 }, { date: '2024-02-01T00:00:00', actual_history: 20 },
    { date: '2024-03-01T00:00:00', actual_history: null, prepared_actual: 30 }, { date: '2024-04-01T00:00:00', actual_history: 40 },
    { date: '2024-05-01T00:00:00', future_forecast: 50, quantiles: [40, 45, 50, 55, 60] }, { date: '2024-06-01T00:00:00', future_forecast: 55 },
  ],
  validation_data: [{ date: '2024-04-01T00:00:00', actual: 40, val_forecast: 35 }],
} as unknown as ForecastResult;

describe('the time line all items share', () => {
  test('a period counts once, with or without its time of day; hours stay apart', () => {
    expect(dayKey('2024-01-01T00:00:00')).toBe('2024-01-01');
    expect(dayKey('2024-01-01 00:00:00')).toBe('2024-01-01');
    expect(dayKey('2024-01-01T13:00:00')).toBe('2024-01-01T13:00:00');
    expect(buildTimeline(histories, [result]).dates).toEqual(['2024-01-01', '2024-02-01', '2024-03-01', '2024-04-01', '2024-05-01', '2024-06-01']);
  });

  test('it knows where the forecast starts and which periods were tested', () => {
    expect(buildTimeline(histories, [result])).toMatchObject({ forecastFrom: 4, testedFrom: 3, testedTo: 3 });
    expect(buildTimeline(histories, null)).toMatchObject({ forecastFrom: 4, testedFrom: null, testedTo: null });
    expect(buildTimeline(new Map(), null)).toMatchObject({ dates: [], forecastFrom: 0 });
  });

  test('an item that starts later stays empty before, and nothing is filled in', () => {
    const line = buildTimeline(histories, [result]);
    expect(stripOf(line, histories.get('B'), null)).toMatchObject({ length: 6, actual: [null, null, 3, 4, null, null], forecast: Array(6).fill(null) });
  });

  test('a result adds its test, its forecast and the widest range', () => {
    const strip = stripOf(buildTimeline(histories, [result]), histories.get('A'), result);
    expect(strip.actual).toEqual([10, 20, 30, 40, null, null]);
    expect(strip.tested).toEqual([null, null, null, 35, null, null]);
    expect(strip.forecast).toEqual([null, null, null, null, 50, 55]);
    expect(strip.band).toEqual([null, null, null, null, [40, 60], null]);
  });
});

describe('the forecast in one figure', () => {
  test('it is compared with as many periods before it', () => {
    const { total, change } = outlook(result);
    expect(total).toBe(105);
    expect(change).toBeCloseTo(105 / 70 - 1);
  });

  test('there is no comparison when the periods before are missing, unknown or add up to nothing', () => {
    const with_ = (points: unknown[]) => outlook({ sku: 'A', forecast_data: points } as unknown as ForecastResult).change;
    expect(with_([{ date: 'a', actual_history: 5 }, { date: 'b', future_forecast: 1 }, { date: 'c', future_forecast: 1 }])).toBeNull();
    expect(with_([{ date: 'a', actual_history: null }, { date: 'b', future_forecast: 1 }])).toBeNull();
    expect(with_([{ date: 'a', actual_history: 0 }, { date: 'b', future_forecast: 1 }])).toBeNull();
    expect(outlook({ sku: 'A' } as ForecastResult)).toEqual({ total: 0, change: null });
  });

  test('on average the change stays the same, and only the figure differs', () => {
    expect(outlook(result, true)).toEqual({ total: 52.5, change: outlook(result).change });
    expect(outlook({ sku: 'A' } as ForecastResult, true)).toEqual({ total: 0, change: null });
  });

  test('after a loss the change is measured on the size of the loss', () => {
    expect(changeFrom([-60, -40], -50)).toBeCloseTo(0.5);
    expect(changeFrom([-60, -40], -200)).toBeCloseTo(-1);
    expect(changeFrom([-60, -40], 30)).toBeCloseTo(1.3);
    expect(changeFrom([-20, 120], 150)).toBeCloseTo(0.5);
    // Gains and losses that nearly cancel out are no base for a share.
    expect(changeFrom([-100, 101], 50)).toBeNull();
    expect(changeFrom([0, 0], 50)).toBeNull();
  });
});
