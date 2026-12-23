// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import { timeOf } from '../domain/time';
import { toolOf } from '../domain/tools';
import { de } from './de';
import { en, type Texts } from './en';
import { messageIn } from './messages';
import { vi } from './vi';

const TEXTS: Record<LangCode, Texts> = { en, vi, de };
export type TextKey = KeyOf<Texts>;

export interface Translator extends BaseTranslator<TextKey> {
  number: (value: number) => string;
  /** Of a hundred: 98 is written 98%, in German 98 %. */
  percent: (value: number) => string;
  /** "1 run", "8 runs" */
  count: (what: 'run' | 'day' | 'person', count: number) => string;
  bytes: (size: number) => string;
  /** How long something took: "42s", "3m 12s". */
  duration: (milliseconds: number) => string;
  /** An instant as day and time, in the time zone of the profile. */
  dateTime: (value: string | null | undefined) => string;
  /** Only its day. */
  date: (value: string | null | undefined) => string;
  /** "3 hours ago", "in 5 days" */
  ago: (value: string | null | undefined) => string;
  /** A day of the chart (YYYY-MM-DD): "Mon 21 Dec", or "21 Dec". */
  day: (iso: string, withWeekday?: boolean) => string;
  /** A text whose key is built at run time, or `fallback` when there is none. */
  maybe: (key: string, fallback: string) => string;
  /** The name of a tool by the name the server uses for it. */
  tool: (module: string | null | undefined) => string;
  /** What went wrong, from an error of a request; `otherwise` when it says nothing. */
  error: (error: unknown, otherwise: TextKey) => string;
}

export function translator(lang: LangCode, zone = ''): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  // Days are written the British way in English: "21 December", not "December 21".
  const locale = { en: 'en-GB', vi: 'vi-VN', de: 'de-DE' }[lang];
  const timeZone = zone || undefined;
  const format = typeof window === 'undefined' ? undefined : window.OperartisFormat?.forLanguage(lang);
  const nothing = t('page.nothing');
  const moment = <Told,>(value: string | null | undefined, tell: (iso: string, time: number) => Told): Told | string => {
    const time = timeOf(value);
    return time === null ? value || nothing : tell(new Date(time).toISOString(), time);
  };
  t.number = (value) => new Intl.NumberFormat(t.numberLocale).format(value);
  t.percent = (value) => new Intl.NumberFormat(t.numberLocale, { style: 'percent' }).format(value / 100);
  t.count = (what, count) => t(`count.${what}${count === 1 ? '' : 's'}` as TextKey, { count: t.number(count) });
  t.bytes = (size) => {
    const [value, unit] = size < 1024 ? [size, 'B'] : size < 1024 ** 2 ? [size / 1024, 'KB'] : [size / 1024 ** 2, 'MB'];
    return `${new Intl.NumberFormat(t.numberLocale, { maximumFractionDigits: 1 }).format(value)} ${unit}`;
  };
  t.duration = (milliseconds) => {
    const seconds = Math.max(1, Math.round(milliseconds / 1000));
    const part = (value: number, unit: 'hour' | 'minute' | 'second') => new Intl.NumberFormat(t.numberLocale, { style: 'unit', unit, unitDisplay: 'narrow' }).format(value);
    const parts = seconds < 60 ? [part(seconds, 'second')]
      : seconds < 3600 ? [part(Math.floor(seconds / 60), 'minute'), ...(seconds % 60 ? [part(seconds % 60, 'second')] : [])]
        : [part(Math.floor(seconds / 3600), 'hour'), part(Math.floor((seconds % 3600) / 60), 'minute')];
    return parts.join(' ');
  };
  t.dateTime = (value) => moment(value, (iso) => format?.dateTime(iso, { timeZone }) ?? iso);
  t.date = (value) => moment(value, (_, time) => new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone }).format(time));
  t.ago = (value) => moment(value, (_, time) => {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    const minutes = (time - Date.now()) / 60_000;
    if (Math.abs(minutes) < 60) return relative.format(Math.round(minutes), 'minute');
    return Math.abs(minutes) < 48 * 60 ? relative.format(Math.round(minutes / 60), 'hour') : relative.format(Math.round(minutes / 1440), 'day');
  });
  t.day = (iso, withWeekday) => new Intl.DateTimeFormat(locale, { ...(withWeekday ? { weekday: 'short' } : {}), day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  t.maybe = (key, fallback) => { const text = t(key as TextKey); return text === key ? fallback : text; };
  t.tool = (module) => { const tool = toolOf(module); return tool ? t(`tool.${tool}`) : module || nothing; };
  t.error = (error, otherwise) => {
    const message = error instanceof Error ? error.message : '';
    if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return t('page.connection');
    return message ? messageIn(lang, message) : t(otherwise);
  };
  return t;
}
/** `zone`: the time zone of the profile, '' for the one of the device. */
export const useTranslator = (lang: LangCode, zone: string) => useMemo(() => translator(lang, zone), [lang, zone]);
