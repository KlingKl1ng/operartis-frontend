// The Workforce Scheduling input and result, as the backend sends them (backend/workforce/schemas.py).

export type RuleSetId = 'DE' | 'VN' | 'NEUTRAL';

export interface Segment { start: number; end: number }
export interface ShiftBreak { minutes: number; earliest_start: number; latest_start: number; counts_as_work: boolean }
export interface Shift {
  id: string;
  name: string;
  kind: 'work' | 'duty' | 'standby';
  segments: Segment[];
  breaks: ShiftBreak[];
  ward_ids: string[] | null;
}
export interface Skill { id: string; name: string; covers: string[] }
export interface Ward { id: string; name: string }

export interface StaffMember {
  id: string;
  name: string | null;
  skills: Array<{ skill_id: string; valid_until: string | null }>;
  home_ward_id: string;
  other_ward_ids: string[];
  contract: { weekly_minutes: number };
  limits: Record<string, unknown>;
  extended_duty_consent: boolean;
  night_worker: boolean | null;
  balances: Record<string, unknown>;
}

export interface DaySelector { dates: string[] | null; weekdays: number[] | null; include_holidays: boolean }
export interface Demand extends DaySelector { ward_id: string; shift_id: string; skill_id: string; minimum: number; preferred: number | null; break_cover?: number | null }
/** People needed by time of day; minutes from midnight, an end above 1440 runs into the next day. */
export interface TimeDemand extends DaySelector { ward_id: string; skill_id: string; start: number; end: number; people: number }
export interface RunLimit { shortest: number; longest: number }
export interface RotationGroup {
  id: string;
  name: string;
  ward_id: string;
  skill_id: string;
  staff_ids: string[];
  shift_ids: string[] | null;
  cycle_start: string | null;
  work_days: RunLimit | null;
  days_off: RunLimit | null;
  shift_runs: Record<string, RunLimit> | null;
}
export interface PatientCount extends DaySelector { ward_id: string; care_level_id: string; patients: number }
export interface StaffingRatio { ward_id: string | null; shift_id: string; skill_id: string; care_level_id: string; patients_per_person: number }
export interface Absence { staff_id: string; start: string; end: string; counts_towards_hours: boolean }
export interface Wish { staff_id: string; date: string; kind: 'want' | 'avoid'; shift_id: string | null; weight: number }
export interface Assignment { staff_id: string; date: string; shift_id: string; ward_id: string; skill_id: string; break_starts?: number[] | null }
export interface FixedDay { staff_id: string; date: string; shift_id: string | null; ward_id: string | null; skill_id: string | null }
export interface RuleOverride { rule: string; value: unknown; reason: string | null }

export interface Goals {
  minimum_staffing: number;
  preferred_staffing: number;
  extra_staffing: number;
  target_hours: number;
  ergonomics: number;
  wishes: number;
  rotation: number;
  /** Each day that differs from the published roster in a repair */
  changes?: number;
  fairness: number;
}

export interface Scenario {
  schema_version: string;
  name: string;
  description: string | null;
  start_date: string;
  days: number;
  timezone: string;
  holidays: string[];
  rules: { rule_set: RuleSetId; overrides: RuleOverride[]; forbidden_sequences: Array<[string, string]> };
  skills: Skill[];
  wards: Ward[];
  shifts: Shift[];
  staff: StaffMember[];
  demand: Demand[];
  time_demand: TimeDemand[];
  care_levels: Array<{ id: string; name: string }>;
  patients: PatientCount[];
  staffing_ratios: StaffingRatio[];
  absences: Absence[];
  wishes: Wish[];
  fixed: FixedDay[];
  previous: Assignment[];
  previous_start: string | null;
  rotations: RotationGroup[];
  goals: Goals;
  solver: { time_limit_seconds: number; seed: number };
}

export interface Issue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  field: string | null;
  details: Record<string, unknown> | null;
}
export interface Validation { valid: boolean; schema_version: string; errors: Issue[]; warnings: Issue[]; counts: Record<string, number> }
export interface Imported extends Validation { scenario: Scenario }

export interface TemplateInfo {
  id: string;
  name: string;
  description: string | null;
  location: string;
  filename: string;
  start_date: string;
  days: number;
  rule_set: RuleSetId;
  counts: { staff: number; wards: number; shifts: number; skills: number };
}

export interface RuleSource { basis: 'law' | 'advice' | 'default' | 'agreement'; reference: string; url: string | null; checked_on: string | null; note: string | null }
export interface RuleSet { id: RuleSetId; name: string; values: Record<string, unknown>; sources: Record<string, RuleSource> }

export interface JobStatus {
  job_id: string;
  status: 'queued' | 'processing' | 'cancel_requested' | 'completed' | 'failed' | 'canceled' | 'cancelled';
  progress: number;
  position: number;
  error: string | null;
  warnings: Issue[];
}

