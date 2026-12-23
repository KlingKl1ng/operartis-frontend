import { dialogMessages } from './dialogMessages';

const patterns = Object.keys(dialogMessages).filter((key) => /\{\d+\}/.test(key)).map((key) => ({
  key,
  regex: new RegExp(`^${key.split(/(\{\d+\})/).map((part) => (/\{\d+\}/.test(part) ? '(.*?)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`),
}));

const has = (value: string) => Object.prototype.hasOwnProperty.call(dialogMessages, value);

/** A text of the data window or a message from the server, in the language of the locale. Unknown texts stay as they are. */
export function translateDialog(value: string, locale = 'en-US'): string {
  const language = locale.split('-')[0];
  // A message from the server may turn out not to be text; it then passes through unchanged.
  if (typeof value !== 'string' || (language !== 'vi' && language !== 'de')) return value;
  if (has(value)) return dialogMessages[value][language];
  if (value.includes(' · ')) return value.split(' · ').map((part) => translateDialog(part, locale)).join(' · ');
  if (value.startsWith('Operating calendar: ')) return `${translateDialog('Operating calendar', locale)}: ${translateDialog(value.slice(20), locale)}`;
  const prefixed = value.match(/^([^:]+): (.+)$/);
  if (prefixed) {
    const detail = translateDialog(prefixed[2], locale);
    if (detail !== prefixed[2]) return `${prefixed[1]}: ${detail}`;
  }
  for (const { key, regex } of patterns) {
    const match = value.match(regex);
    if (match) return dialogMessages[key][language].replace(/\{(\d+)\}/g, (_, index) => match[Number(index) + 1]);
  }
  return value;
}
