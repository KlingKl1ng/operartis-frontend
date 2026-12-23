// Texts in the three languages of the site. A tool keeps them as { group: { name: text } }, one file per language;
// a key is written as 'group.name'.
import type { LangCode } from '../hooks';

export const NUMBER_LOCALES: Record<LangCode, string> = { en: 'en-US', vi: 'vi-VN', de: 'de-DE' };

type Groups = Record<string, Record<string, string>>;
export type KeyOf<Texts> = { [Group in keyof Texts]: `${Group & string}.${keyof Texts[Group] & string}` }[keyof Texts];

export interface BaseTranslator<Key extends string> {
  /** The text for a key; {name} in it is replaced by the value of that name. */
  (key: Key, values?: Record<string, string | number>): string;
  lang: LangCode;
  numberLocale: string;
}

const lookUp = (texts: Groups, key: string) => {
  const dot = key.indexOf('.');
  return texts[key.slice(0, dot)]?.[key.slice(dot + 1)];
};

/** A text missing in a language is shown in English. */
export function makeTranslator<Texts extends { [Group in keyof Texts]: Record<string, string> }>(all: Record<LangCode, Texts>, lang: LangCode): BaseTranslator<KeyOf<Texts>> {
  const own = (all[lang] || all.en) as unknown as Groups;
  const english = all.en as unknown as Groups;
  const t = ((key: string, values?: Record<string, string | number>) => {
    const text = lookUp(own, key) ?? lookUp(english, key) ?? key;
    return values ? text.replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match)) : text;
  }) as BaseTranslator<KeyOf<Texts>>;
  t.lang = lang;
  t.numberLocale = NUMBER_LOCALES[lang] || 'en-US';
  return t;
}
