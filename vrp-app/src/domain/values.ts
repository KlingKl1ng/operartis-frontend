// Values as they are written in a field: times of day, numbers and coordinates.
import type { LonLat } from './types';

export { readNumber, writeNumber } from '../../../app-shared/look/numbers';

/** The longest day the solver plans: 48 hours. */
export const LAST_SECOND = 172800;

/** Seconds from the start of the day, written HH:MM; the next day goes on after 24:00. */
export function clock(seconds: number): string {
  const minutes = Math.floor(Math.max(0, Math.round(seconds)) / 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export const clockSpan = (span: { start: number; end: number }) => `${clock(span.start)}–${clock(span.end)}`;

/** 8, 8:30, 8.30 or 0830 as seconds; null when it is no time of the planning day. */
export function readClock(text: string): number | null {
  const match = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(text.trim()) ?? /^(\d{2})(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[1]) * 3600 + minutes * 60;
  return minutes < 60 && seconds <= LAST_SECOND ? seconds : null;
}

/** People write latitude first; the scenario keeps longitude first. */
export const writePlace = ([lon, lat]: LonLat) => `${lat.toFixed(4)}, ${lon.toFixed(4)}`;

export function readPlace(text: string): LonLat | null {
  const parts = text.split(/\s*[,;]\s*|\s+/).filter(Boolean).map(Number);
  if (parts.length !== 2 || parts.some((part) => !Number.isFinite(part))) return null;
  const [lat, lon] = parts;
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lon, lat] : null;
}
