// The form: checks what is filled in, sends it and says what happened.
import { byId } from '../site/dom';
import { language, onLanguage } from '../site/language';
import type { Knot } from './knot';
import { isTopic, isWish, needsMessage, payloadOf, problemsOf, shareOf, type Entry, type Field, type Problem, type Topic, type Wish } from './message';
import { contactText } from './text';

const FIELDS: Field[] = ['message', 'name', 'email'];

export function startForm(knot: Knot) {
  const form = byId<HTMLFormElement>('form');
  const sent = byId('sent');
  const send = byId<HTMLButtonElement>('send');
  const field = (name: string) => byId<HTMLInputElement | HTMLTextAreaElement>(name);
  let problems: Partial<Record<Field, Problem>> = {};
  let state: 'open' | 'sending' | 'failed' | 'sent' = 'open';
  let receiver = { name: '', email: '' };
  let share = -1;

  const read = (): Entry => {
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? '');
    return { wish: text('wish') as Wish, topics: data.getAll('topic') as Topic[], name: text('name'), email: text('email'), company: text('company'), message: text('message') };
  };

  /** Writes everything that depends on the language or on what has happened. */
  const write = () => {
    const text = contactText[language()];
    const entry = read();
    for (const name of FIELDS) {
      const problem = problems[name];
      const note = byId(`${name}-note`);
      note.textContent = problem ? text.problems[name === 'email' ? problem : 'missing'] : '';
      note.hidden = !problem;
      field(name).setAttribute('aria-invalid', String(Boolean(problem)));
    }
    byId('message-optional').hidden = needsMessage(entry.wish);
    field('message').required = needsMessage(entry.wish);
    send.textContent = state === 'sending' ? text.sending : text.send;
    send.disabled = state === 'sending';
    byId('status').textContent = state === 'failed' ? text.failed : '';
    byId('thanks').textContent = text.thanks(receiver.name);
    byId('answer').textContent = text.answer(receiver.email);
    byId('state').textContent = state === 'sent' ? text.states[4] : text.states[shareOf(entry) * 4];
  };
  /** The drawing follows the form. */
  const follow = () => {
    const now = state === 'sent' ? 1 : shareOf(read());
    if (now !== share) knot.show(now);
    share = now;
    write();
  };

  form.addEventListener('input', () => {
    // A mistake disappears as soon as it is corrected; new ones are only named when sending.
    const left = problemsOf(read());
    for (const name of FIELDS) if (problems[name] && !left[name]) delete problems[name];
    if (state === 'failed') state = 'open';
    follow();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state === 'sending') return;
    const entry = read();
    problems = problemsOf(entry);
    state = 'open';
    const first = FIELDS.find((name) => problems[name]);
    if (first) {
      write();
      field(first).focus();
      return;
    }
    state = 'sending';
    write();
    try {
      if (!window.OperartisApi) throw new Error('operartis-api.js is not loaded');
      const response = await window.OperartisApi.apiFetch('/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadOf(entry, language())),
      });
      // Everything else was checked here, so the server can only object to the email address.
      if (response.status === 400 || response.status === 422) {
        state = 'open';
        problems = { email: 'email' };
        write();
        field('email').focus();
        return;
      }
      if (!response.ok) throw new Error(`The server answered ${response.status}`);
    } catch {
      state = 'failed'; // what was written stays in the form
      write();
      return;
    }
    receiver = { name: entry.name.trim(), email: entry.email.trim() };
    form.reset();
    state = 'sent';
    form.hidden = true;
    sent.hidden = false;
    follow();
    window.scrollTo({ top: 0 });
    sent.focus({ preventScroll: true });
  });

  const reopen = () => {
    if (state === 'sent') state = 'open';
    form.hidden = false;
    sent.hidden = true;
    follow();
  };
  byId('again').addEventListener('click', () => {
    reopen();
    field('name').focus({ preventScroll: true });
  });

  // "Book a demo" and "Contact" lead to this page. Loading it again would lose what is filled in.
  document.querySelectorAll<HTMLAnchorElement>('a[href="./contact"]').forEach((link) => link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    reopen();
    form.scrollIntoView();
    form.querySelector<HTMLInputElement>('[name=wish]:checked')!.focus({ preventScroll: true });
  }));

  /** Links can say what the visitor wants, and what it is about, such as ./contact#build or ./contact#demo-routes. */
  const choose = () => {
    const [wish, topic] = window.location.hash.slice(1).split('-');
    if (isWish(wish)) form.querySelector<HTMLInputElement>(`[name=wish][value=${wish}]`)!.checked = true;
    if (isTopic(topic)) form.querySelector<HTMLInputElement>(`[name=topic][value=${topic}]`)!.checked = true;
    follow();
  };
  window.addEventListener('hashchange', choose);
  choose();
  onLanguage(write);
}
