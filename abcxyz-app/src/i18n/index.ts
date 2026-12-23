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
  number: (value: unknown, least?: number, most?: number) => string;
  /** 80 is written 80%, in German 80 %. */
  percent: (value: number, least?: number, most?: number) => string;
  /** "1 item", "36 items" */
  items: (count: number) => string;
  periods: (count: number) => string;
  /** A message from the server or from the check of a file, given in English. */
  message: (english: string) => string;
}

export function translator(lang: LangCode): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  t.number = (value, least = 0, most = 0) => (value != null && Number.isFinite(Number(value)) ? new Intl.NumberFormat(t.numberLocale, { minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) }).format(Number(value)) : '–');
  t.percent = (value, least = 0, most = 0) => new Intl.NumberFormat(t.numberLocale, { style: 'percent', minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) }).format(value / 100);
  t.items = (count) => (count === 1 ? t('page.items_one') : t('page.items_many', { count: t.number(count) }));
  t.periods = (count) => (count === 1 ? t('data.periods_one') : t('data.periods_many', { count: t.number(count) }));
  t.message = (english) => messageIn(lang, english);
  return t;
}
export const useTranslator = (lang: LangCode) => useMemo(() => translator(lang), [lang]);
