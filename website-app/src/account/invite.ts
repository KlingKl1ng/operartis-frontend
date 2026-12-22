import { byId } from '../site/dom';
import { startAccountPage } from './page';
import { inviteMarkup, inviteText } from './text';

const token = new URLSearchParams(location.search).get('token') ?? '';
const value = (id: string) => byId<HTMLInputElement>(id).value;

startAccountPage({
  texts: inviteText,
  markup: inviteMarkup,
  check: token && `/auth/invites/validate?token=${encodeURIComponent(token)}`,
  send: () => ({ path: '/auth/invites/accept', body: { token, email: value('email'), full_name: value('full-name'), password: value('password') } }),
  done: (data) => window.OperartisApi?.setCsrf?.(data.csrf_token),
  next: './',
  wait: 900,
});
