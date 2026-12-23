// The input and result formats of backend/surgery/schemas.py and solver.py.

export interface DaySelector { dates: string[] | null; weekdays: number[] | null }
export interface Specialty { id: string; name: string | null }
export interface UrgencyClass { id: string; name: string | null; weight: number }
export interface Room { id: string; name: string | null; specialty_ids: string[]; equipment: string[] }
export interface RoomSession extends DaySelector {
  room_id: string; session_id: string; start: number; end: number; max_overtime: number; specialty_ids: string[] | null; include_holidays: boolean;
}
/** Days on which a room, or every room (``room_id`` null), takes no planned cases. */
export interface Closure { room_id: string | null; start: string; end: string }
export interface Surgeon { id: string; name: string | null; max_minutes_per_day: number; weekdays: number[] | null; unavailable: string[] }
export interface SurgeonDay { surgeon_id: string; date: string; minutes: number }
export interface BedRule extends DaySelector { icu: number | null; ward: number | null }
export interface TeamLimit extends DaySelector { start: number; end: number; rooms: number }
export interface Placement { date: string; room_id: string; session_id: string }
export interface Case {
  id: string; surgeon_id: string; specialty_id: string | null; procedure: string | null; minutes: number; minutes_sd: number;
  urgency_id: string | null; due_date: string | null; ready_date: string | null; icu_nights: number; ward_nights: number;
  needs: string[]; allowed_room_ids: string[] | null; planned: Placement | null; locked: boolean;
}
export interface Planning { turnover_minutes: number; safety_level: number; ward_target: number; freeze_days: number }
export interface Goals {
  waiting_day: number; late_day: number; unscheduled: number; unscheduled_minute: number; overtime_minute: number;
  ward_over_target: number; move_day: number; move_room: number; drop_planned: number;
}
/** One role of the team a running room needs, by its skill in the Workforce roster. */
export interface TeamRole { skill_id: string; per_room: number; name: string | null }
/** The saved Workforce roster the surgeon days and team limits were read from, with the rows it replaced. */
export interface RosterLink {
  input_id: string; version_id: string; roster_id: string; name: string; version_number: number; saved_at: string;
  ward_id: string; ward_name: string | null; team: TeamRole[]; period_start: string; period_days: number;
  first_day: string | null; last_day: string | null; matched: string[]; unmatched: string[];
  replaced_surgeon_days: SurgeonDay[]; replaced_team_limits: TeamLimit[];
}
export interface Scenario {
  schema_version: string; name: string; description: string | null; start_date: string; days: number; holidays: string[];
  specialties: Specialty[]; urgency_classes: UrgencyClass[]; rooms: Room[]; sessions: RoomSession[]; closures: Closure[];
  surgeons: Surgeon[]; surgeon_days: SurgeonDay[]; beds: BedRule[]; team_limits: TeamLimit[]; roster: RosterLink | null; cases: Case[];
  planning: Planning; goals: Goals; solver: { seed: number; time_limit_seconds: number };
}

export interface Issue {
  severity: 'error' | 'warning'; code: string; message: string; entity_type: string | null; entity_id: string | null;
  field: string | null; details: Record<string, unknown> | null;
}
export interface Validation { valid: boolean; schema_version: string; errors: Issue[]; warnings: Issue[]; counts: Record<string, number> }
export interface Imported extends Validation { scenario: Scenario }
export interface TemplateInfo {
  id: string; name: string; description: string | null; location: string; filename: string; start_date: string; days: number;
  counts: { cases: number; rooms: number; surgeons: number; specialties: number };
}
export interface JobStatus { job_id: string; status: string; progress: number; position: number; error: string | null }

