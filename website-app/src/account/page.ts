// What the pages for an invitation and a new password share: the form appears once the link is checked, and a message
// says what happened, in the language chosen at that moment.
import { byId } from '../site/dom';
import { startSettings } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup, type Lang, type MarkupText } from '../site/language';
import { siteMarkup } from '../site/text';
import { ask } from './ask';
import { passwordText, type AccountText, type Notice } from './text';

const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="off" d="M4 4l16 16"/></svg>';

function startPasswordToggles() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('.op-auth-password-toggle')) {
    const input = byId<HTMLInputElement>(button.getAttribute('aria-controls')!);
    button.innerHTML = EYE;
    const label = () => {
      const shown = input.type === 'text';
      const text = passwordText[language()][shown ? 'hide' : 'show'];
      button.setAttribute('aria-label', text);
      button.title = text;
      button.querySelector<SVGElement>('.off')!.style.display = shown ? '' : 'none';
    };
    button.addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
      label();
      input.focus();
    });
    onLanguage(label);
  }
}

export interface AccountPage {
  texts: Record<Lang, AccountText>;
  markup: MarkupText;
  /** Address that checks the link, or none if the link is incomplete. */
  check: string | null;
  /** Address and content to send, or what is wrong with the form. */
  send: () => { path: string; body: Record<string, string> } | Notice;
  /** After success: what is left to do, and where to go. */
  done: (data: Record<string, string>) => void;
  next: string;
  /** Time to read the message before going there. */
  wait: number;
}

export async function startAccountPage({ texts, markup, check, send, done, next, wait }: AccountPage) {
  const form = byId<HTMLFormElement>('form');
  const submit = byId<HTMLButtonElement>('submit');
  const message = byId('message');
  let notice: Notice | null = null;
  let sending = false;

  translateMarkup({ en: texts.en.title, vi: texts.vi.title, de: texts.de.title }, siteMarkup, markup);
  const write = () => {
    const text = texts[language()];
    message.textContent = notice && text.notices[notice]!;
    message.style.display = notice ? 'block' : 'none';
    message.dataset.kind = notice === 'done' ? 'success' : notice === 'checking' ? 'info' : 'error';
    submit.textContent = sending ? text.submitting : text.submit;
    submit.disabled = sending || notice === 'done';
    if (notice === 'invalid') byId('title').textContent = text.refused;
  };
  const say = (next: Notice | null) => { notice = next; write(); };
  const refuse = () => {
    form.hidden = byId('lead').hidden = true;
    byId('instead').hidden = false;
    say('invalid');
  };

  onLanguage(write);
  startSettings();
  startPasswordToggles();
  revealPage();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    // The browser checks the length only of what was typed, not of what a password manager filled in.
    const request = byId<HTMLInputElement>('password').value.length < 8 ? 'short' : send();
    if (typeof request === 'string') return say(request);
    sending = true;
    say(null);
    const answer = await ask(request.path, request.body);
    sending = false;
    if (answer === 'invalid') return refuse();
    if (answer === 'offline') return say('offline');
    done(answer.data);
    say('done');
    setTimeout(() => { location.href = next; }, wait);
  });

  if (!check) return refuse();
  say('checking');
  const answer = await ask(check);
  if (answer === 'invalid') return refuse();
  if (answer === 'offline') return say('offline');
  byId<HTMLInputElement>('email').value = answer.data.email || byId<HTMLInputElement>('email').value;
  form.hidden = false;
  say(null);
}
