// What the server answers. The names are its own (backend/schemas.py).

export type Role = 'owner' | 'admin' | 'member' | 'user';

export interface Person {
  id: string;
  email: string;
  full_name?: string | null;
  company_name?: string | null;
  position_title?: string | null;
  gender?: string | null;
  phone?: string | null;
  /** Profiles from before 'languages' hold one language here. */
  locale?: string | null;
  languages?: string[];
  timezone?: string | null;
  avatar_data_url?: string | null;
  role: string;
  is_primary_owner?: boolean;
}

export interface Run {
  id: string;
  module: string;
  job_type: string;
  status: string;
  progress: number;
  input_filename?: string | null;
  error_text?: string | null;
  source: string;
  api_key_name?: string | null;
  api_key_prefix?: string | null;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  expires_at: string;
  /** Only in the list of the whole organization. */
  user_email?: string | null;
}

export interface Artifact {
  id: string;
  module: string;
  filename: string;
  byte_size: number;
  created_at: string;
  expires_at: string;
}

export interface Notice {
  id: string;
  category: string;
  severity: string;
  title: string;
  body?: string | null;
  /** Where an announcement leads, if its writer gave an address. */
  action_url?: string | null;
  details?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at: string;
}
export interface Notices { unread_count: number; notifications: Notice[] }

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  last_used_at?: string | null;
  expires_at?: string | null;
  revoked_at?: string | null;
  created_at: string;
}

export type Counts = Record<string, number>;
export interface Day { date: string; total: number; completed: number; failed: number }
export interface Overview {
  metrics: Counts;
  retention_days: number;
  period_days: number;
  period: Counts;
  previous_period: Counts;
  activity: Day[];
}

export interface Statistics {
  total: number;
  statuses: Counts;
  modules: Array<{ module: string; total: number; statuses: Counts; sources: Counts; last_run_at?: string | null }>;
  sources: Array<{ source: string; total: number; statuses: Counts }>;
  recent_jobs: Run[];
}

export interface AdminPerson extends Person {
  status: string;
  session_ttl_hours: number;
  created_at: string;
  last_login_at?: string | null;
  profile_updated_at?: string | null;
  /** Set while the status is "ended"; the server deletes the account from deletion_due_at on. */
  ended_at?: string | null;
  deletion_due_at?: string | null;
}
export interface AdminPersonDetail extends AdminPerson { run_statistics: Statistics; api_keys: ApiKey[] }

export interface Invite {
  id: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
  expires_at: string;
  invited_by_email?: string | null;
}
export interface AuditEvent { id: string; event_type: string; user_email?: string | null; details?: Record<string, unknown> | null; created_at: string }
export interface AdminOverview { metrics: Counts; user_statuses: Counts; invite_statuses: Counts; job_statuses: Counts }

export interface Guide { markdown: string; files: string[] }

export interface ProfileUpdate {
  full_name: string; company_name: string; position_title: string; gender: string; phone: string; languages: string[]; timezone: string;
  /** Only sent when the picture was changed; null takes it away. */
  avatar_data_url?: string | null;
}
