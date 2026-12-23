// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import { clock, clockSpan } from '../domain/values';
import { de } from './de';
import { en, type Texts } from './en';
import { messageIn } from './messages';
import { vi } from './vi';

const TEXTS: Record<LangCode, Texts> = { en, vi, de };
export type TextKey = KeyOf<Texts>;
export type Counted = 'vehicle' | 'depot' | 'customer' | 'type' | 'trip' | 'stop' | 'route';

export interface Translator extends BaseTranslator<TextKey> {
  number: (value: number, least?: number, most?: number) => string;
  /** 0.95 is written 95%, in German 95 %. */
  percent: (share: number) => string;
  /** An amount of the goods with their unit: "57 cases". */
  amount: (value: number, unit: string) => string;
  /** What amounts are counted in; a unit the page does not know is shown as the data write it. */
  unit: (unit: string) => string;
  /** Money without decimals once they no longer matter. */
  money: (value: number, currency: string) => string;
  /** Metres as kilometres. */
  km: (metres: number) => string;
  /** "1 h 49 min" */
  duration: (seconds: number) => string;
  /** Seconds from the start of the planning day as a time of day. */
  clock: (seconds: number) => string;
  span: (span: { start: number; end: number }) => string;
  date: (value: string) => string;
  dateTime: (value: string) => string;
  /** "1 stop", "8 stops" */
  count: (what: Counted, count: number) => string;
  /** A message from the server or from the check of a file, given in English. */
  message: (english: string) => string;
}

export function translator(lang: LangCode): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  const digits = (least: number, most: number) => ({ minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) });
  const format = typeof window === 'undefined' ? undefined : window.OperartisFormat?.forLanguage(lang);
  t.number = (value, least = 0, most = 0) => new Intl.NumberFormat(t.numberLocale, digits(least, most)).format(value === 0 ? 0 : value);
  t.percent = (share) => new Intl.NumberFormat(t.numberLocale, { style: 'percent', maximumFractionDigits: 0 }).format(share);
  t.unit = (unit) => { const key = `unit.${unit.trim().toLowerCase()}` as TextKey; const name = t(key); return name === key ? unit : name; };
  t.amount = (value, unit) => `${t.number(value, 0, 2)} ${t.unit(unit)}`;
  t.money = (value, currency) => {
    const whole = Math.abs(value) >= 1000 ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {};
    try { return new Intl.NumberFormat(t.numberLocale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...whole }).format(value); } catch { return `${t.number(value, 0, 2)} ${currency}`; }
  };
  t.km = (metres) => `${t.number(metres / 1000, 0, metres < 99950 ? 1 : 0)} km`;
  t.duration = (seconds) => {
    const total = Math.round(seconds / 60);
    const [hours, minutes] = [Math.floor(total / 60), total % 60];
    return t(!hours ? 'time.minutes' : minutes ? 'time.both' : 'time.hours', { hours: t.number(hours), minutes });
  };
  t.clock = clock;
  t.span = clockSpan;
  t.date = (value) => format?.date(value) ?? value;
  t.dateTime = (value) => format?.dateTime(value) ?? value;
  t.count = (what, count) => t(`count.${what}${count === 1 ? '' : 's'}` as TextKey, { count: t.number(count) });
  t.message = (english) => messageIn(lang, english);
  return t;
}
export const useTranslator = (lang: LangCode) => useMemo(() => translator(lang), [lang]);
