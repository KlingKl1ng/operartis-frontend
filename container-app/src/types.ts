// The load plan and its result, as backend/container/schemas.py and engine.py define them.

export type Rotation = 'all' | 'upright' | 'none';

export interface Item {
  id: string;
  sku: string;
  name: string;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  weight_kg: number;
  quantity: number;
  rotation: Rotation;
  /** null: no limit. 0: nothing may stand on the box. */
  max_top_kg: number | null;
  stop: number;
  customer: string;
  order: string;
  priority: boolean;
  enabled: boolean;
}

export type AxleKey = 'front' | 'rear' | 'steer' | 'drive' | 'trailer';

export interface Container {
  id: string;
  name: string;
  kind: 'container' | 'truck' | 'trailer';
  length_cm: number;
  width_cm: number;
  height_cm: number;
  payload_kg: number;
  axles: {
    kind: 'rigid' | 'semi';
    groups: Array<{ key: AxleKey; position_cm: number; tare_kg: number; limit_kg: number }>;
    kingpin_cm: number;
    steer_share: number;
  } | null;
}

export interface Settings {
  goal: 'single' | 'fewest';
  max_containers: number;
  unloading_order: boolean;
  reach_cm: number;
  weight_rules: boolean;
  centre_tolerance_pct: number;
  time_limit_seconds: number;
  seed: number;
}

export interface LoadPlan {
  name: string;
  container: Container;
  items: Item[];
  settings: Settings;
}

/** One box, in millimetres from the front wall, the left wall and the floor. The list is in loading order. */
export interface Placement { item_id: string; x: number; y: number; z: number; l: number; w: number; h: number; stop: number }

export interface Stage {
  after_stop: number;
  weight_kg: number;
  centre_mm: number | null;
  axles: Array<{ key: AxleKey; position_mm: number; limit_kg: number; load_kg: number }>;
}

export interface Load {
  number: number;
  placements: Placement[];
  units: number;
  weight_kg: number;
  volume_m3: number;
  volume_pct: number;
  weight_pct: number;
  front_gap_mm: number;
  used_length_mm: number;
  centre_mm: number | null;
  centre_across_mm: number | null;
  centre_range_mm: [number, number] | null;
  stages: Stage[];
  weight_rules_met: boolean;
  loading_path_clear: boolean;
}

export interface Result {
  container: { length_mm: number; width_mm: number; height_mm: number };
  containers: Load[];
  left_over: Array<{ item_id: string; quantity: number; reason: 'too_large' | 'too_heavy' | 'no_room' }>;
  summary: {
    containers: number; fewest_possible: number; units_loaded: number; units_total: number;
    weight_kg: number; volume_m3: number; volume_pct: number; weight_pct: number;
  };
  search: { loads_tried: number; seconds: number };
}

export const DEFAULT_SETTINGS: Settings = {
  goal: 'fewest', max_containers: 20, unloading_order: true, reach_cm: 100, weight_rules: true, centre_tolerance_pct: 5, time_limit_seconds: 20, seed: 1,
};

/** A load plan saved to the owner's library, with its versions (newest first). */
export interface SavedVersion {
  id: string;
  version_number: number;
  created_at: string;
  summary: { lines: number; lines_selected: number; units: number; weight_kg: number; volume_m3: number; stops: number; container_id: string; container_name: string; goal: Settings['goal'] };
  result_count: number;
  latest_result: SavedResult | null;
}
export interface SavedResult {
  id: string;
  job_id: string | null;
  created_at: string;
  summary: Pick<Result['summary'], 'containers' | 'fewest_possible' | 'units_loaded' | 'units_total' | 'volume_pct' | 'weight_pct'>;
  result?: Result;
}
export interface SavedPlan {
  id: string;
  name: string;
  source_filename: string | null;
  created_at: string;
  updated_at: string;
  version_count: number;
  latest_version: SavedVersion | null;
  versions: SavedVersion[];
}
export interface SaveAnswer { plan: SavedPlan; version: SavedVersion; created: boolean }
export interface OpenedVersion { plan: SavedPlan; version: SavedVersion; input: LoadPlan; result: SavedResult | null }
