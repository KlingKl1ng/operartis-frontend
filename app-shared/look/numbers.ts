// Numbers as people write them in a field.
import type { LangCode } from '../hooks';

/**
 * A number as people write it in their language. Dots (Vietnamese, German) or commas (English) between groups of three
 * digits only separate; otherwise either sign stands before the decimals.
 */
export function readNumber(text: string, lang: LangCode): number | null {
  const typed = text.trim().replace(/[\s\u00a0\u202f']/g, '');
  const [group, point] = lang === 'en' ? [',', '.'] : ['.', ','];
  const grouped = new RegExp(`^-?\\d{1,3}(\\${group}\\d{3})+(\\${point}\\d+)?$`).test(typed);
  const plain = grouped ? typed.split(group).join('').replace(point, '.') : typed.replace(',', '.');
  const number = Number(plain);
  return typed !== '' && Number.isFinite(number) ? number : null;
}

/** The same number for a field: groups of three, all its decimals. */
export const writeNumber = (value: number, numberLocale: string) => new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 10 }).format(value);
