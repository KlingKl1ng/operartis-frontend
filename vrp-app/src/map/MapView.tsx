import { useEffect, useRef } from 'react';
import maplibregl, { type ExpressionSpecification, type GeoJSONSource, type LngLatLike, type Map as MapLibreMap, type MapLayerMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { Picked } from '../data/useRouting';
import { routeColor } from '../domain/colors';
import type { Plan } from '../domain/plan';
import type { Customer, Depot, LonLat } from '../domain/types';
import { clockSpan } from '../domain/values';
import type { Translator } from '../i18n';
import { basemap, plainGround, tintDark } from './basemap';
import { placeGroups } from './groups';
import { drawMark, markName } from './markers';

interface Props {
  t: Translator;
  /** The customers of the plan; those left out are not on the map. */
  customers: Customer[];
  depots: Depot[];
  plan: Plan;
  picked: Picked;
  unit: string;
  /** Counts the scenarios shown: each new one is brought into view. */
  shown: number;
  dark: boolean;
  onRoute: (route: string | null) => void;
  onCustomer: (customer: string, route: string | null) => void;
}

const GOLD = '#f7ae1d';
/** Street level: close enough to see where the stop is, with its neighbours still in view. */
const CUSTOMER_ZOOM = 14.5;
const NONE = { type: 'FeatureCollection' as const, features: [] };
const points = <P extends object>(items: Array<{ at: LonLat; properties: P }>) => ({ type: 'FeatureCollection' as const, features: items.map(({ at, properties }) => ({ type: 'Feature' as const, properties, geometry: { type: 'Point' as const, coordinates: at } })) });

const lines = ({ plan, dark }: Props) => ({
  type: 'FeatureCollection' as const,
  features: plan.routes.map((route) => ({ type: 'Feature' as const, properties: { id: route.id, color: routeColor(route.index, dark) }, geometry: { type: 'LineString' as const, coordinates: route.line } })),
});

/** The stops of all routes, or of one; a customer on no route is among all only. */
const stops = ({ customers, plan, dark }: Props, only: string | null) => points(customers.flatMap((customer) => {
  const place = plan.placed.get(customer.id);
  if (only && place?.route.id !== only) return [];
  const icon = place ? markName.stop(routeColor(place.route.index, dark), place.stop.number, dark) : markName.plain(plan.unserved.has(customer.id) ? 'missed' : 'open', dark);
  return [{ at: customer.coordinates, properties: { id: customer.id, route: place?.route.id ?? '', icon } }];
}));

const depotPoints = ({ depots, dark }: Props) => points(depots.map((depot) => ({ at: depot.coordinates, properties: { id: depot.id, icon: markName.plain('depot', dark) } })));
const pickedPoint = ({ customers, picked }: Props) => { const customer = customers.find((item) => item.id === picked.customer); return customer ? points([{ at: customer.coordinates, properties: {} }]) : NONE; };

function fit(map: MapLibreMap, { depots, customers, plan }: Props, route: string | null, animated: boolean) {
  const bounds = new maplibregl.LngLatBounds();
  const line = route ? plan.routes.find((item) => item.id === route)?.line : undefined;
  for (const point of line ?? [...depots.map((depot) => depot.coordinates), ...customers.map((customer) => customer.coordinates)]) bounds.extend(point as LngLatLike);
  if (bounds.isEmpty()) return;
  const small = map.getContainer().clientWidth < 640;
  map.fitBounds(bounds, { padding: small ? { top: 34, right: 66, bottom: 40, left: 34 } : { top: 74, right: 84, bottom: 48, left: 52 }, duration: animated ? 600 : 0, maxZoom: route ? 13.5 : 12.5 });
}

/** One route stands out and the others step back; its stops are never drawn together as a group. */
function pick(map: MapLibreMap, props: Props) {
  const route = props.picked.route;
  const chosen = (yes: number, no: number, all: number): ExpressionSpecification | number => (route ? ['case', ['==', ['get', 'id'], route], yes, no] : all);
  map.setPaintProperty('routes', 'line-width', chosen(5, 3, 3.5));
  map.setPaintProperty('routes', 'line-opacity', chosen(1, 0.22, 1));
  map.setPaintProperty('routes-edge', 'line-width', chosen(9, 3, 6.5));
  map.setPaintProperty('routes-edge', 'line-opacity', chosen(0.95, 0, 0.8));
  map.setLayoutProperty('stops', 'visibility', route ? 'none' : 'visible');
  map.setLayoutProperty('groups', 'visibility', route ? 'none' : 'visible');
  (map.getSource('route-stops') as GeoJSONSource).setData(route ? stops(props, route) : NONE);
  (map.getSource('picked') as GeoJSONSource).setData(pickedPoint(props));
}

/** The routes, stops and depots, on top of whichever map is under them. */
function addLayers(map: MapLibreMap, props: Props) {
  const edge = props.dark ? '#131517' : '#ffffff';
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  map.addSource('routes', { type: 'geojson', data: lines(props) });
  map.addLayer({ id: 'routes-edge', type: 'line', source: 'routes', layout: round, paint: { 'line-color': edge } });
  map.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: round, paint: { 'line-color': ['get', 'color'] } });
  // Under the mark of the stop, so that its number can be read.
  map.addSource('picked', { type: 'geojson', data: NONE });
  map.addLayer({ id: 'picked', type: 'circle', source: 'picked', paint: { 'circle-radius': 19, 'circle-color': GOLD, 'circle-stroke-width': 2, 'circle-stroke-color': edge } });
  map.addSource('stops', { type: 'geojson', data: stops(props, null), cluster: true, clusterRadius: 24, clusterMaxZoom: 8 });
  map.addSource('groups', { type: 'geojson', data: NONE });
  map.addSource('route-stops', { type: 'geojson', data: NONE });
  const mark = { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true } as const;
  map.addLayer({ id: 'groups', type: 'symbol', source: 'groups', layout: { 'icon-image': ['get', 'icon'], 'icon-offset': ['get', 'offset'], 'icon-allow-overlap': true } });
  map.addLayer({ id: 'stops', type: 'symbol', source: 'stops', filter: ['!', ['has', 'point_count']], layout: { ...mark, 'icon-image': ['get', 'icon'] } });
  map.addLayer({ id: 'route-stops', type: 'symbol', source: 'route-stops', layout: { ...mark, 'icon-image': ['get', 'icon'] } });
  map.addSource('depots', { type: 'geojson', data: depotPoints(props) });
  map.addLayer({ id: 'depots', type: 'symbol', source: 'depots', layout: { ...mark, 'icon-image': ['get', 'icon'] } });
  pick(map, props);
}

