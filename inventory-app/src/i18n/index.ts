// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import { de } from './de';
import { en, type Texts } from './en';
import { messageIn } from './messages';
import { vi } from './vi';

const TEXTS: Record<LangCode, Texts> = { en, vi, de };
export type TextKey = KeyOf<Texts>;

export interface Translator extends BaseTranslator<TextKey> {
  number: (value: number | null | undefined, least?: number, most?: number) => string;
  /** 0.95 is written 95%, in German 95 %. */
  percent: (share: number | null | undefined, least?: number, most?: number) => string;
  date: (value: string | null | undefined) => string;
  dateTime: (value: string) => string;
  /** "1 product", "36 products" */
  products: (count: number) => string;
  days: (count: number) => string;
  /** A message from the server or from the check of a file, given in English. */
  message: (english: string) => string;
}

export function translator(lang: LangCode): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  const digits = (least: number, most: number) => ({ minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) });
  const format = typeof window === 'undefined' ? undefined : window.OperartisFormat?.forLanguage(lang);
  t.number = (value, least = 0, most = 0) => (value != null && Number.isFinite(value) ? new Intl.NumberFormat(t.numberLocale, digits(least, most)).format(value === 0 ? 0 : value) : '–');
  t.percent = (share, least = 0, most = 0) => (share != null && Number.isFinite(share) ? new Intl.NumberFormat(t.numberLocale, { style: 'percent', ...digits(least, most) }).format(share) : '–');
  t.date = (value) => (value == null ? '' : format?.date(value) ?? String(value));
  t.dateTime = (value) => format?.dateTime(value) ?? value;
  t.products = (count) => (count === 1 ? t('page.products_one') : t('page.products_many', { count: t.number(count) }));
  t.days = (count) => (count === 1 ? t('page.days_one') : t('page.days_many', { count: t.number(count) }));
  t.message = (english) => messageIn(lang, english);
  return t;
}
export const useTranslator = (lang: LangCode) => useMemo(() => translator(lang), [lang]);
