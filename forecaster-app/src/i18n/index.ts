// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, NUMBER_LOCALES, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import { de } from './de';
import { translateDialog } from './dialog';
import { en, type Texts } from './en';
import { vi } from './vi';

export { NUMBER_LOCALES };
const TEXTS: Record<LangCode, Texts> = { en, vi, de };

export type TextKey = KeyOf<Texts>;

export interface Translator extends BaseTranslator<TextKey> {
  /** A text of the data window or a message from the server, given in English. */
  dialog: (english: string) => string;
}

export function translator(lang: LangCode): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  t.dialog = (english) => translateDialog(english, t.numberLocale);
  return t;
}

export const useTranslator = (lang: LangCode) => useMemo(() => translator(lang), [lang]);