/** One case with its place, as the server describes it. */
export interface PlannedCase {
  case_id: string; date: string; room_id: string; session_id: string; surgeon_id: string; specialty_id: string | null;
  procedure: string | null; minutes: number; urgency_id: string; late: boolean; moved: 'day' | 'room' | null; kept: boolean;
}
export interface Finding {
  code: string; message: string; case_id: string | null; room_id: string | null; session_id: string | null;
  surgeon_id: string | null; date: string | null; details: Record<string, unknown> | null;
}
export interface SessionLoad {
  date: string; room_id: string; session_id: string; start: number; end: number; cases: number; case_minutes: number;
  load_minutes: number; capacity: number; overtime_minutes: number;
}
export interface BedDay { date: string; icu_used: number; icu_free: number | null; ward_used: number; ward_free: number | null }
export interface SurgeonLoad { surgeon_id: string; date: string; minutes: number; limit: number; two_rooms_at_once: boolean }
export interface WaitingCase { case_id: string; urgency_id: string; blocked_by: Record<string, number>; sessions_possible: number; sessions_free: number }
export interface CostParts { waiting: number; late: number; unscheduled: number; overtime: number; ward_over_target: number; moved: number; total: number }
export interface Summary {
  cases: number; scheduled: number; waiting: number; missed_due_dates: number; missed_due_dates_most_urgent: number;
  room_use_percent: number; planned_overtime_minutes: number; planned_cases_moved: number; planned_cases_dropped: number;
}
export interface Verification {
  valid: boolean; verifier_version: string; findings: Finding[]; summary: Summary; cost: CostParts;
  sessions: SessionLoad[]; beds: BedDay[]; surgeons: SurgeonLoad[]; waiting: WaitingCase[];
}
/** One row of a plan as the page holds and sends it. */
export type Row = Placement & { case_id: string };
export type ChangeKind = 'dropped' | 'day' | 'room' | 'session' | 'new';
/** A case whose place in the plan is not the one the patient knows. ``reason``: the rule that closes the known place, if one does. */
export interface Change {
  case_id: string; kind: ChangeKind; from: Placement | null; to: Placement | null; days: number | null; reason: string | null;
  surgeon_id: string; specialty_id: string | null; procedure: string | null; minutes: number; urgency_id: string;
}
/** A plan with its figures: the answer of a check, and the core of a planning result. */
export interface Checked {
  assignments: PlannedCase[]; verification: Verification; changes: Change[];
  /** Frozen or locked dates that break a rule with the input as it is, and so are not kept. */
  released_locks: Array<{ case_id: string; reason: string }>;
}
/** Where one case could go in the plan as it stands. ``cost_change`` compares with its place now; lower is better. */
export interface MoveOption extends Placement { current: boolean; blockers: string[]; cost_change: number }
export interface MoveOptions { case_id: string; held: boolean; placed: boolean; waiting_cost_change: number; options: MoveOption[] }

// ---- The link to Workforce Scheduling ----

/** A roster saved in the user's Workforce library: the newest of one version of a saved input. */
export interface SavedRoster {
  roster_id: string; saved_at: string; input_id: string; name: string; version_id: string; version_number: number;
  start_date: string | null; end_date: string | null; staff: number | null; ward_ids: string[] | null;
  legal: boolean; missing_staff: number; edited: boolean; repaired: boolean;
}
export interface RosterList { workforce_open: boolean; rosters: SavedRoster[] }
/** What a saved roster says about the input, before it is used. */
export interface RosterPreview {
  roster: { roster_id: string; input_id: string; name: string; version_id: string; version_number: number; saved_at: string; start_date: string; end_date: string };
  wards: Array<{ id: string; name: string | null; surgeons: number }>;
  ward_id: string;
  /** The skills worked on the ward: the usual number of people on a day, and how many of them are surgeons of the plan. */
  skills: Array<{ id: string; name: string | null; people: number; surgeons: number }>;
  team: Array<{ skill_id: string; per_room: number }>;
  matched: string[]; unmatched: string[];
  first_day: string | null; last_day: string | null; days_covered: number; days_outside: number;
  days: Array<{ date: string; surgeons: number; rooms: number | null }>;
}
/** One staffing time of a Workforce input: people of a skill on a ward between two times of day, on exact dates. */
export interface TimeDemand { ward_id: string; skill_id: string; dates: string[]; start: number; end: number; people: number }
/** The theatre staff a plan needs: rooms in use over the day, times the team of one room. */
export interface TheatreDemand {
  input_id: string; version_id: string; name: string; ward_id: string; ward_name: string | null; team: TeamRole[];
  first_day: string; last_day: string;
  days: Array<{ date: string; rooms: number; windows: Array<{ start: number; end: number; rooms: number }> }>;
  time_demand: TimeDemand[];
}

// ---- The private library of saved inputs ----

/** A plan kept with a saved version. ``summary`` is what the verifier said when it was stored. */
export interface SavedPlan {
  id: string; created_at: string; assignments?: Row[];
  summary: { valid: boolean; breaches: number; cases: number; scheduled: number; waiting: number; missed_due_dates: number; missed_due_dates_most_urgent: number; room_use_percent: number };
}
export interface SavedVersion {
  id: string; version_number: number; created_at: string; byte_size: number; plan_count: number; latest_plan: SavedPlan | null;
  summary: { cases: number; rooms: number; surgeons: number; days: number; start_date: string; end_date: string; given_dates: number; roster: string | null };
}
export interface SavedInput {
  id: string; name: string; source_filename: string | null; created_at: string; updated_at: string;
  version_count: number; latest_version: SavedVersion | null; versions: SavedVersion[];
}
export interface SaveAnswer { input: SavedInput; version: SavedVersion; created: boolean }
export interface OpenedVersion { input: SavedInput; version: SavedVersion; scenario: Scenario; plan: SavedPlan | null }

export interface Result extends Checked {
  status: 'complete' | 'waiting_list';
  metadata: { engine: string; engine_version: string; seed: number; steps: number; seconds: number; stopped_by: string; repeatable: boolean; first_plan_cost: number };
}
