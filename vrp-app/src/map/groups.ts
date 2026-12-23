// Seen from far away, stops that lie close together are one mark, "12 stops". It stands beside its place where it
// covers no depot, no other stop and no other group.
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { LonLat } from '../domain/types';
import { GROUP_HEIGHT, groupMark, groupWidth } from './markers';

const MARK_HALF = 14;
const GAP = 2;
/** Where a group may stand from its place, in pixels, the nearest first. */
const offsets = (half: number): LonLat[] => [
  [0, -16], [0, 16], [half + 7, 0], [-half - 7, 0], [half + 5, -16], [-half - 5, -16], [half + 5, 16], [-half - 5, 16],
  [0, -34], [0, 34], [2 * half + 8, 0], [-2 * half - 8, 0],
];

interface Box { left: number; right: number; top: number; bottom: number }
const boxAround = (x: number, y: number, halfWidth: number, halfHeight: number): Box => ({ left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight });
const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export function placeGroups(map: MapLibreMap, depots: LonLat[], text: (count: number) => string, dark: boolean) {
  const groups = map.getSource('groups') as GeoJSONSource | undefined;
  if (!groups || !map.getSource('stops') || !map.isSourceLoaded('stops')) return;
  const clusters = new Map<number, { at: LonLat; count: number }>();
  const points = new Map<string, LonLat>();
  for (const feature of map.querySourceFeatures('stops')) {
    if (feature.geometry.type !== 'Point') continue;
    const at = feature.geometry.coordinates as LonLat;
    if (feature.properties?.cluster) clusters.set(Number(feature.properties.cluster_id), { at, count: Number(feature.properties.point_count) });
    else points.set(String(feature.properties?.id), at);
  }
  const taken = [...depots, ...points.values()].map((at) => { const point = map.project(at); return boxAround(point.x, point.y, MARK_HALF, MARK_HALF); });
  const features = [...clusters].sort((a, b) => b[1].count - a[1].count).map(([id, { at, count }]) => {
    const point = map.project(at);
    const label = text(count);
    const half = groupWidth(label) / 2;
    const box = ([x, y]: LonLat) => boxAround(point.x + x, point.y + y, half + GAP, GROUP_HEIGHT / 2 + GAP);
    const candidates = offsets(half);
    const offset = candidates.find((candidate) => !taken.some((other) => overlap(box(candidate), other))) ?? candidates[0];
    taken.push(box(offset));
    return { type: 'Feature' as const, properties: { id, count, icon: groupMark(label, dark), offset }, geometry: { type: 'Point' as const, coordinates: at } };
  });
  groups.setData({ type: 'FeatureCollection', features });
}
