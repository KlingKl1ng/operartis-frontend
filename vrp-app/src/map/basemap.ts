// The map under the routes: OpenStreetMap by day, a dark vector map (OpenFreeMap: free, no key) in the dark appearance.
import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';

const isLocal = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const tileUrl = import.meta.env.VITE_VRP_TILE_URL || (isLocal ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' : '/map-tiles/{z}/{x}/{y}.png');
const darkStyleUrl = import.meta.env.VITE_VRP_DARK_STYLE_URL || 'https://tiles.openfreemap.org/styles/dark';

const lightStyle: StyleSpecification = {
  version: 8,
  sources: { osm: { type: 'raster', tiles: [tileUrl], tileSize: 256, attribution: '© OpenStreetMap contributors' } },
  layers: [
    { id: 'basemap-bg', type: 'background', paint: { 'background-color': '#e6e8ea' } },
    { id: 'osm', type: 'raster', source: 'osm', paint: { 'raster-saturation': -0.55, 'raster-contrast': 0.02 } },
  ],
};

export const basemap = (dark: boolean) => (dark ? darkStyleUrl : lightStyle);
/** Only the ground, for when the dark map cannot be loaded: the routes are still there. */
export const plainGround: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'basemap-bg', type: 'background', paint: { 'background-color': '#1a1d20' } }] };

// The dark map is almost black as it comes. Its ground takes the graphite of the page, and water, roads and names are
// lifted from it, so that the city can be read while the routes stay the brightest thing on it.
const GROUND = '#16191b';
const HALO = 'rgba(19, 21, 23, 0.9)';
const TINT: Array<[layer: string, property: string, value: string]> = [
  ['background', 'background-color', GROUND],
  ['water', 'fill-color', '#263640'],
  ['waterway', 'line-color', '#263640'],
  ['landuse_residential', 'fill-color', '#1a1d20'],
  ['landcover_wood', 'fill-color', '#1b2321'],
  ['landuse_park', 'fill-color', '#1b2321'],
  ['landcover_ice_shelf', 'fill-color', GROUND],
  ['landcover_glacier', 'fill-color', '#131517'],
  ['building', 'fill-color', '#131517'],
  ['building', 'fill-outline-color', '#25292d'],
  ['aeroway-area', 'fill-color', '#131517'],
  ['aeroway-runway', 'line-color', '#131517'],
  ['aeroway-taxiway', 'line-color', '#292d31'],
  ['road_area_pier', 'fill-color', GROUND],
  ['road_pier', 'line-color', GROUND],
  ['highway_path', 'line-color', '#2b2f33'],
  ['highway_minor', 'line-color', '#363b40'],
  ['highway_major_casing', 'line-color', '#4c5359'],
  ['highway_major_inner', 'line-color', '#3f454a'],
  ['highway_major_subtle', 'line-color', '#454b51'],
  ['highway_motorway_casing', 'line-color', '#5f676e'],
  ['highway_motorway_inner', 'line-color', '#4c5359'],
  ['highway_motorway_subtle', 'line-color', '#454b51'],
  ['railway', 'line-color', '#3a3f43'],
  ['railway_minor', 'line-color', '#3a3f43'],
  ['railway_transit', 'line-color', '#3a3f43'],
  ['railway_dashline', 'line-color', GROUND],
  ['railway_minor_dashline', 'line-color', GROUND],
  ['railway_transit_dashline', 'line-color', GROUND],
  ['water_name', 'text-color', '#8fa6b3'],
  ['water_name', 'text-halo-color', HALO],
  ['highway_name_other', 'text-color', '#9aa1a6'],
  ['highway_name_other', 'text-halo-color', HALO],
  ['highway_name_motorway', 'text-color', '#a7aeb2'],
];

export function tintDark(map: MapLibreMap) {
  for (const [layer, property, value] of TINT) if (map.getLayer(layer)) map.setPaintProperty(layer, property, value);
  for (const layer of map.getStyle().layers.filter((item) => item.id.startsWith('place_'))) {
    map.setPaintProperty(layer.id, 'text-color', '#b9c0c4');
    map.setPaintProperty(layer.id, 'text-halo-color', HALO);
  }
}
