// Every request of the dashboard, in one place.
import { createApi } from '../../../app-shared/api';
import type { AdminOverview, AdminPerson, AdminPersonDetail, ApiKey, Artifact, AuditEvent, Guide, Invite, Notices, Overview, Person, ProfileUpdate, Run, Statistics } from './types';

const api = createApi();
const id = encodeURIComponent;

export const requests = {
  me: () => window.OperartisApi!.me() as unknown as Promise<Person>,
  /** `zone` is the device's time zone: runs are counted per day there when the profile names no zone. */
  overview: (zone: string) => api.get<Overview>(`/auth/dashboard/overview${zone ? `?tz=${id(zone)}` : ''}`),
  runs: () => api.get<Run[]>('/auth/dashboard/jobs'),
  artifacts: () => api.get<Artifact[]>('/auth/dashboard/artifacts'),
  statistics: () => api.get<Statistics>('/auth/dashboard/run-statistics'),
  download: (artifact: Artifact) => api.getForDownload(`/auth/dashboard/artifacts/${id(artifact.id)}/download`, artifact.filename),

  notices: () => api.get<Notices>('/auth/notifications'),
  markRead: (ids: string[], all = false) => api.post<Notices>('/auth/notifications/read', { notification_ids: ids, mark_all: all }),

  saveProfile: (profile: Partial<ProfileUpdate>) => api.patch<Person>('/auth/profile', profile),
  changePassword: (current: string, next: string) => api.post<unknown>('/auth/password/change', { current_password: current, new_password: next }),
  keys: () => api.get<ApiKey[]>('/auth/api-keys'),
  createKey: (key: { name?: string; password: string; expires_in_days?: number }) => api.post<ApiKey & { token: string }>('/auth/api-keys', key),
  revokeKey: (key: string) => api.delete<ApiKey>(`/auth/api-keys/${id(key)}`),

  guide: (of: string) => api.get<Guide>(`/auth/api-docs/${id(of)}/guide`),
  guideFile: (of: string, name: string) => api.getForDownload(`/auth/api-docs/${id(of)}/files/${id(name)}`, name),

  isOpen: async (address: string) => { try { await api.get<unknown>(address); return true; } catch { return false; } },

  admin: {
    overview: () => api.get<AdminOverview>('/auth/admin/overview'),
    people: () => api.get<AdminPerson[]>('/auth/admin/users'),
    person: (user: string) => api.get<AdminPersonDetail>(`/auth/admin/users/${id(user)}`),
    changePerson: (user: string, change: { role?: string; status?: string; session_ttl_hours?: number }) => api.patch<AdminPerson>(`/auth/admin/users/${id(user)}`, change),
    signOut: (user: string) => api.post<unknown>(`/auth/admin/users/${id(user)}/sessions/revoke`, {}),
    revokeKey: (user: string, key: string) => api.delete<ApiKey>(`/auth/admin/users/${id(user)}/api-keys/${id(key)}`),
    invites: () => api.get<Invite[]>('/auth/admin/invites'),
    invite: (email: string, role: string) => api.post<{ accept_url: string }>('/auth/invites', { email, role }),
    revokeInvite: (invite: string) => api.delete<unknown>(`/auth/admin/invites/${id(invite)}`),
    runs: () => api.get<Run[]>('/auth/admin/jobs'),
    audit: () => api.get<AuditEvent[]>('/auth/admin/audit-events'),
    announce: (announcement: { title: string; body: string; severity: string; action_url: string }) => api.post<unknown>('/auth/admin/announcements', announcement),
  },
};
