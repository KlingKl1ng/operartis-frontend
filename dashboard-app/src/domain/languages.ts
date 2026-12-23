// The languages a person can name in the profile (operartis-language-catalog.js), to search by any of their names.
import type { LangCode } from '../../../app-shared/hooks';

export const MOST_LANGUAGES = 3;
export interface Language { code: string; name: string; search: string }

const catalog = () => ((typeof window === 'undefined' ? undefined : (window as unknown as { OperartisLanguageCatalog?: string[][] }).OperartisLanguageCatalog) ?? []);
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase();

const names = new Map<string, Intl.DisplayNames>();
/** The name of a language in the page's language, or its English one. */
export function languageName(code: string, lang: string): string {
  try {
    if (!names.has(lang)) names.set(lang, new Intl.DisplayNames([lang], { type: 'language', fallback: 'none' }));
    const name = names.get(lang)!.of(code);
    if (name) return name;
  } catch { /* a code or a language the browser does not know */ }
  return catalog().find(([known]) => known === code)?.[1] ?? code;
}

const lists = new Map<string, Language[]>();
export function languages(lang: LangCode): Language[] {
  if (!lists.has(lang)) {
    lists.set(lang, catalog().map(([code, ...others]) => {
      const name = languageName(code, lang);
      return { code, name, search: plain([code, name, languageName(code, code), ...others].join(' ')) };
    }).sort((one, other) => one.name.localeCompare(other.name, lang, { sensitivity: 'base' })));
  }
  return lists.get(lang)!;
}
/** What fits the search; without one, the chosen languages come first. Also a chosen one the list does not have. */
export function findLanguages(lang: LangCode, search: string, chosen: string[]): Language[] {
  const all = languages(lang);
  const extra = chosen.filter((code) => !all.some((one) => one.code === code)).map((code) => { const name = languageName(code, lang); return { code, name, search: plain(`${code} ${name}`) }; });
  const wanted = plain(search.trim());
  const found = [...all, ...extra].filter((one) => one.search.includes(wanted));
  return found.sort((one, other) => (wanted ? Number(other.code === wanted) - Number(one.code === wanted) : Number(chosen.includes(other.code)) - Number(chosen.includes(one.code))));
}
