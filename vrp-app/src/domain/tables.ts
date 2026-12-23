// The tables behind a plan (customers, depots, vehicles, vehicle types) while they are being changed. A draft is a copy
// of the scenario; it becomes the scenario only after the server has checked it.
import type { Customer, DataKind, Depot, LonLat, Scenario, TimeWindow, Vehicle, VehicleType } from './types';

export const KINDS: DataKind[] = ['customers', 'depots', 'vehicles', 'vehicleTypes'];
export const LISTS = { customers: 'customers', depots: 'depots', vehicles: 'vehicles', vehicleTypes: 'vehicle_types' } as const;
/** The most rows the solver takes. */
export const LIMITS: Record<DataKind, number> = { customers: 250, depots: 10, vehicles: 100, vehicleTypes: 10 };
export interface Entities { customers: Customer; depots: Depot; vehicles: Vehicle; vehicleTypes: VehicleType }

/** Which depots may serve a customer; null: any depot that is open. */
export type Allowed = Record<string, string[] | null>;

export interface Draft {
  scenario: Scenario;
  /** The depots the plan may use, in the order of the table. */
  open: string[];
  allowed: Allowed;
  /** Rows added here, which can be taken out again. */
  added: string[];
}

/** What the page remembers of the depots beside the scenario, which only stores the result per customer. */
export interface DepotChoice { open: string[] | null; allowed: Allowed | null }

const key = (kind: DataKind, id: string) => `${kind}:${id}`;
export const isAdded = (draft: Draft, kind: DataKind, id: string) => draft.added.includes(key(kind, id));
export const listOf = <K extends DataKind>(scenario: Scenario, kind: K) => scenario[LISTS[kind]] as unknown as Entities[K][];
const withList = <K extends DataKind>(scenario: Scenario, kind: K, list: Entities[K][]): Scenario => ({ ...scenario, [LISTS[kind]]: list });

/** A customer whose chosen depots are not all open may be served by any open one. */
const settled = (allowed: Allowed, open: string[]): Allowed => Object.fromEntries(Object.entries(allowed).map(([id, depots]) => [id, depots?.every((depot) => open.includes(depot)) ? depots : null]));

export function startDraft(scenario: Scenario, choice: DepotChoice): Draft {
  const open = scenario.depots.map((depot) => depot.id).filter((id) => !choice.open || choice.open.includes(id));
  const allowed = Object.fromEntries(scenario.customers.map((customer) => [customer.id, choice.allowed && customer.id in choice.allowed ? choice.allowed[customer.id] : customer.compatible_depot_ids]));
  return { scenario, open, allowed: settled(allowed, open), added: [] };
}

/** The scenario a draft stands for. Customers that are left out stay in it, marked as not planned. */
export function finishDraft(draft: Draft): Scenario {
  const everyDepot = draft.open.length === draft.scenario.depots.length;
  const customers = draft.scenario.customers.map((customer) => {
    const { enabled, ...rest } = customer;
    const depots = draft.allowed[customer.id];
    return { ...rest, compatible_depot_ids: depots ?? (everyDepot ? null : draft.open), ...(enabled === false ? { enabled: false } : {}) };
  });
  return { ...draft.scenario, customers };
}

export function patchRow<K extends DataKind>(draft: Draft, kind: K, id: string, patch: Partial<Entities[K]>): Draft {
  return { ...draft, scenario: withList(draft.scenario, kind, listOf(draft.scenario, kind).map((entity) => (entity.id === id ? { ...entity, ...patch } : entity))) };
}

export const allowDepots = (draft: Draft, customerId: string, depots: string[] | null): Draft => ({ ...draft, allowed: { ...draft.allowed, [customerId]: depots } });

/** Is a row part of the plan? Vehicle types are always: their vehicles decide. */
export function isTicked(draft: Draft, kind: DataKind, id: string): boolean {
  if (kind === 'depots') return draft.open.includes(id);
  if (kind === 'customers') return draft.scenario.customers.find((item) => item.id === id)?.enabled !== false;
  if (kind === 'vehicles') return draft.scenario.vehicles.find((item) => item.id === id)?.enabled !== false;
  return true;
}

export const ticked = (draft: Draft, kind: DataKind) => listOf(draft.scenario, kind).filter((entity) => isTicked(draft, kind, entity.id)).length;

