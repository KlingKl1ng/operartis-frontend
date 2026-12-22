import { byId } from '../site/dom';
import { startAccountPage } from './page';
import { resetMarkup, resetText } from './text';

const asked = new URLSearchParams(location.search);
const token = asked.get('token') ?? '';
const field = (id: string) => byId<HTMLInputElement>(id);
field('email').value = asked.get('email')?.trim() ?? '';

startAccountPage({
  texts: resetText,
  markup: resetMarkup,
  check: token && field('email').value && `/auth/password/reset/validate?email=${encodeURIComponent(field('email').value)}&token=${encodeURIComponent(token)}`,
  send: () => (field('password').value === field('confirm-password').value
    ? { path: '/auth/password/reset/confirm', body: { email: field('email').value, token, new_password: field('password').value } }
    : 'mismatch'),
  done: () => { field('password').value = field('confirm-password').value = ''; },
  next: './dashboard',
  wait: 1200,
});
