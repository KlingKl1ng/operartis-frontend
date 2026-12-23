// The colours of the goods, by stop or by item. They are the same as those of the routes in Vehicle Routing.
import { SERIES } from '../../../app-shared/look/series';
import type { Item } from './types';

export type ColorMode = 'stop' | 'item';
export interface LegendEntry { key: string; color: string; stop?: number; sku?: string }
export interface Palette { of: (itemId: string) => string; ofStop: (stop: number) => string; legend: LegendEntry[] }

const REST = { light: '#a9afb2', dark: '#5d6469' };
const MOST = SERIES.light.length;

/**
 * A colour belongs to a stop number, or to one of the items with the most volume, so it stays the same from container to
 * container and when other goods are left out. Stops and items beyond the last colour are grey.
 */
export function palette(items: Item[], mode: ColorMode, dark: boolean): Palette {
  const series: readonly string[] = SERIES[dark ? 'dark' : 'light'];
  const rest = REST[dark ? 'dark' : 'light'];
  const ofStop = (stop: number) => series[stop - 1] ?? rest;
  const byItem = new Map<string, string>();
  const legend: LegendEntry[] = [];
  if (mode === 'stop') {
    for (const stop of [...new Set(items.map((item) => item.stop))].sort((a, b) => a - b)) legend.push({ key: String(stop), color: ofStop(stop), stop });
    for (const item of items) byItem.set(item.id, ofStop(item.stop));
  } else {
    const size = (item: Item) => item.length_cm * item.width_cm * item.height_cm * item.quantity;
    [...items].sort((a, b) => size(b) - size(a)).forEach((item, rank) => {
      byItem.set(item.id, series[rank] ?? rest);
      if (rank < MOST) legend.push({ key: item.id, color: series[rank], sku: item.sku });
    });
    if (items.length > MOST) legend.push({ key: 'other', color: rest });
  }
  return { of: (id) => byItem.get(id) ?? rest, ofStop, legend };
}

/** More than one stop: the order of the stops is what the picture has to show. */
export const firstMode = (items: Item[]): ColorMode => (new Set(items.map((item) => item.stop)).size > 1 ? 'stop' : 'item');
