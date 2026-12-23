// A small scenario and its plan, for the tests only.
import type { Routing } from '../data/useRouting';
import { buildPlan } from '../domain/plan';
import type { Customer, Scenario, Solution, SolutionStop } from '../domain/types';
import { translator } from '../i18n';

const at = (hours: number, minutes = 0) => hours * 3600 + minutes * 60;
const customer = (id: string, name: string, patch: Partial<Customer> = {}): Customer => ({
  id, name, coordinates: [13.4, 52.5], demand: 10, service_duration_seconds: 600, time_window: { start: at(8), end: at(12) }, required: true, compatible_depot_ids: null, compatible_vehicle_type_ids: null, address_label: null, ...patch,
});

export const scenario: Scenario = {
  schema_version: '1.0', name: 'Berlin pilot', description: null, planning_date: '2026-11-16', timezone: 'Europe/Berlin', currency: 'EUR', demand_unit: 'cases',
  depots: [
    { id: 'NORTH', name: 'North depot', coordinates: [13.38, 52.6], operating_window: { start: at(6), end: at(20) }, reload_duration_seconds: 1200, supported_vehicle_type_ids: ['VAN'] },
    { id: 'SOUTH', name: 'South depot', coordinates: [13.38, 52.4], operating_window: { start: at(6), end: at(20) }, reload_duration_seconds: 1200, supported_vehicle_type_ids: null },
  ],
  customers: [
    customer('C-001', 'Market Hall', { coordinates: [13.41, 52.52], address_label: 'Main Street 1' }),
    customer('C-002', 'Corner Shop', { coordinates: [13.35, 52.55], compatible_depot_ids: ['NORTH'], compatible_vehicle_type_ids: ['VAN'] }),
    customer('C-003', 'Island Café', { compatible_depot_ids: ['NORTH', 'SOUTH'] }),
    customer('C-004', 'Closed Kiosk', { enabled: false }),
  ],
  vehicle_types: [{ id: 'VAN', name: 'Van', capacity: 40, fixed_activation_cost: 50, distance_cost_per_km: 0.5, working_time_cost_per_hour: 20, routing_profile: 'driving', speed_factor: 1, compatible_depot_ids: ['NORTH', 'SOUTH'] }],
  vehicles: [
    { id: 'VAN-01', name: 'B-OP 1', vehicle_type_id: 'VAN', home_depot_id: 'NORTH', shift_window: { start: at(7), end: at(17) }, enabled: true },
    { id: 'VAN-02', name: null, vehicle_type_id: 'VAN', home_depot_id: 'SOUTH', shift_window: { start: at(7), end: at(17) }, enabled: true },
  ],
  objective: { distance_weight: 1, working_time_weight: 1, waiting_weight: 0 },
  solver: { seed: 17, time_limit_seconds: 20, matrix_provider: 'auto', include_geometry: true },
};

const stop = (customer_id: string, sequence: number, arrival: number, waiting = 0): SolutionStop => ({ customer_id, sequence, arrival_time: arrival, service_start_time: arrival + waiting, departure_time: arrival + waiting + 600, waiting_seconds: waiting, delivered_demand: 10, load_after: 0, time_window: { start: at(8), end: at(12) } });
const trip = { depot_id: 'NORTH', vehicle_type_id: 'VAN', latest_departure: at(8), duration_seconds: 3600, waiting_seconds: 0, load: 10 };

/** One van drives twice; the second trip has no line on the roads. The island cannot be reached. */
export const solution: Solution = {
  schema_version: '1.0', status: 'infeasible', input_hash: 'x', metadata: { solver_version: '1', seed: 17, runtime_seconds: 1, matrix: {}, configuration: {} },
  summary: { customers_total: 3, customers_served: 2, customers_unserved: 1, vehicles_used: 1, trips: 2, activation_cost: 50, distance_cost: 25, working_time_cost: 65, total_cost: 140, distance_meters: 50000, waiting_seconds: 900 },
  objective: {},
  vehicles: [{
    vehicle_id: 'VAN-01', vehicle_name: 'B-OP 1', vehicle_type_id: 'VAN', home_depot_id: 'NORTH', shift_window: { start: at(7), end: at(17) },
    trips: [
      { ...trip, id: 'T1', sequence: 1, departure_time: at(7, 15), return_time: at(8, 45), distance_meters: 30000, reload_before_seconds: 0, stops: [stop('C-001', 1, at(7, 45), 900)], geometry: { type: 'LineString', coordinates: [[13.38, 52.6], [13.41, 52.52], [13.38, 52.6]] } },
      { ...trip, id: 'T2', sequence: 2, departure_time: at(9, 5), return_time: at(10, 30), distance_meters: 20000, reload_before_seconds: 1200, stops: [stop('C-002', 1, at(9, 30))], geometry: null },
    ],
  }],
  unserved: [{ customer_id: 'C-003', reason_code: 'no_feasible_depot', details: {} }],
  verification: { passed: true, errors: [], warnings: [] },
};

const nothing = () => undefined;
/** What the page knows and can do, as the screens get it. */
export const routing = (patch: Partial<Routing> = {}, solved = true): Routing => {
  const plan = buildPlan(scenario, solved ? solution : null);
  return {
    scenario, check: { valid: true, schema_version: '1.0', normalized_scenario: scenario, errors: [], warnings: [], counts: {} }, issues: [], choice: { open: null, allowed: null }, filename: 'berlin.xlsx', shown: 1,
    planned: scenario.customers.filter((item) => item.enabled !== false), vehicles: scenario.vehicles, depots: scenario.depots, plan, solution: solved ? solution : null, planJob: solved ? 'job-1' : null, solvedAt: solved ? '2026-12-23T08:00:00Z' : null,
    outdated: false, cancelled: false, work: null, busy: false, saved: null, dirty: false, saving: false, opening: false, exporting: null, notice: null, question: null, picked: { route: null, customer: null, move: 0 },
    setNotice: nothing, explain: String, useFile: async () => true, useTemplate: async () => true, openSaved: async () => true, startOver: nothing, save: async () => true, renamed: nothing, deleted: nothing, run: async () => undefined, cancelRun: async () => undefined,
    exportPlan: async () => true, applyTables: async () => [], pickRoute: nothing, pickOnMap: nothing, pickCustomer: nothing, leaveCustomer: nothing, ...patch,
  } as unknown as Routing;
};
export const t = translator('en');