/** Takes rows into the plan or leaves them out. At least one row of each table stays in: null when none would. */
export function tick(draft: Draft, kind: DataKind, ids: string[], on: boolean): Draft | null {
  const chosen = new Set(ids);
  let next = draft;
  if (kind === 'depots') {
    const open = draft.scenario.depots.map((depot) => depot.id).filter((id) => (chosen.has(id) ? on : draft.open.includes(id)));
    next = { ...draft, open, allowed: settled(draft.allowed, open) };
  } else if (kind === 'customers') {
    next = { ...draft, scenario: { ...draft.scenario, customers: draft.scenario.customers.map((customer) => { if (!chosen.has(customer.id)) return customer; const { enabled: _, ...rest } = customer; return on ? rest : { ...rest, enabled: false }; }) } };
  } else if (kind === 'vehicles') {
    next = { ...draft, scenario: { ...draft.scenario, vehicles: draft.scenario.vehicles.map((vehicle) => (chosen.has(vehicle.id) ? { ...vehicle, enabled: on } : vehicle)) } };
  }
  return ticked(next, kind) ? next : null;
}

/** Continues the numbering of the table: C-006 gives C-007, HCM-C-030 gives HCM-C-031. */
export function nextId(existing: string[], fallback: string): string {
  const match = existing.map((id) => /^(.*?)(\d+)$/.exec(id)).filter(Boolean).pop();
  if (!match) return `${fallback}-${String(existing.length + 1).padStart(2, '0')}`;
  const [, prefix, digits] = match;
  let value = Math.max(...existing.map((id) => (id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN)).filter(Number.isFinite));
  let candidate: string;
  do { value += 1; candidate = `${prefix}${String(value).padStart(digits.length, '0')}`; } while (existing.includes(candidate));
  return candidate;
}

export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;

export type NewRow =
  | { kind: 'customers'; id: string; name: string; coordinates: LonLat; demand: number; time_window: TimeWindow; service_duration_seconds: number; depots: string[] | null }
  | { kind: 'depots'; id: string; name: string; coordinates: LonLat; operating_window: TimeWindow; reload_duration_seconds: number }
  | { kind: 'vehicles'; id: string; name: string; vehicle_type_id: string; home_depot_id: string; shift_window: TimeWindow }
  | { kind: 'vehicleTypes'; id: string; name: string; capacity: number; fixed_activation_cost: number; distance_cost_per_km: number; working_time_cost_per_hour: number;
    /** The type whose speed, depots and customers the new one shares. */
    like: string };

/** Adds a row that can be planned with at once: a new depot takes every vehicle type, a new type goes wherever the type it is like goes. */
export function addRow(draft: Draft, row: NewRow): Draft {
  const { scenario } = draft;
  const added = [...draft.added, key(row.kind, row.id)];
  if (row.kind === 'customers') {
    const { kind: _, depots, ...values } = row;
    const customer: Customer = { ...values, required: true, compatible_depot_ids: null, compatible_vehicle_type_ids: null, address_label: null };
    return { ...draft, added, allowed: { ...draft.allowed, [row.id]: depots }, scenario: { ...scenario, customers: [...scenario.customers, customer] } };
  }
  if (row.kind === 'vehicles') {
    const { kind: _, ...values } = row;
    return { ...draft, added, scenario: { ...scenario, vehicles: [...scenario.vehicles, { ...values, enabled: true }] } };
  }
  if (row.kind === 'depots') {
    const { kind: _, ...values } = row;
    return {
      ...draft, added, open: [...draft.open, row.id],
      scenario: {
        ...scenario,
        depots: [...scenario.depots, { ...values, supported_vehicle_type_ids: null }],
        vehicle_types: scenario.vehicle_types.map((type) => (type.compatible_depot_ids ? { ...type, compatible_depot_ids: [...type.compatible_depot_ids, row.id] } : type)),
      },
    };
  }
  const { kind: _, like, ...values } = row;
  const model = scenario.vehicle_types.find((type) => type.id === like) ?? scenario.vehicle_types[0];
  const type: VehicleType = { ...values, routing_profile: model?.routing_profile ?? 'driving', speed_factor: model?.speed_factor ?? 1, compatible_depot_ids: model?.compatible_depot_ids ? [...model.compatible_depot_ids] : null };
  return {
    ...draft, added,
    scenario: {
      ...scenario,
      vehicle_types: [...scenario.vehicle_types, type],
      depots: scenario.depots.map((depot) => (depot.supported_vehicle_type_ids?.includes(model?.id) ? { ...depot, supported_vehicle_type_ids: [...depot.supported_vehicle_type_ids, row.id] } : depot)),
      customers: scenario.customers.map((customer) => (customer.compatible_vehicle_type_ids?.includes(model?.id) ? { ...customer, compatible_vehicle_type_ids: [...customer.compatible_vehicle_type_ids, row.id] } : customer)),
    },
  };
}

