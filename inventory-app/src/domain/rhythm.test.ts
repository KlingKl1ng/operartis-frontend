import { describe, expect, test } from 'vitest';
import { translator } from '../i18n';
import { DEFAULT_PARAMS } from './params';
import { everyWords, intervalWords, reviewWords, serviceWords } from './rhythm';

const t = translator('en');
const params = (patch: object) => ({ ...DEFAULT_PARAMS, ...patch });

describe('the rhythm in words', () => {
  test('names the usual review periods and counts the others in days', () => {
    expect([1, 7, 14, 30, 10].map((reviewPeriod) => reviewWords(t, params({ reviewPeriod })))).toEqual(['every day', 'every week', 'every 2 weeks', 'every month', 'every 10 days']);
    expect(everyWords(t, 7)).toBe('Every week');
    expect(everyWords(t, 21)).toBe('Every 21 days');
  });
  test('says an order interval as time, not as a number of reviews', () => {
    const said = (reviewPeriod: number, orderInterval: number) => intervalWords(t, params({ reviewPeriod, orderInterval }));
    expect([said(1, 1), said(7, 1), said(7, 4), said(30, 1), said(30, 2), said(10, 2)]).toEqual(['about every day', 'about every week', 'about every 4 weeks', 'about every month', 'about every 2 months', 'about every 20 days']);
  });
  test('without one review period for all, it counts the reviews', () => {
    expect(intervalWords(t, params({ orderInterval: 2 }), { reviewPeriod: true })).toBe('about once in 2 reviews');
    expect(intervalWords(t, params({}), { orderInterval: true })).toBe(t('page.differs'));
  });
  test('says what the target counts', () => {
    expect(serviceWords(t, params({ serviceLevel: 0.975, serviceMeasure: 'fill' }))).toBe('deliver 97.5% of demand from stock');
    expect(serviceWords(t, params({}), { serviceMeasure: true })).toBe(t('page.service_differs'));
  });
});
