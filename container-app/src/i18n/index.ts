// Texts in the three languages of the site. Keys are written as 'group.name'.
import { useMemo } from 'react';
import type { LangCode } from '../../../app-shared/hooks';
import { makeTranslator, type BaseTranslator, type KeyOf } from '../../../app-shared/look/texts';
import type { Container, Item } from '../domain/types';
import { de } from './de';
import { en, type Texts } from './en';
import { messageIn } from './messages';
import { vi } from './vi';

const TEXTS: Record<LangCode, Texts> = { en, vi, de };
export type TextKey = KeyOf<Texts>;
export type Counted = 'item' | 'unit' | 'stop' | 'container' | 'vehicle';

export interface Translator extends BaseTranslator<TextKey> {
  number: (value: number, least?: number, most?: number) => string;
  /** 67.1 is written 67.1%, in German 67,1 %. */
  percent: (value: number, most?: number) => string;
  /** Millimetres as metres, with centimetres: "11.95". */
  metres: (millimetres: number) => string;
  /** The sides of an item in centimetres: "120 × 80 × 100". */
  sides: (item: Pick<Item, 'length_cm' | 'width_cm' | 'height_cm'>) => string;
  dateTime: (value: string) => string;
  /** "1 unit", "8 units" */
  count: (what: Counted, count: number) => string;
  /** Containers or vehicles, by what the goods go into. */
  boxes: (container: Pick<Container, 'kind'>, count: number) => string;
  /** "Container 2", or "Vehicle 2" */
  box: (container: Pick<Container, 'kind'>, number: number) => string;
  /** The usual name of a standard container, in the language of the page; an own name stays as it is. */
  vehicle: (container: Pick<Container, 'id' | 'name'>) => string;
  /** A message from the server or from the check of a file, given in English. */
  message: (english: string) => string;
}

/** The standard ones with a name that is not the same in every language, as the server names them. */
const STANDARD_NAMES: Record<string, [string, TextKey]> = {
  truck18: ['Box truck 18 t', 'vehicle.truck18'], trailer136: ['Semi-trailer 13.6 m', 'vehicle.trailer136'], '20rf': ['20 ft Reefer', 'vehicle.reefer20'], '40rh': ['40 ft High Cube Reefer', 'vehicle.reefer40'],
};

export const onWheels = (container: Pick<Container, 'kind'>) => container.kind !== 'container';

export function translator(lang: LangCode): Translator {
  const t = makeTranslator(TEXTS, lang) as Translator;
  const digits = (least: number, most: number) => ({ minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) });
  const format = typeof window === 'undefined' ? undefined : window.OperartisFormat?.forLanguage(lang);
  t.number = (value, least = 0, most = 0) => new Intl.NumberFormat(t.numberLocale, digits(least, most)).format(value === 0 ? 0 : value);
  t.percent = (value, most = 0) => new Intl.NumberFormat(t.numberLocale, { style: 'percent', ...digits(most, most) }).format(value / 100);
  t.metres = (millimetres) => t.number(millimetres / 1000, 2, 2);
  t.sides = (item) => [item.length_cm, item.width_cm, item.height_cm].map((side) => t.number(side, 0, 1)).join(' × ');
  t.dateTime = (value) => format?.dateTime(value) ?? value;
  t.count = (what, count) => t(`count.${what}${count === 1 ? '' : 's'}` as TextKey, { count: t.number(count) });
  t.boxes = (container, count) => t.count(onWheels(container) ? 'vehicle' : 'container', count);
  t.box = (container, number) => t(onWheels(container) ? 'box.vehicle' : 'box.container', { number: t.number(number) });
  t.vehicle = (container) => { const standard = STANDARD_NAMES[container.id]; return standard?.[0] === container.name ? t(standard[1]) : container.name; };
  t.message = (english) => messageIn(lang, english);
  return t;
}
export const useTranslator = (lang: LangCode) => useMemo(() => translator(lang), [lang]);
