// The plan as the page shows it: one route per vehicle, its trips and its stops, numbered through the whole day.
import type { LonLat, Scenario, Solution, TimeWindow } from './types';

/** Times in seconds from the start of the planning day. */
export interface PlanStop {
  customerId: string;
  /** Counted through all trips of the vehicle: the number on the map, in the list and in the day. */
  number: number;
  arrival: number;
  /** When the service starts; later than the arrival where the vehicle has to wait for the time window. */
  service: number;
  departure: number;
  waiting: number;
  delivered: number;
}

export interface PlanTrip {
  id: string;
  number: number;
  depotId: string;
  start: number;
  end: number;
  load: number;
  capacity: number;
  /** Metres. */
  distance: number;
  stops: PlanStop[];
}

export interface PlanRoute {
  id: string;
  /** Its place in the plan, which gives it its colour. */
  index: number;
  vehicleId: string;
  plate: string;
  typeName: string;
  depotId: string;
  shift: TimeWindow;
  trips: PlanTrip[];
  stops: number;
  distance: number;
  start: number;
  end: number;
  cost: number;
  /** The fullest trip against the capacity, as a share. */
  use: number;
  line: LonLat[];
}

export interface Placed { route: PlanRoute; trip: PlanTrip; stop: PlanStop }

export interface Plan {
  routes: PlanRoute[];
  /** Where each planned customer is served. */
  placed: Map<string, Placed>;
  /** Customers the plan could not serve, with the solver's reason. */
  unserved: Map<string, string>;
}

const straightLine = (scenario: Scenario, depotId: string, customerIds: string[]): LonLat[] => {
  const depot = scenario.depots.find((item) => item.id === depotId)?.coordinates;
  if (!depot) return [];
  const byId = new Map(scenario.customers.map((item) => [item.id, item.coordinates]));
  return [depot, ...customerIds.flatMap((id) => { const at = byId.get(id); return at ? [at] : []; }), depot];
};

export function buildPlan(scenario: Scenario, solution: Solution | null): Plan {
  const placed = new Map<string, Placed>();
  const routes = (solution?.vehicles ?? []).map((vehicle, index): PlanRoute => {
    const type = scenario.vehicle_types.find((item) => item.id === vehicle.vehicle_type_id);
    const line: LonLat[] = [];
    let number = 0;
    const trips = vehicle.trips.map((trip): PlanTrip => {
      // Without a road geometry the stops are joined by straight lines.
      const points = trip.geometry?.coordinates?.length ? trip.geometry.coordinates : straightLine(scenario, trip.depot_id, trip.stops.map((stop) => stop.customer_id));
      points.forEach((point, at) => {
        const last = line[line.length - 1];
        if (at > 0 || !last || last[0] !== point[0] || last[1] !== point[1]) line.push(point);
      });
      return {
        id: trip.id, number: trip.sequence, depotId: trip.depot_id, start: trip.departure_time, end: trip.return_time,
        load: trip.load, capacity: type?.capacity || trip.load, distance: trip.distance_meters,
        stops: trip.stops.map((stop) => ({
          customerId: stop.customer_id, number: ++number, arrival: stop.arrival_time, service: stop.service_start_time,
          departure: stop.departure_time, waiting: stop.waiting_seconds, delivered: stop.delivered_demand,
        })),
      };
    });
    const start = trips[0]?.start ?? 0;
    const end = trips[trips.length - 1]?.end ?? start;
    const distance = trips.reduce((sum, trip) => sum + trip.distance, 0);
    const route: PlanRoute = {
      id: `R-${String(index + 1).padStart(2, '0')}`,
      index,
      vehicleId: vehicle.vehicle_id,
      plate: scenario.vehicles.find((item) => item.id === vehicle.vehicle_id)?.name || vehicle.vehicle_name || vehicle.vehicle_id,
      typeName: type?.name || vehicle.vehicle_type_id,
      depotId: vehicle.home_depot_id,
      shift: vehicle.shift_window,
      trips,
      stops: number,
      distance,
      start,
      end,
      cost: type ? type.fixed_activation_cost + (distance / 1000) * type.distance_cost_per_km + ((end - start) / 3600) * type.working_time_cost_per_hour : 0,
      use: Math.max(0, ...trips.map((trip) => (type ? trip.load / type.capacity : 0))),
      line,
    };
    trips.forEach((trip) => trip.stops.forEach((stop) => placed.set(stop.customerId, { route, trip, stop })));
    return route;
  });
  return { routes, placed, unserved: new Map((solution?.unserved ?? []).map((item) => [item.customer_id, item.reason_code])) };
}

export type CustomerState = 'planned' | 'excluded' | 'unserved' | 'pending';

/** Where a customer ended up in the plan. */
export function customerState(scenario: Scenario, plan: Plan, customerId: string): CustomerState {
  if (scenario.customers.find((item) => item.id === customerId)?.enabled === false) return 'excluded';
  if (plan.placed.has(customerId)) return 'planned';
  return plan.unserved.has(customerId) ? 'unserved' : 'pending';
}

export interface DepotWork { id: string; name: string; stops: number; vehicles: number; trips: number }

/** What each depot has to do in the plan. */
export const depotWork = (scenario: Scenario, plan: Plan): DepotWork[] => scenario.depots.map((depot) => {
  const own = plan.routes.filter((route) => route.depotId === depot.id);
  return { id: depot.id, name: depot.name, stops: own.reduce((sum, route) => sum + route.stops, 0), vehicles: own.length, trips: own.reduce((sum, route) => sum + route.trips.length, 0) };
});

/** The hours the day has to show, whole hours: from the first departure to the last return, and never less than one hour. */
export function daySpan(plan: Plan): TimeWindow {
  if (!plan.routes.length) return { start: 6 * 3600, end: 18 * 3600 };
  const start = Math.floor(Math.min(...plan.routes.map((route) => route.start)) / 3600) * 3600;
  const end = Math.ceil(Math.max(...plan.routes.map((route) => route.end)) / 3600) * 3600;
  return { start, end: Math.max(end, start + 3600) };
}

export interface RouteMatch { route: PlanRoute; stops: Set<string> }

/** The routes a search finds, by number, plate, depot, type or customer, and the customers it finds that are on none. */
export function searchPlan(scenario: Scenario, plan: Plan, query: string): { routes: RouteMatch[]; others: string[] } {
  const needle = query.trim().toLowerCase();
  if (!needle) return { routes: plan.routes.map((route) => ({ route, stops: new Set() })), others: [] };
  const found = new Set(scenario.customers.filter((customer) => [customer.id, customer.name].some((value) => value.toLowerCase().includes(needle))).map((customer) => customer.id));
  const routes = plan.routes.flatMap((route) => {
    const stops = new Set(route.trips.flatMap((trip) => trip.stops.map((stop) => stop.customerId)).filter((id) => found.has(id)));
    const named = [route.id, route.plate, route.vehicleId, route.depotId, route.typeName].some((value) => value.toLowerCase().includes(needle));
    return named || stops.size ? [{ route, stops }] : [];
  });
  return { routes, others: [...found].filter((id) => !plan.placed.has(id)) };
}