const popupText = (title: string, ...lines_: string[]) => {
  const box = document.createElement('div');
  box.append(Object.assign(document.createElement('strong'), { textContent: title }), ...lines_.map((line) => Object.assign(document.createElement('p'), { textContent: line })));
  return box;
};

/** The map stays for as long as the page: new data, a new plan or another background are drawn into it. */
export default function MapView(props: Props) {
  const { t, customers, depots, plan, picked, shown, dark } = props;
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const now = useRef(props);
  now.current = props;
  /** True while the routes and stops are on the map; not while its background is being changed. */
  const ready = useRef(false);
  const drawnDark = useRef(dark);
  /** True while the map is close to a customer, so that leaving the customer goes back out. */
  const close = useRef(false);
  const moves = useRef(picked.move);
  /** True once the user has moved the map, until it shows a whole route or everything again. */
  const moved = useRef(false);
  const show = (route: string | null, animated: boolean) => { moved.current = false; if (mapRef.current) fit(mapRef.current, now.current, route, animated); };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: box.current!, center: [13.31, 52.52], zoom: 9.5, minZoom: 5, maxZoom: 17, attributionControl: false, style: basemap(now.current.dark),
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
      // The wheel moves the page until the map is clicked; on a phone two fingers move the map.
      cooperativeGestures: true,
      locale: { 'CooperativeGesturesHandler.WindowsHelpText': t('map.wheel'), 'CooperativeGesturesHandler.MacHelpText': t('map.wheel'), 'CooperativeGesturesHandler.MobileHelpText': t('map.fingers') },
    });
    map.touchZoomRotate.disableRotation();
    drawnDark.current = now.current.dark;
    // To the stops at once: waiting for the map to load would leave it elsewhere for as long as its pictures take.
    fit(map, now.current, now.current.picked.route, false);
    map.addControl(new maplibregl.AttributionControl({}), 'bottom-right');
    const popup = new maplibregl.Popup({ offset: 18, closeButton: false, closeOnClick: false, maxWidth: '300px' });

    map.on('styleimagemissing', (event) => drawMark(map, event.id));
    map.on('style.load', () => {
      if (drawnDark.current) tintDark(map);
      addLayers(map, now.current);
      ready.current = true;
    });
    map.on('error', () => { if (!ready.current && drawnDark.current && !map.getStyle()?.layers?.length) map.setStyle(plainGround, { diff: false }); });

    // Bound to the names of the layers, so they hold when the background is changed.
    const marks = ['stops', 'route-stops'];
    const hand = (on: string) => { map.getCanvas().style.cursor = on; if (!on) popup.remove(); };
    const featureOf = (event: MapLayerMouseEvent) => { const feature = event.features?.[0]; return feature?.geometry.type === 'Point' ? { at: feature.geometry.coordinates as LonLat, properties: feature.properties as Record<string, unknown> } : null; };
    for (const layer of marks) {
      map.on('mouseenter', layer, (event) => {
        const found = featureOf(event);
        const customer = found && now.current.customers.find((item) => item.id === found.properties.id);
        if (!customer) return;
        const { t: say, plan: at, unit } = now.current;
        const place = at.placed.get(customer.id);
        hand('pointer');
        popup.setLngLat(customer.coordinates).setDOMContent(popupText(`${customer.id} · ${customer.name}`, `${clockSpan(customer.time_window)} · ${say.amount(customer.demand, unit)}`, place ? `${place.route.plate} · ${say('list.stop_at', { number: say.number(place.stop.number), time: say.clock(place.stop.arrival) })}` : say(at.unserved.has(customer.id) ? 'state.unserved' : 'state.pending'))).addTo(map);
      });
      map.on('mouseleave', layer, () => hand(''));
      map.on('click', layer, (event) => { const found = featureOf(event); if (found) now.current.onCustomer(String(found.properties.id), String(found.properties.route) || null); });
    }
    map.on('mouseenter', 'depots', (event) => {
      const found = featureOf(event);
      const depot = found && now.current.depots.find((item) => item.id === found.properties.id);
      if (!depot) return;
      hand('pointer');
      popup.setLngLat(depot.coordinates).setDOMContent(popupText(depot.name, `${depot.id} · ${clockSpan(depot.operating_window)}`)).addTo(map);
    });
    map.on('mouseleave', 'depots', () => hand(''));
    map.on('mouseenter', 'routes', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'routes', () => { map.getCanvas().style.cursor = ''; });
    map.on('click', 'routes', (event) => {
      // A click on a stop is for the stop.
      if (map.queryRenderedFeatures(event.point, { layers: marks.filter((layer) => map.getLayer(layer)) }).length) return;
      const id = event.features?.[0]?.properties?.id;
      if (id) now.current.onRoute(String(id));
    });
    map.on('mouseenter', 'groups', (event) => {
      const found = featureOf(event);
      if (!found) return;
      hand('zoom-in');
      const raw = found.properties.offset;
      const offset = (typeof raw === 'string' ? JSON.parse(raw) : raw ?? [0, 0]) as LonLat;
      const point = map.project(found.at);
      popup.setLngLat(map.unproject([point.x + offset[0], point.y + offset[1]])).setDOMContent(popupText(now.current.t('map.group', { count: now.current.t.number(Number(found.properties.count)) }), now.current.t('map.group_open'))).addTo(map);
    });
    map.on('mouseleave', 'groups', () => hand(''));
    map.on('click', 'groups', (event) => {
      const found = featureOf(event);
      if (found) void (map.getSource('stops') as GeoJSONSource).getClusterExpansionZoom(Number(found.properties.id)).then((zoom) => { moved.current = true; map.easeTo({ center: found.at, zoom }); });
    });

    let frame = 0;
    const place = () => { frame ||= requestAnimationFrame(() => { frame = 0; const { depots: at, t: say, dark: night } = now.current; if (ready.current) placeGroups(map, at.map((depot) => depot.coordinates), (count) => say('map.stops', { count: say.number(count) }), night); }); };
    map.on('movestart', (event) => { if (event.originalEvent) moved.current = true; });
    map.on('zoom', place);
    map.on('moveend', place);
    map.on('resize', place);
    map.on('sourcedata', (event) => { if (event.sourceId === 'stops' && event.isSourceLoaded) place(); });

    // With a mouse the wheel zooms once the map was clicked, until the mouse leaves it.
    const mouse = window.matchMedia('(hover:hover)').matches;
    const free = () => { if (mouse) map.cooperativeGestures.disable(); };
    const bound = () => { if (mouse && !map.cooperativeGestures.isEnabled()) map.cooperativeGestures.enable(); };
    map.on('mousedown', free);
    const element = map.getContainer();
    element.addEventListener('mouseleave', bound);
    // The map gets lower when the day appears under it: what was in view as a whole stays so.
    const observer = new ResizeObserver(() => { map.resize(); if (!moved.current && !close.current) fit(map, now.current, now.current.picked.route, false); });
    observer.observe(element);
    mapRef.current = map;
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener('mouseleave', bound);
      popup.remove();
      map.remove();
      mapRef.current = null;
      ready.current = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Another background. What lies on top goes with the old one and is drawn again when the new one has loaded.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || drawnDark.current === dark) return;
    drawnDark.current = dark;
    ready.current = false;
    map.setStyle(basemap(dark), { diff: false });
  }, [dark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    (map.getSource('routes') as GeoJSONSource).setData(lines(now.current));
    (map.getSource('stops') as GeoJSONSource).setData(stops(now.current, null));
    (map.getSource('depots') as GeoJSONSource).setData(depotPoints(now.current));
    pick(map, now.current);
  }, [customers, depots, plan]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    close.current = false;
    show(null, false);
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastRoute = useRef(picked.route);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (ready.current) pick(map, now.current);
    const customer = customers.find((item) => item.id === picked.customer);
    const routeMoved = lastRoute.current !== picked.route;
    lastRoute.current = picked.route;
    // Going to the customer comes before showing the whole route.
    if (customer && moves.current !== picked.move) {
      map.easeTo({ center: customer.coordinates, zoom: Math.max(map.getZoom(), CUSTOMER_ZOOM), duration: 700 });
      close.current = true;
    } else if (routeMoved || (!customer && close.current)) {
      close.current = false;
      show(picked.route, true);
    }
    moves.current = picked.move;
  }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps

  const everything = () => { close.current = false; lastRoute.current = null; props.onRoute(null); show(null, true); };
  const zoom = (by: 1 | -1) => { moved.current = true; if (by > 0) mapRef.current?.zoomIn(); else mapRef.current?.zoomOut(); };
  return (
    <>
      <div ref={box} className="map-canvas" role="region" aria-label={t('map.title')} />
      <div className="map-tools">
        <button type="button" className="square" onClick={() => zoom(1)} aria-label={t('map.closer')} title={t('map.closer')}><Plus size={20} /></button>
        <button type="button" className="square" onClick={() => zoom(-1)} aria-label={t('map.further')} title={t('map.further')}><Minus size={20} /></button>
        <button type="button" className="square" onClick={everything} aria-label={t('map.everything')} title={t('map.everything')}><Maximize size={18} /></button>
      </div>
    </>
  );
}
