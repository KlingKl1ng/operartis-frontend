// How often stock is checked and orders are placed, in the words of the sentence.
import type { TextKey, Translator } from '../i18n';
import type { Params } from './types';

type Differs = Partial<Record<keyof Params, boolean>>;
const REVIEWS: Record<number, TextKey> = { 1: 'page.review_1', 7: 'page.review_7', 14: 'page.review_14', 30: 'page.review_30' };
const EVERY: Record<number, TextKey> = { 1: 'setup.every_1', 7: 'setup.every_7', 14: 'setup.every_14', 30: 'setup.every_30' };

/** "every week", "every 10 days" */
export function reviewWords(t: Translator, params: Params, mixed: Differs = {}): string {
  if (mixed.reviewPeriod) return t('page.differs');
  const key = REVIEWS[params.reviewPeriod];
  return key ? t(key) : t('page.review_days', { count: t.number(params.reviewPeriod) });
}

/** "Every week", as one of the choices. */
export const everyWords = (t: Translator, days: number) => (EVERY[days] ? t(EVERY[days]) : t('setup.every_days', { count: t.number(days) }));

/** The order interval is a number of reviews; it is said in days, weeks or months where the review period is known. */
export function intervalWords(t: Translator, params: Params, mixed: Differs = {}): string {
  if (mixed.orderInterval) return t('page.differs');
  const count = params.orderInterval;
  if (mixed.reviewPeriod) return count === 1 ? t('page.interval_review') : t('page.interval_reviews', { count: t.number(count) });
  const days = count * params.reviewPeriod;
  if (days === 1) return t('page.interval_day');
  if (days % 30 === 0) return days === 30 ? t('page.interval_month') : t('page.interval_months', { count: t.number(days / 30) });
  if (days % 7 === 0) return days === 7 ? t('page.interval_week') : t('page.interval_weeks', { count: t.number(days / 7) });
  return t('page.interval_days', { count: t.number(days) });
}

/** "keep 95% of cycles free of stockouts" */
export function serviceWords(t: Translator, params: Params, mixed: Differs = {}): string {
  if (mixed.serviceLevel || mixed.serviceMeasure) return t('page.service_differs');
  return t(`page.service_${params.serviceMeasure}` as TextKey, { share: t.percent(params.serviceLevel, 0, 1) });
}
