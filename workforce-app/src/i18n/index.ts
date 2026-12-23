// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import { clock } from '../domain/roster';
import type { Issue } from '../domain/types';
import { de } from './de';
import { en, type Texts } from './en';
import { messageIn } from './messages';
import { vi } from './vi';

const TEXTS: Record<LangCode, Texts> = { en, vi, de };
export type TextKey = KeyOf<Texts>;
export type Counted = 'person' | 'ward' | 'shift' | 'day' | 'week';

/** How a day is written: "Mon 1 Mar", "Monday 1 March", "1 March 2027", "1 Mar", "Mon", "Mar". */
const DAYS = {
  short: { weekday: 'short', day: 'numeric', month: 'short' }, long: { weekday: 'long', day: 'numeric', month: 'long' }, full: { day: 'numeric', month: 'long', year: 'numeric' },
  plain: { day: 'numeric', month: 'short' }, weekday: { weekday: 'short' }, month: { month: 'short' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export interface Translator extends BaseTranslator<TextKey> {
  number: (value: number, least?: number, most?: number) => string;
  /** 67.1 is written 67.1%, in German 67,1 %. */
  percent: (value: number, most?: number) => string;
  /** Minutes as hours: "7.5 h". */
  hours: (minutes: number) => string;
  /** The same without the unit, for a column that names it. */
  hoursOnly: (minutes: number) => string;
  /** A day (YYYY-MM-DD) in the words of the language. */
  day: (iso: string, style?: keyof typeof DAYS) => string;
  dateTime: (value: string) => string;
  /** Minutes from midnight as a time of day; one on the next day is marked. */
  time: (minutes: number) => string;
  /** "1 person", "8 people" */
  count: (what: Counted, count: number) => string;
  /** A text whose key is built at run time, or `fallback` when there is none. */
  maybe: (key: string, fallback: string) => string;
  /** A message from the server or from the check of a file, given in English. */
  message: (english: string) => string;
  /** What the check of the input found, in one sentence. */
  issue: (issue: Issue) => string;
}

export function translator(lang: LangCode): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  // Days are written the British way in English: "1 March", not "March 1".
  const locale = { en: 'en-GB', vi: 'vi-VN', de: 'de-DE' }[lang];
  const format = typeof window === 'undefined' ? undefined : window.OperartisFormat?.forLanguage(lang);
  const digits = (least: number, most: number) => ({ minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) });
  const days = new Map<string, Intl.DateTimeFormat>();
  t.number = (value, least = 0, most = 0) => new Intl.NumberFormat(t.numberLocale, digits(least, most)).format(value === 0 ? 0 : value);
  t.percent = (value, most = 0) => new Intl.NumberFormat(t.numberLocale, { style: 'percent', ...digits(0, most) }).format(value / 100);
  t.hoursOnly = (minutes) => t.number(minutes / 60, 0, 1);
  t.hours = (minutes) => t('unit.hours', { count: t.hoursOnly(minutes) });
  t.day = (iso, style = 'short') => {
    let how = days.get(style);
    if (!how) { how = new Intl.DateTimeFormat(locale, { ...DAYS[style], timeZone: 'UTC' }); days.set(style, how); }
    return how.format(new Date(`${iso}T00:00:00Z`));
  };
  t.dateTime = (value) => format?.dateTime(value) ?? value;
  t.time = (minutes) => `${clock(minutes)}${minutes >= 1440 ? ' +1' : ''}`;
  t.count = (what, count) => t(`count.${what}${count === 1 ? '' : 's'}` as TextKey, { count: t.number(count) });
  t.maybe = (key, fallback) => { const text = t(key as TextKey); return text === key ? fallback : text; };
  t.message = (english) => messageIn(lang, english, (code) => t.maybe(`breach.${code}`, code));
  t.issue = (issue) => {
    if (/Failed to fetch|NetworkError|Load failed/i.test(issue.message)) return t('notice.connection');
    // The server writes days as in the data; in a sentence they read as everywhere else on the page.
    return t.message(issue.message).replace(/\b\d{4}-\d{2}-\d{2}\b/g, (iso) => (Number.isNaN(Date.parse(iso)) ? iso : t.day(iso, 'full')));
  };
  return t;
}
export const useTranslator = (lang: LangCode) => useMemo(() => translator(lang), [lang]);
