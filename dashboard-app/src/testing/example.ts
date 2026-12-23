// A small organization the tests use. The site's own lists are loaded the way the page loads them.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import type { AdminPerson, AdminPersonDetail, ApiKey, AuditEvent, Invite, Notice, Overview, Person, Run, Statistics } from '../api/types';
import type { Account, Data } from '../data/useAccount';
import { at, type Route } from '../domain/route';
import { TOOLS } from '../domain/tools';
import { translator, type Translator } from '../i18n';
import type { Page } from '../views/shared';

const site = (file: string) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
/** What the page's own scripts put into the window: the APIs, the changelog, the languages, the formats and the converter of the guide. */
export function browser() {
  const kept = new Map<string, string>();
  const window: Record<string, unknown> = { location: { pathname: '/dashboard', search: '', hash: '' }, addEventListener: () => undefined, matchMedia: () => ({ matches: false }) };
  window.window = window;
  window.self = window;
  const context = vm.createContext({ window, self: window, document: { documentElement: {} }, Intl, navigator: { language: 'en' } });
  for (const file of ['operartis-format.js', 'operartis-language-catalog.js', 'operartis-markdown.js', 'operartis-api-catalog.js', 'changelog-data.js']) vm.runInContext(site(file), context);
  const localStorage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, String(value)); }, clear: () => kept.clear() };
  return { window, localStorage };
}

/** An instant some hours ago, the way the server writes it: UTC, without saying so. */
export const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString().slice(0, 19);
const later = (days: number) => ago(-24 * days - 1);

export const owner: Person = { id: 'U1', email: 'mai@example.com', full_name: 'Mai Nguyen', role: 'owner', is_primary_owner: true, languages: ['vi', 'de'], timezone: 'Europe/Berlin' };
export const member: Person = { id: 'U2', email: 'jonas.weber@example.com', full_name: null, role: 'member' };

export const run = (patch: Partial<Run> = {}): Run => ({
  id: 'R1', module: 'vrp', job_type: 'route_optimization', status: 'completed', progress: 100, input_filename: 'Hanoi north.json', source: 'app',
  created_at: ago(3), updated_at: ago(2), started_at: '2026-12-01T08:00:00', completed_at: '2026-12-01T08:03:12', expires_at: later(180), user_email: owner.email, ...patch,
});
export const runs = [
  run(), run({ id: 'R2', module: 'surgery', job_type: 'surgery_planning', status: 'failed', error_text: 'No room is open.', input_filename: null, created_at: ago(5), updated_at: ago(5) }),
  run({ id: 'R3', module: 'sales_forecaster', job_type: 'queued_forecast', status: 'processing', progress: 42, completed_at: null, source: 'api', api_key_name: 'ERP', api_key_prefix: 'opk_ab', created_at: ago(1), updated_at: ago(1) }),
  run({ id: 'R4', module: 'workforce', job_type: 'roster_planning', status: 'cancelled', user_email: '[deleted account]', created_at: ago(9), updated_at: ago(9) }),
];

export const overview: Overview = {
  metrics: { jobs: 40, active_jobs: 1, reports_available: 3, artifact_bytes: 2_621_440 }, retention_days: 180, period_days: 30,
  period: { jobs: 12, completed_jobs: 9, failed_jobs: 1 }, previous_period: { jobs: 10, completed_jobs: 8, failed_jobs: 2 },
  activity: [{ date: '2026-12-21', total: 0, completed: 0, failed: 0 }, { date: '2026-12-22', total: 5, completed: 4, failed: 1 }, { date: '2026-12-23', total: 7, completed: 5, failed: 0 }],
};
export const statistics: Statistics = {
  total: 6, statuses: { completed: 3, failed: 1, canceled: 1, cancelled: 1 },
  modules: [
    { module: 'vrp', total: 4, statuses: { completed: 3, cancelled: 1 }, sources: { app: 4 }, last_run_at: ago(30) },
    { module: 'surgery', total: 2, statuses: { failed: 1, canceled: 1 }, sources: { app: 1, api: 1 }, last_run_at: ago(3) },
  ],
  sources: [{ source: 'app', total: 5, statuses: { completed: 3, canceled: 1, cancelled: 1 } }, { source: 'api', total: 1, statuses: { failed: 1 } }],
  recent_jobs: runs,
};
export const nobodysStatistics: Statistics = { total: 0, statuses: {}, modules: [], sources: [{ source: 'app', total: 0, statuses: {} }, { source: 'api', total: 0, statuses: {} }], recent_jobs: [] };

export const notice = (patch: Partial<Notice> = {}): Notice => ({ id: 'N1', category: 'security', severity: 'info', title: 'New login', body: 'Your account was just used to sign in.', details: { event: 'login_success' }, read_at: null, created_at: ago(2.6), ...patch });
export const announcement = notice({ id: 'N2', category: 'system', severity: 'warning', title: 'Maintenance on Sunday', body: 'The tools rest from 8 to 9.', details: { event: 'admin_announcement' }, action_url: '/dashboard#reports', read_at: ago(1), created_at: ago(4) });

export const apiKey = (patch: Partial<ApiKey> = {}): ApiKey => ({ id: 'K1', name: 'ERP', prefix: 'opk_ab', created_at: ago(50), expires_at: later(60), ...patch });
export const adminPerson = (patch: Partial<AdminPerson> = {}): AdminPerson => ({ ...member, status: 'active', session_ttl_hours: 12, created_at: '2026-11-02T09:00:00', last_login_at: ago(20), ...patch });
export const detail = (patch: Partial<AdminPersonDetail> = {}): AdminPersonDetail => ({ ...adminPerson(), run_statistics: statistics, api_keys: [apiKey()], ...patch });
export const invite = (patch: Partial<Invite> = {}): Invite => ({ id: 'I1', email: 'lena@example.com', role: 'member', status: 'pending', created_at: ago(8), expires_at: later(6), invited_by_email: owner.email, ...patch });
export const event = (patch: Partial<AuditEvent> = {}): AuditEvent => ({ id: 'A1', event_type: 'login_success', user_email: owner.email, details: { ip: '10.0.0.1' }, created_at: ago(2), ...patch });

export const data: Data = {
  me: owner, overview, runs, statistics, notices: { unread_count: 1, notifications: [notice(), announcement] }, keys: [apiKey(), apiKey({ id: 'K2', name: 'Old', revoked_at: ago(3) })],
  artifacts: [{ id: 'F1', module: 'vrp', filename: 'routes.xlsx', byte_size: 20_480, created_at: ago(2), expires_at: later(170) }],
  adminOverview: { metrics: { users: 2, active_users: 1, pending_invites: 1, active_sessions: 3, artifact_bytes: 5_000 }, user_statuses: { active: 1, ended: 1 }, invite_statuses: { pending: 1 }, job_statuses: { completed: 30, failed: 2 } },
  people: [adminPerson({ ...owner }), adminPerson()], invites: [invite()], allRuns: runs, audit: [event()],
} as Data;

export const account = (patch: Partial<Data> = {}, rest: Partial<Account> = {}): Account => ({ data: { ...data, ...patch }, failed: {}, tools: TOOLS, busy: false, reload: async () => null, put: () => undefined, ...rest });
const nothing = () => undefined;
export const page = (t: Translator = translator('en'), route: Route = at('overview'), of: Account = account()): Page => ({ t, account: of, route, go: nothing, swap: nothing, tell: nothing, active: true, round: 0 });
