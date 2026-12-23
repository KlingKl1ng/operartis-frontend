// Who may do what. The server decides; this only leaves out what it would refuse.
import type { Person } from '../api/types';

export const ROLES = ['owner', 'admin', 'member', 'user'] as const;
export const isPrivileged = (role?: string | null) => role === 'owner' || role === 'admin';

const mayManage = (me: Person, other: Person) => !!me.is_primary_owner
  || (me.role === 'owner' && other.role !== 'owner' && !other.is_primary_owner)
  || (me.role === 'admin' && !isPrivileged(other.role) && !other.is_primary_owner);

/** Role and status of an account. Nobody changes their own. */
export const mayChange = (me: Person, other: Person) => me.id !== other.id && mayManage(me, other);
/** How long a sign-in lasts: also one's own, for owners and admins. */
export const maySetSession = (me: Person, other: Person) => (me.id === other.id ? isPrivileged(me.role) : mayManage(me, other));

/** The roles to choose from for one account; its present role is always among them. */
export function rolesFor(me: Person, present: string): string[] {
  const roles: string[] = me.role === 'owner' ? (me.is_primary_owner ? [...ROLES] : ['admin', 'member', 'user']) : ['member', 'user'];
  return roles.includes(present) ? roles : [present, ...roles];
}
/** The roles a new account can be invited with. */
export const invitableRoles = (me: Person): string[] => ROLES.filter((role) => (role === 'owner' ? me.is_primary_owner : role !== 'admin' || me.role === 'owner'));

/** Ending an account is asked about first: its data is deleted afterwards. */
export const isEnding = (before: string, after: string) => after === 'ended' && before !== 'ended';

export const languagesOf = (person?: Person | null): string[] => (Array.isArray(person?.languages) ? person.languages : person?.locale ? [person.locale] : []);
export const nameOf = (person: Person) => person.full_name || person.email;

export const initials = (person: Person): string => {
  const words = (person.full_name || person.email.split('@')[0]).split(/[\s._-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
};

export const PROFILE_FIELDS = ['full_name', 'company_name', 'position_title', 'phone', 'languages', 'avatar_data_url'] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
/** How much of a profile is filled in, in percent, and what is missing. */
export function completion(person: Person): { percent: number; missing: ProfileField[] } {
  const missing = PROFILE_FIELDS.filter((field) => (field === 'languages' ? !languagesOf(person).length : !person[field]));
  return { percent: Math.round((1 - missing.length / PROFILE_FIELDS.length) * 100), missing };
}
