// What the routing backend (backend/vrp) takes and gives. Times are seconds from the start of the planning day.

export type DataKind = 'depots' | 'customers' | 'vehicleTypes' | 'vehicles';
export type LonLat = [number, number];

export interface TimeWindow {
  start: number;
  end: number;
}

export interface Depot {
  id: string;
  name: string;
  coordinates: LonLat;
  operating_window: TimeWindow;
  reload_duration_seconds: number;
  supported_vehicle_type_ids: string[] | null;
}

export interface Customer {
  id: string;
  name: string;
  coordinates: LonLat;
  demand: number;
  service_duration_seconds: number;
  time_window: TimeWindow;
  required: true;
  compatible_depot_ids: string[] | null;
  compatible_vehicle_type_ids: string[] | null;
  address_label: string | null;
  /** Omitted when true; disabled customers stay in the scenario but are not planned. */
  enabled?: boolean;
}

export interface VehicleType {
  id: string;
  name: string;
  capacity: number;
  fixed_activation_cost: number;
  distance_cost_per_km: number;
  working_time_cost_per_hour: number;
  routing_profile: string;
  speed_factor: number;
  compatible_depot_ids: string[] | null;
}

export interface Vehicle {
  id: string;
  name: string | null;
  vehicle_type_id: string;
  home_depot_id: string;
  shift_window: TimeWindow;
  enabled: boolean;
}

export interface Scenario {
  schema_version: '1.0';
  name: string;
  description: string | null;
  planning_date: string;
  timezone: string;
  currency: string;
  demand_unit: string;
  depots: Depot[];
  customers: Customer[];
  vehicle_types: VehicleType[];
  vehicles: Vehicle[];
  objective: {
    distance_weight: number;
    working_time_weight: number;
    waiting_weight: number;
  };
  solver: {
    seed: number;
    time_limit_seconds: number;
    matrix_provider: 'auto' | 'osrm' | 'precomputed' | 'haversine';
    include_geometry: boolean;
  };
  matrix?: unknown;
}

export interface ServerIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  entity_type?: string | null;
  entity_id?: string | null;
  field?: string | null;
  details?: Record<string, unknown> | null;
}

export interface ScenarioTemplate {
  id: string;
  name: string;
  description: string | null;
  location: string;
  filename: string;
  planning_date: string;
  currency: string;
  demand_unit: string;
  vehicle_types: string[];
  counts: { depots: number; customers: number; vehicle_types: number; vehicles: number };
}

export interface SavedPlanInfo {
  id: string;
  job_id: string | null;
  created_at: string;
  summary: {
    total_cost?: number;
    distance_meters?: number;
    vehicles_used?: number;
    trips?: number;
    customers_served?: number;
    customers_total?: number;
    currency?: string;
    solver_version?: string;
  };
}

export interface SavedScenarioVersion {
  id: string;
  version_number: number;
  created_at: string;
  byte_size: number;
  plan_count: number;
  latest_plan: SavedPlanInfo | null;
  summary: {
    scenario_name?: string;
    planning_date?: string;
    currency?: string;
    counts?: { depots: number; customers: number; vehicle_types: number; vehicles: number };
  };
}

export interface SavedScenario {
  id: string;
  name: string;
  source_filename: string | null;
  created_at: string;
  updated_at: string;
  version_count: number;
  latest_version: SavedScenarioVersion | null;
  versions: SavedScenarioVersion[];
}

export interface SavedScenarioList {
  scenarios: SavedScenario[];
  limits: { scenarios: number; library_bytes: number };
}

export interface SaveScenarioResult {
  scenario: SavedScenario;
  version: SavedScenarioVersion;
  created: boolean;
}

export interface OpenedScenarioVersion {
  scenario: SavedScenario;
  version: SavedScenarioVersion;
  report: ScenarioCheck;
  plan: (SavedPlanInfo & { solution: Solution }) | null;
}

export interface AttachPlanResult {
  plan: SavedPlanInfo;
  version: SavedScenarioVersion;
  created: boolean;
}

export interface ScenarioCheck {
  valid: boolean;
  schema_version: string;
  normalized_scenario: Scenario;
  errors: ServerIssue[];
  warnings: ServerIssue[];
  counts: Record<string, number>;
  matrix?: Record<string, unknown> | null;
}

export interface SolveAccepted {
  job_id: string;
  status: string;
  status_url: string;
  result_url: string;
}

export interface JobStatus {
  job_id: string;
  module: string;
  job_type: string;
  status: string;
  progress: number;
  stage: string;
  error: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  warnings: ServerIssue[];
}

export interface SolutionStop {
  customer_id: string;
  sequence: number;
  arrival_time: number;
  service_start_time: number;
  departure_time: number;
  waiting_seconds: number;
  delivered_demand: number;
  load_after: number;
  time_window: TimeWindow;
}

export interface SolutionTrip {
  id: string;
  sequence: number;
  depot_id: string;
  vehicle_type_id: string;
  departure_time: number;
  return_time: number;
  latest_departure: number;
  distance_meters: number;
  duration_seconds: number;
  waiting_seconds: number;
  load: number;
  reload_before_seconds: number;
  stops: SolutionStop[];
  geometry: { type: 'LineString'; coordinates: LonLat[] } | null;
  geometry_error?: string;
}

export interface SolutionVehicle {
  vehicle_id: string;
  vehicle_name: string | null;
  vehicle_type_id: string;
  home_depot_id: string;
  shift_window: TimeWindow;
  trips: SolutionTrip[];
}

export interface Solution {
  schema_version: string;
  status: 'feasible' | 'infeasible';
  input_hash: string;
  metadata: {
    solver_version: string;
    seed: number;
    runtime_seconds: number;
    matrix: Record<string, unknown>;
    configuration: Record<string, unknown>;
    /** Which search engine produced the plan; `engine_fallback` says why the heuristic took over. */
    engine?: 'pyvrp' | 'heuristic';
    engine_fallback?: string;
    /** True when the time limit cut the search short; the plan is still verified. */
    stopped_by_time_limit?: boolean;
    time_limited_phases?: string[];
    /** PyVRP: the seeds searched side by side, and the one whose plan was cheapest. */
    seeds_searched?: number[];
    best_seed?: number;
  };
  summary: {
    customers_total: number;
    customers_served: number;
    customers_unserved: number;
    vehicles_used: number;
    trips: number;
    activation_cost: number;
    distance_cost: number;
    working_time_cost: number;
    total_cost: number;
    distance_meters: number;
    waiting_seconds: number;
  };
  objective: Record<string, number>;
  vehicles: SolutionVehicle[];
  unserved: Array<{ customer_id: string; reason_code: string; details: Record<string, unknown> }>;
  verification: {
    passed: boolean;
    errors: Array<Record<string, unknown>>;
    warnings: Array<Record<string, unknown>>;
  };
}