export interface Finding { code: string; message: string; staff_id: string | null; date: string | null; rule: string | null; actual: number | null; limit: number | null }
export interface CoverageLine { date: string; ward_id: string; shift_id: string; skill_id: string; minimum: number; preferred: number; planned: number }
export interface StaffSummary {
  staff_id: string;
  shifts: number;
  worked_minutes: number;
  target_minutes: number;
  nights: number;
  weekends: number;
  holidays: number;
  wishes_met: number;
  wishes_total: number;
}
export interface Gap {
  date: string;
  ward_id: string;
  shift_id: string;
  skill_id: string;
  minimum: number;
  planned: number;
  missing: number;
  people: { absent: number; not_allowed: number; already_working: number; rest_or_hours: number; could_work: number };
}
/** Minutes from midnight of the date; may run past 1440. */
export interface BreakGap { date: string; ward_id: string; shift_id: string; skill_id: string; start: number; end: number; required: number; present: number }
export interface RotationOutcome {
  group_id: string;
  name: string;
  ward_id: string;
  skill_id: string;
  cycle_start: string;
  shift_ids: string[];
  /** People per shift (rows, in the order of shift_ids) and weekday, Monday first. */
  requirement: number[][];
  work_days: [number, number];
  days_off: [number, number];
  shift_runs: Array<[number, number]>;
  forbidden: string[][];
  /** One line per week, Monday to Sunday: a shift id or "-" for a day off. */
  lines: string[][];
  keeps_rules: boolean;
  problems: string[];
  seconds: number;
  people: Array<{ staff_id: string; first_line: number; followed_days: number; days: number }>;
}
export interface ShiftSelection { ward_id: string; skill_id: string; short_minutes: number; extra_minutes: number }
export interface Result {
  status: 'complete' | 'short_staffed';
  assignments: Assignment[];
  gaps: Gap[];
  score: { total: number; goals: Record<string, number>; ergonomics: Record<string, number> };
  verification: {
    verifier_version: string;
    legal: boolean;
    breaches: Finding[];
    open_points: Finding[];
    coverage: CoverageLine[];
    missing_staff: number;
    staff: StaffSummary[];
    break_gaps?: BreakGap[];
  };
  rotations?: RotationOutcome[];
  shift_selection?: ShiftSelection[];
  metadata: {
    engine: string; engine_version: string; seed: number; steps: number; seconds: number; stopped_by: string; steps_per_second: number | null; repeatable: boolean;
    /** "repair" for a roster repaired after an absence */
    mode?: string;
    /** Changed by hand after planning */
    edited?: boolean;
  };
  repair?: RepairInfo;
}

export interface Placement { shift_id: string; ward_id: string; skill_id: string }
/** One person and day that differs from the published roster. */
export interface Change {
  staff_id: string;
  date: string;
  /** The absence took the published shift away. */
  absent: boolean;
  before: Placement[];
  after: Placement[];
}
export interface RepairInfo { from_date: string; changes: Change[]; changed_days: number; people_changed: number; seconds: number }

/** The roster figures the server gives for a roster changed by hand. */
export type Checked = Pick<Result, 'status' | 'assignments' | 'gaps' | 'score' | 'verification' | 'rotations'>;

export interface CellBreak { code: string; message: string; date: string | null; rule: string | null; actual: number | null; limit: number | null }
export interface CellChoice extends Placement {
  current: boolean;
  allowed: boolean;
  breaks: CellBreak[];
  minimum: number;
  preferred: number;
  /** Planned without this person */
  planned: number;
}
export interface CellAnswer {
  staff_id: string;
  date: string;
  current: Assignment[];
  locked: boolean;
  absent: boolean;
  off: { allowed: boolean; breaks: CellBreak[]; current: boolean };
  choices: CellChoice[];
}

// ---- Library of saved inputs ----

export interface SavedRosterSummary {
  legal: boolean; breaches: number; missing_staff: number; cover_percent: number; assignments: number;
  edited: boolean; repaired: boolean; changed_days: number | null; wards: number | null;
}
export interface SavedRoster { id: string; job_id: string | null; ward_ids: string[] | null; created_at: string; summary: SavedRosterSummary; result?: Result }
export interface SavedVersion {
  id: string; version_number: number; created_at: string; byte_size: number; roster_count: number; latest_roster: SavedRoster | null;
  summary: { staff: number; wards: number; shifts: number; days: number; start_date: string; end_date: string; rule_set: string; absences: number; locked_days: number };
}
export interface SavedInput {
  id: string; name: string; source_filename: string | null; created_at: string; updated_at: string;
  version_count: number; latest_version: SavedVersion | null; versions: SavedVersion[];
}
export interface SaveAnswer { input: SavedInput; version: SavedVersion; created: boolean }
export interface OpenedVersion { input: SavedInput; version: SavedVersion; scenario: Scenario; roster: SavedRoster | null }