/** Brings a row back to what it was when the tables were opened; a row added since then goes. */
export function undoRow(draft: Draft, first: Draft, kind: DataKind, id: string): Draft {
  if (!isAdded(draft, kind, id)) {
    const before = listOf(first.scenario, kind).find((entity) => entity.id === id)!;
    let next: Draft = { ...draft, scenario: withList(draft.scenario, kind, listOf(draft.scenario, kind).map((entity) => (entity.id === id ? before : entity))) };
    if (kind === 'depots' && first.open.includes(id) !== draft.open.includes(id)) next = tick(next, 'depots', [id], first.open.includes(id)) ?? next;
    if (kind === 'customers') { const depots = first.allowed[id]; next = allowDepots(next, id, depots?.every((depot) => next.open.includes(depot)) ? depots : null); }
    return next;
  }
  const without = (ids: string[] | null) => ids && ids.filter((item) => item !== id);
  const { [id]: _, ...others } = draft.allowed;
  const next: Draft = { ...draft, added: draft.added.filter((item) => item !== key(kind, id)), scenario: withList(draft.scenario, kind, listOf(draft.scenario, kind).filter((entity) => entity.id !== id)) };
  if (kind === 'customers') return { ...next, allowed: others };
  if (kind === 'depots') {
    const open = draft.open.filter((depot) => depot !== id);
    // The last open depot cannot go; the tables say so.
    if (!open.length) return draft;
    return { ...next, open, allowed: settled(draft.allowed, open), scenario: { ...next.scenario, vehicle_types: next.scenario.vehicle_types.map((type) => ({ ...type, compatible_depot_ids: without(type.compatible_depot_ids) })) } };
  }
  if (kind === 'vehicleTypes') {
    return { ...next, scenario: { ...next.scenario, depots: next.scenario.depots.map((depot) => ({ ...depot, supported_vehicle_type_ids: without(depot.supported_vehicle_type_ids) })), customers: next.scenario.customers.map((customer) => ({ ...customer, compatible_vehicle_type_ids: without(customer.compatible_vehicle_type_ids) })) } };
  }
  return ticked(next, kind) ? next : draft;
}

export const windowOf = (kind: DataKind, entity: Entities[DataKind]): TimeWindow | null => (
  kind === 'customers' ? (entity as Customer).time_window : kind === 'depots' ? (entity as Depot).operating_window : kind === 'vehicles' ? (entity as Vehicle).shift_window : null
);

export interface Problem { kind: DataKind; id: string; what: 'window' | 'type' | 'depot' }

/** What the page itself can see is wrong, before it asks the server. */
export function problems({ scenario }: Draft): Problem[] {
  const windows = KINDS.flatMap((kind) => listOf(scenario, kind).flatMap((entity): Problem[] => { const span = windowOf(kind, entity); return span && span.end < span.start ? [{ kind, id: entity.id, what: 'window' }] : []; }));
  const types = new Set(scenario.vehicle_types.map((type) => type.id));
  const depots = new Set(scenario.depots.map((depot) => depot.id));
  return [...windows, ...scenario.vehicles.flatMap((vehicle): Problem[] => [
    ...(types.has(vehicle.vehicle_type_id) ? [] : [{ kind: 'vehicles', id: vehicle.id, what: 'type' } as const]),
    ...(depots.has(vehicle.home_depot_id) ? [] : [{ kind: 'vehicles', id: vehicle.id, what: 'depot' } as const]),
  ])];
}

export function rowChanged(draft: Draft, first: Draft, kind: DataKind, id: string): boolean {
  if (isAdded(draft, kind, id)) return true;
  const of = (state: Draft) => JSON.stringify([listOf(state.scenario, kind).find((entity) => entity.id === id), kind === 'customers' ? state.allowed[id] : null, kind === 'depots' ? state.open.includes(id) : null]);
  return of(draft) !== of(first);
}

export const draftChanged = (draft: Draft, first: Draft) => JSON.stringify([draft.scenario, draft.open, draft.allowed]) !== JSON.stringify([first.scenario, first.open, first.allowed]);
