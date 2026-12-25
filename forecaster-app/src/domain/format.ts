// Numbers and dates as the reader's language writes them. Display only: values
// for calculations and requests stay as they are.
import { translator, type TextKey } from '../i18n';
import { parseForecastHeaderDate } from './frequency';
import { normalizeContestMetric } from './models';
import type { ContestMetric } from './types';

export const numberLocaleForLanguage = (language: string): string => ({ en: 'en-US', vi: 'vi-VN', de: 'de-DE' }[language] || 'en-US');

/** '-' for no value; a text that is not a number is returned as it is. */
export const fmtNumber = (val: unknown, minFrac = 0, maxFrac = 0, locale = 'en-US'): string => {
  if (val === null || val === undefined || val === '-') return '-';
  const num = Number(val);
  if (isNaN(num)) return val as string;
  return num.toLocaleString(locale, { minimumFractionDigits: minFrac, maximumFractionDigits: maxFrac });
};

/** A value of a line with as many decimals as its history has: 0.967 for a yield, 1,204 for units. Large values need none. */
export const fmtValue = (value: number, decimals = 0, locale = 'en-US'): string => {
  const size = Math.abs(value);
  if (!decimals) return fmtNumber(value, 0, size < 10 ? 1 : 0, locale);
  return fmtNumber(value, 0, size >= 1000 ? 0 : size >= 100 ? Math.min(1, decimals) : decimals, locale);
};

export const formatEvaluationValue = (value: unknown, code: unknown, locale = 'en-US'): string => {
  if (value === null || value === undefined || value === '-' || Number.isNaN(Number(value))) return '-';
  if (['mape', 'wape'].includes(String(code || '').toLowerCase())) return `${fmtNumber(value, 1, 1, locale)}%`;
  // An error of 0.4 units is not 0: the smaller the figure, the more decimals it keeps.
  const size = Math.abs(Number(value));
  const decimals = size >= 100 ? 0 : size >= 10 ? 1 : size >= 0.1 || size === 0 ? 2 : size >= 0.01 ? 3 : 4;
  return fmtNumber(value, decimals, decimals, locale);
};

// Format only the calendar text; never reinterpret dates in the browser's
// timezone or change the ISO timestamps used for calculations and requests.
export const formatForecastDate = (value: unknown, locale = 'en-US'): string => {
  if (value == null) return '';
  const text = String(value);
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?=$|[T ])(.*)$/);
  if (!match) return text;
  const [, year, month, day, time] = match;
  const date = locale === 'vi-VN' ? `${day}/${month}/${year}`
    : locale === 'de-DE' ? `${day}.${month}.${year}` : `${year}-${month}-${day}`;
  return date + time.replace(/^T/, ' ');
};

/** The letters shown for a date still to be typed. */
export const calendarDatePattern = (locale: string): string => (
  locale === 'vi-VN' ? 'NN/TT/NNNN' : locale === 'de-DE' ? 'TT.MM.JJJJ' : 'YYYY-MM-DD'
);
/** A date being typed, with the separators put in. */
export const partialCalendarDateInput = (value: unknown, locale: string): string => {
  const text = String(value || '').trim();
  if (!/^[\d./-]*$/.test(text)) return text;
  const digits = text.replace(/\D/g, '');
  if (digits.length > 8) return text;
  const pattern = calendarDatePattern(locale);
  let index = 0, result = '';
  for (const character of pattern) {
    if (index >= digits.length) break;
    result += /[A-Z]/.test(character) ? digits[index++] : character;
  }
  return result;
};
/** A typed date as YYYY-MM-DD; '' for no entry, null when it is not a date. */
export const parseCalendarDateInput = (value: unknown, locale = 'en-US'): string | null => {
  let text = String(value || '').trim();
  if (!text) return '';
  if (/^\d{8}$/.test(text)) {
    // Compact entry follows the displayed date order; requests remain ISO.
    text = locale === 'vi-VN' || locale === 'de-DE'
      ? `${text.slice(4)}-${text.slice(2, 4)}-${text.slice(0, 2)}`
      : `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`;
  }
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const local = iso ? null : text.match(locale === 'vi-VN' ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/ : locale === 'de-DE' ? /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/ : /$^/);
  if (!iso && !local) return null;
  const [year, month, day] = iso ? iso.slice(1).map(Number) : [Number(local![3]), Number(local![2]), Number(local![1])];
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};
/** A message from the server with its ISO dates in the reader's form. */
export const formatCalendarMessage = (message: unknown, locale: string): string => (
  String(message || '').replace(/\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?\b/g, (date) => formatForecastDate(date, locale))
);

