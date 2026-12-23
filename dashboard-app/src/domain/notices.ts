// What a message from the system is about. The server sends English texts; the page says them in its own language.
import type { Notice, Run } from '../api/types';
import type { Filter } from './route';
import { timeOf } from './time';

export const NOTICE_EVENTS = ['login_success', 'password_reset_requested', 'password_reset_completed', 'password_changed', 'account_access_updated', 'invite_accepted', 'invite_accepted_inviter', 'job_completed', 'job_failed'] as const;
export type NoticeEvent = (typeof NOTICE_EVENTS)[number];

// Messages from before the server named the event are known by their title, in the language they were written in.
const BY_TITLE: Record<string, NoticeEvent> = {
  'New login': 'login_success', 'Đăng nhập mới': 'login_success', 'Neue Anmeldung': 'login_success',
  'Password reset requested': 'password_reset_requested', 'Yêu cầu đặt lại mật khẩu': 'password_reset_requested', 'Passwort-Reset angefordert': 'password_reset_requested',
  'Welcome to Operartis': 'invite_accepted', 'Chào mừng đến với Operartis': 'invite_accepted', 'Willkommen bei Operartis': 'invite_accepted',
  'Invite accepted': 'invite_accepted_inviter', 'Lời mời đã được chấp nhận': 'invite_accepted_inviter', 'Einladung angenommen': 'invite_accepted_inviter',
  'Account access updated': 'account_access_updated', 'Quyền truy cập tài khoản đã được cập nhật': 'account_access_updated', 'Kontozugriff aktualisiert': 'account_access_updated',
  'Module run completed': 'job_completed', 'Lần chạy mô-đun đã hoàn thành': 'job_completed', 'Modullauf abgeschlossen': 'job_completed',
  'Module run failed': 'job_failed', 'Lần chạy mô-đun thất bại': 'job_failed', 'Modullauf fehlgeschlagen': 'job_failed',
  'Password changed': 'password_changed', 'Mật khẩu đã được thay đổi': 'password_changed', 'Passwort geändert': 'password_changed',
};

/** The event a message tells of, or null: then it is shown as it was written, like an announcement. */
export function eventOf({ title, body, details }: Notice): NoticeEvent | null {
  const said = String(details?.event ?? '').trim();
  if (said === 'invite_accepted' && (details?.accepted_user_id || details?.email)) return 'invite_accepted_inviter';
  if (said) return NOTICE_EVENTS.includes(said as NoticeEvent) ? (said as NoticeEvent) : null;
  const event = BY_TITLE[String(title ?? '').trim()] ?? null;
  // Both ways to a new password have the same title.
  return event === 'password_changed' && /đặt lại|reset successfully|zurückgesetzt/i.test(body ?? '') ? 'password_reset_completed' : event;
}

/** What the server writes in the place of an address once its account is deleted. */
export const DELETED = '[deleted account]';
export const addressIn = ({ body, details }: Notice): string => String(details?.email || (body ?? '').match(/[^\s]+@[^\s]+/)?.[0] || '');

/** Which parts of an account's access a message says were changed. */
export function accessChange({ details }: Notice): '' | '_role' | '_status' | '_role_and_status' {
  const changed = (now: unknown, before: unknown) => !!now && !!before && now !== before;
  const role = changed(details?.role, details?.previous_role);
  const status = changed(details?.status, details?.previous_status);
  return role && status ? '_role_and_status' : role ? '_role' : status ? '_status' : '';
}

export const firstWords = (text: string, most = 12): string => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length <= most ? words.join(' ') : `${words.slice(0, most).join(' ')}…`;
};

export type Entry = { key: string; time: number } & ({ run: Run; notice?: undefined } | { notice: Notice; run?: undefined });
/** Runs and messages in one list, the newest first. Messages about runs are left out: the run itself is there. */
export function entries(runs: Run[], notices: Notice[], filter: Filter): Entry[] {
  const list: Entry[] = [];
  if (filter !== 'system') for (const run of runs) list.push({ key: `job:${run.id}`, time: timeOf(run.updated_at || run.created_at) ?? 0, run });
  if (filter !== 'module-runs') for (const notice of notices) if (notice.category !== 'job') list.push({ key: `notification:${notice.id}`, time: timeOf(notice.created_at) ?? 0, notice });
  return list.sort((one, other) => other.time - one.time);
}
/** Where a message leads: to its run, or to itself in the list. */
export function focusOf({ id, category, details }: Notice): { filter: Filter; focus: string | null } {
  if (category !== 'job') return { filter: 'system', focus: `notification:${id}` };
  const run = details?.job_id ?? details?.jobId;
  return { filter: 'module-runs', focus: run ? `job:${String(run)}` : null };
}
