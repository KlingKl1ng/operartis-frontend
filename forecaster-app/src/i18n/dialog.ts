import type { LangCode } from '../../../app-shared/hooks';
import { dialogMessages } from './dialogMessages';
import { inWordsOf, PLAIN_DIALOG, type OtherType } from './typeWords';

const patterns = Object.keys(dialogMessages).filter((key) => /\{\d+\}/.test(key)).map((key) => ({
  key,
  regex: new RegExp(`^${key.split(/(\{\d+\})/).map((part) => (/\{\d+\}/.test(part) ? '(.*?)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`),
}));

const has = (value: string) => Object.prototype.hasOwnProperty.call(dialogMessages, value);

/** Our own wording for a message, before anything is filled in. */
const wording = (key: string, language: LangCode, type?: OtherType): string => {
  const own = type && Object.prototype.hasOwnProperty.call(PLAIN_DIALOG, key) ? PLAIN_DIALOG[key][language] : undefined;
  const text = own ?? (language === 'en' ? key : dialogMessages[key][language]);
  return type ? inWordsOf(text, language, type) : text;
};

/**
 * A text of the data window or a message from the server, in the language of the locale and, for a forecast that is
 * not about sales, in the words of its type. Unknown texts stay as they are.
 */
export function translateDialog(value: string, locale = 'en-US', type?: OtherType): string {
  const language = locale.split('-')[0] as LangCode;
  // A message from the server may turn out not to be text; it then passes through unchanged.
  if (typeof value !== 'string' || (language !== 'vi' && language !== 'de' && !(language === 'en' && type))) return value;
  if (has(value)) return wording(value, language, type);
  if (value.includes(' · ')) return value.split(' · ').map((part) => translateDialog(part, locale, type)).join(' · ');
  if (value.startsWith('Operating calendar: ')) return `${translateDialog('Operating calendar', locale, type)}: ${translateDialog(value.slice(20), locale, type)}`;
  const prefixed = value.match(/^([^:]+): (.+)$/);
  if (prefixed) {
    const detail = translateDialog(prefixed[2], locale, type);
    if (detail !== prefixed[2]) return `${prefixed[1]}: ${detail}`;
  }
  for (const { key, regex } of patterns) {
    const match = value.match(regex);
    if (match) return wording(key, language, type).replace(/\{(\d+)\}/g, (_, index) => match[Number(index) + 1]);
  }
  return value;
}
