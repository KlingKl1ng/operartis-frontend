// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, NUMBER_LOCALES, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import type { ForecastType } from '../domain/types';
import { de } from './de';
import { translateDialog } from './dialog';
import { en, type Texts } from './en';
import { inWordsOf, ownText, TYPE_NAMES } from './typeWords';
import { vi } from './vi';

export { NUMBER_LOCALES };
const TEXTS: Record<LangCode, Texts> = { en, vi, de };

export type TextKey = KeyOf<Texts>;

export interface Translator extends BaseTranslator<TextKey> {
  /** A text of the data window or a message from the server, given in English. */
  dialog: (english: string) => string;
}

/** The texts in a language and in the words of a forecast type. The texts as they are written speak of sales. */
export function translator(lang: LangCode, type: ForecastType = 'sales'): Translator {
  const base = makeTranslator(TEXTS, lang);
  if (type === 'sales') {
    const t = base as Translator;
    t.dialog = (english) => translateDialog(english, t.numberLocale);
    return t;
  }
  const known = new Map<TextKey, string>();
  const wording = (key: TextKey) => {
    let text = known.get(key);
    if (text == null) known.set(key, text = TYPE_NAMES.test(key) ? base(key) : ownText(key, lang, type) ?? inWordsOf(base(key), lang, type));
    return text;
  };
  const t = ((key, values) => (values ? wording(key).replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match)) : wording(key))) as Translator;
  t.lang = base.lang;
  t.numberLocale = base.numberLocale;
  t.dialog = (english) => translateDialog(english, t.numberLocale, type);
  return t;
}

export const useTranslator = (lang: LangCode, type?: ForecastType) => useMemo(() => translator(lang, type), [lang, type]);
