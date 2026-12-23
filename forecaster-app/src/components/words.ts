// Amounts of time in words: "6 months", "the last 6 months".
import type { TextKey, Translator } from '../i18n';
import { fmtNumber } from '../domain/format';

export const count = (value: unknown, t: Translator) => fmtNumber(value, 0, 0, t.numberLocale);

const forms = (frequency: string, t: Translator) => {
  const key = ['hourly', 'daily', 'business_daily', 'weekly', 'monthly', 'quarterly', 'yearly'].includes(frequency) ? frequency : 'other';
  return t(`page.units_${key}` as TextKey).split('|');
};
const amount = (value: number | string) => { const number = Number(value); return Number.isFinite(number) ? number : 0; };

/** "1 month", "6 months" */
export const periods = (value: number | string, frequency: string, t: Translator) => {
  const [one, many] = forms(frequency, t);
  return (amount(value) === 1 ? one : many).replace('{count}', count(amount(value), t));
};
/** "the last month", "the last 6 months" */
export const lastPeriods = (value: number | string, frequency: string, t: Translator) => {
  const [, , one, many] = forms(frequency, t);
  return (amount(value) === 1 ? one : many).replace('{count}', count(amount(value), t));
};
