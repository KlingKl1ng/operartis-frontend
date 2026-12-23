// The columns of the tables: their names, and what a row is searched and sorted by.
import type { TextKey } from '../i18n';
import { isTicked, type Draft, type Entities } from './tables';
import type { Customer, DataKind, Depot, Vehicle, VehicleType } from './types';
import { clockSpan, writePlace } from './values';

export type ColumnKey = 'id' | 'name' | 'place' | 'window' | 'demand' | 'service' | 'allowed' | 'reload' | 'fleet' | 'type' | 'home' | 'capacity' | 'fixed' | 'per_km' | 'per_hour' | 'profile';
export interface Column { key: ColumnKey; label: TextKey; numeric?: boolean }

export const COLUMNS: Record<DataKind, Column[]> = {
  customers: [
    { key: 'id', label: 'tables.id' }, { key: 'name', label: 'tables.name' }, { key: 'demand', label: 'tables.demand', numeric: true }, { key: 'window', label: 'tables.window' },
    { key: 'service', label: 'tables.service', numeric: true }, { key: 'allowed', label: 'tables.allowed' }, { key: 'place', label: 'tables.place' },
  ],
  depots: [
    { key: 'id', label: 'tables.id' }, { key: 'name', label: 'tables.name' }, { key: 'window', label: 'tables.open_hours' }, { key: 'reload', label: 'tables.reload', numeric: true },
    { key: 'place', label: 'tables.place' }, { key: 'fleet', label: 'tables.fleet', numeric: true },
  ],
  vehicles: [
    { key: 'id', label: 'tables.id' }, { key: 'name', label: 'tables.plate' }, { key: 'type', label: 'tables.type' }, { key: 'home', label: 'tables.home' }, { key: 'window', label: 'tables.shift' },
  ],
  vehicleTypes: [
    { key: 'id', label: 'tables.id' }, { key: 'name', label: 'tables.name' }, { key: 'capacity', label: 'tables.capacity', numeric: true }, { key: 'fixed', label: 'tables.fixed', numeric: true },
    { key: 'per_km', label: 'tables.per_km', numeric: true }, { key: 'per_hour', label: 'tables.per_hour', numeric: true }, { key: 'fleet', label: 'tables.fleet', numeric: true }, { key: 'profile', label: 'tables.profile' },
  ],
};

/** Vehicles in the plan that start from a depot, or are of a type. */
export const fleetOf = (draft: Draft, kind: DataKind, id: string) => draft.scenario.vehicles.filter((vehicle) => vehicle.enabled && (kind === 'depots' ? vehicle.home_depot_id : vehicle.vehicle_type_id) === id).length;

/** What stands in a cell, for searching and sorting. */
export function cellValue(draft: Draft, kind: DataKind, entity: Entities[DataKind], key: ColumnKey): string | number {
  const { scenario } = draft;
  const depotName = (id: string) => scenario.depots.find((depot) => depot.id === id)?.name ?? id;
  switch (key) {
    case 'id': return entity.id;
    case 'name': return entity.name ?? '';
    case 'place': return writePlace((entity as Customer | Depot).coordinates);
    case 'window': return clockSpan(kind === 'customers' ? (entity as Customer).time_window : kind === 'depots' ? (entity as Depot).operating_window : (entity as Vehicle).shift_window);
    case 'demand': return (entity as Customer).demand;
    case 'service': return (entity as Customer).service_duration_seconds / 60;
    case 'allowed': return draft.allowed[entity.id]?.map(depotName).join(', ') ?? '';
    case 'reload': return (entity as Depot).reload_duration_seconds / 60;
    case 'fleet': return fleetOf(draft, kind, entity.id);
    case 'type': return scenario.vehicle_types.find((type) => type.id === (entity as Vehicle).vehicle_type_id)?.name ?? (entity as Vehicle).vehicle_type_id;
    case 'home': return depotName((entity as Vehicle).home_depot_id);
    case 'capacity': return (entity as VehicleType).capacity;
    case 'fixed': return (entity as VehicleType).fixed_activation_cost;
    case 'per_km': return (entity as VehicleType).distance_cost_per_km;
    case 'per_hour': return (entity as VehicleType).working_time_cost_per_hour;
    case 'profile': return (entity as VehicleType).routing_profile;
  }
}

export interface Sort { key: ColumnKey | 'ticked'; ascending: boolean }
/** Up, then down, then the order of the file again. */
export const nextSort = (sort: Sort | null, key: Sort['key']): Sort | null => (sort?.key !== key ? { key, ascending: true } : sort.ascending ? { key, ascending: false } : null);

/** The rows a search finds, in the order asked for. */
export function shownRows(draft: Draft, kind: DataKind, rows: Array<Entities[DataKind]>, query: string, sort: Sort | null): string[] {
  const needle = query.trim().toLowerCase();
  const found = needle ? rows.filter((entity) => COLUMNS[kind].some((column) => String(cellValue(draft, kind, entity, column.key)).toLowerCase().includes(needle))) : [...rows];
  if (sort) {
    const value = (entity: Entities[DataKind]) => (sort.key === 'ticked' ? Number(!isTicked(draft, kind, entity.id)) : cellValue(draft, kind, entity, sort.key));
    const compare = (a: string | number, b: string | number) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }));
    found.sort((a, b) => compare(value(a), value(b)) * (sort.ascending ? 1 : -1));
  }
  return found.map((entity) => entity.id);
}