// Horizontal columns can represent whole months rather than individual dates.
// Reuse the import parser's year rules, but format only the display label.
export const formatForecastHeader = (value: unknown, locale = 'en-US'): string => {
  const text = String(value ?? '').trim();
  if (/^\d{4}-\d{2}$/.test(text) || /^[a-z]+[\s/-]+(?:\d{2}|\d{4})$/i.test(text)) {
    const timestamp = parseForecastHeaderDate(text);
    if (Number.isFinite(timestamp)) {
      const date = new Date(timestamp);
      const year = String(date.getUTCFullYear()).padStart(4, '0');
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      return locale === 'vi-VN' ? `${month}/${year}` : locale === 'de-DE' ? `${month}.${year}` : `${year}-${month}`;
    }
  }
  return formatForecastDate(value, locale);
};

export const formatChartAxis = (value: number, locale = 'en-US', compact = false): string => new Intl.NumberFormat(locale, {
  notation: Math.abs(value) > 0 && Math.abs(value) < 0.01 ? 'scientific' : compact && Math.abs(value) >= 10000 ? 'compact' : 'standard',
  // Between 0 and 1, where rates are, two decimals would give neighbouring ticks the same figure.
  maximumFractionDigits: Math.abs(value) < 1 ? 3 : 2,
}).format(value);

/** The measure the models of a product were compared by. */
export const rowContestMetric = (row: { evaluation_metric?: string | null } | null | undefined, fallback: string = 'rmse'): ContestMetric => (
  normalizeContestMetric(row && row.evaluation_metric ? row.evaluation_metric : fallback)
);
/** The classes of a figure in the old table: the deciding measure stands out. */
export const contestValueClass = (isContest: boolean): string => (
  isContest
    ? 'text-amber-600 dark:text-amber-400'
    : 'dark:text-slate-300'
);

// --- Chart tooltips ---

/** On a small screen a name loses what it has in brackets. */
export function chartTooltipLabel(name: string, compact: boolean): string;
export function chartTooltipLabel(name: string | undefined, compact: boolean): string | undefined;
export function chartTooltipLabel(name: string | undefined, compact: boolean): string | undefined {
  if (!compact || !name) return name;
  const split = name.indexOf(' (');
  return split > 0 ? name.slice(0, split) : name;
}

export interface ChartTooltipEntry {
  name?: string;
  dataKey?: unknown;
  payload?: { prepared_actual_keys?: string[] } | null;
}
const ESTIMATE_LABELS: Record<string, TextKey> = {
  actual_train: 'charts.est_train',
  training: 'charts.est_train',
  actual_test: 'charts.est_test',
  actual: 'charts.est_test',
  actual_history: 'charts.estimation',
};
/** The name of a value in a tooltip; a filled-in value is called an estimate. */
export const chartTooltipEntryLabel = (entry: ChartTooltipEntry, compact: boolean, locale = 'en-US'): string | undefined => {
  let name = entry.name;
  if (entry.payload?.prepared_actual_keys?.includes(entry.dataKey as string)) {
    const key = ESTIMATE_LABELS[entry.dataKey as string];
    const language = locale.startsWith('vi') ? 'vi' : locale.startsWith('de') ? 'de' : 'en';
    if (key) name = translator(language)(key);
  }
  return chartTooltipLabel(name, compact);
};
