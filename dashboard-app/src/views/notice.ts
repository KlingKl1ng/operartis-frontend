// A message from the system in the words of the page.
import type { Notice } from '../api/types';
import { accessChange, addressIn, DELETED, eventOf } from '../domain/notices';
import type { TextKey, Translator } from '../i18n';
import { roleName, stateName } from './Parts';

export function noticeWords(t: Translator, notice: Notice): { title: string; text: string } {
  const event = eventOf(notice);
  if (!event) return { title: notice.title, text: notice.body ?? '' };
  const details = notice.details ?? {};
  const say = (name: string) => String(details[name] ?? '');
  const module = say('module');
  const address = addressIn(notice);
  const change = event === 'account_access_updated' ? accessChange(notice) : '';
  return {
    title: t(`notice.${event}`),
    text: t(`notice.${event}${change}_text` as TextKey, {
      email: address === DELETED ? t('users.deleted') : address,
      module: module ? t.tool(module) : t('notice.a_tool'),
      role: roleName(t, say('role')), previous_role: roleName(t, say('previous_role')),
      status: stateName(t, say('status')), previous_status: stateName(t, say('previous_status')),
    }),
  };
}

/** The address an announcement leads to, if it is one of this site or a secure one. */
export function noticeLink(notice: Notice): string | null {
  const address = notice.action_url?.trim();
  if (!address || eventOf(notice)) return null;
  return /^\/(?!\/)/.test(address) || /^https:\/\//i.test(address) ? address : null;
}
