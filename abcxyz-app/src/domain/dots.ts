// The dots in the nine fields: one per item, or one per handful when there are very many.
import { CLASSES } from './classes';
import type { ClassCode, Item } from './types';

export interface Dot { key: string; code: ClassCode; x: number; y: number }
export interface Field { width: number; height: number; /** Where the dots may lie inside a field. */ left: number; top: number; right: number; bottom: number }

const PITCHES = [24, 21, 18, 15, 13, 11, 9, 7];
const SIZES = [1, 2, 5];
/** 1, 2, 5, 10, 20, 50 … and never fewer than wanted. */
const roundUp = (wanted: number) => { for (let power = 1; ; power *= 10) for (const size of SIZES) if (size * power >= wanted) return size * power; };

export interface DotPlan { dots: Dot[]; pitch: number; perDot: number }

/** Places the dots row by row in their field, as large as the fullest field allows. */
export function placeDots(items: readonly Item[], field: Field): DotPlan {
  const wide = Math.max(1, field.width - field.left - field.right);
  const high = Math.max(1, field.height - field.top - field.bottom);
  const room = (pitch: number) => Math.max(1, Math.floor(wide / pitch)) * Math.max(1, Math.floor(high / pitch));
  const inClass = new Map<ClassCode, number[]>(CLASSES.map((code) => [code, []]));
  items.forEach((item, index) => inClass.get(item.class)!.push(index));
  const fullest = Math.max(0, ...[...inClass.values()].map((list) => list.length));
  const pitch = PITCHES.find((size) => room(size) >= fullest) ?? PITCHES[PITCHES.length - 1];
  const perDot = roundUp(Math.max(1, fullest / room(pitch)));
  const across = Math.max(1, Math.floor(wide / pitch));
  const dots = CLASSES.flatMap((code, place) => {
    const list = inClass.get(code)!;
    return Array.from({ length: Math.ceil(list.length / perDot) }, (_, index) => ({
      // A dot that is one item keeps its name, so it travels when the item changes its class.
      key: perDot === 1 ? String(list[index]) : `${code}-${index}`,
      code,
      x: (place % 3) * field.width + field.left + (index % across) * pitch + pitch / 2,
      y: Math.floor(place / 3) * field.height + field.top + Math.floor(index / across) * pitch + pitch / 2,
    }));
  });
  return { dots, pitch, perDot };
}
