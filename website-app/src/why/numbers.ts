import type { Lang } from '../site/language';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const YEAR = 365.25 * DAY;
const AGE_OF_THE_UNIVERSE = 13.8e9 * YEAR;

const ENDS: Record<Lang, { short: string; endless: string }> = {
  en: { short: 'Under a second', endless: 'Longer than the universe has existed' },
  vi: { short: 'Chưa đến một giây', endless: 'Lâu hơn tuổi của vũ trụ' },
  de: { short: 'Unter einer Sekunde', endless: 'Länger, als das Universum existiert' },
};

const inUnit = (value: number, unit: string, lang: Lang, options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'long', maximumFractionDigits: 0, ...options }).format(value);

/** A time in words, in the largest unit that fits. */
export function duration(seconds: number, lang: Lang): string {
  if (seconds < 1) return ENDS[lang].short;
  if (seconds < MINUTE) return inUnit(seconds, 'second', lang);
  if (seconds < HOUR) return inUnit(seconds / MINUTE, 'minute', lang);
  if (seconds < 2 * DAY) return inUnit(seconds / HOUR, 'hour', lang);
  if (seconds < YEAR) return inUnit(seconds / DAY, 'day', lang);
  if (seconds > AGE_OF_THE_UNIVERSE) return ENDS[lang].endless;
  const years = seconds / YEAR;
  return inUnit(years, 'year', lang, years < 1e6 ? {} : { notation: 'compact', compactDisplay: 'long' });
}

/** A measured time in seconds, to the thousandth. */
export const measured = (milliseconds: number, lang: Lang) => inUnit(Math.max(1, Math.round(milliseconds)) / 1000, 'second', lang, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** All digits of a number, which may break after every group. */
export const digits = (value: bigint, lang: Lang) => value.toLocaleString(lang).replace(/[.,]/g, '$&\u200b');
