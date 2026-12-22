// The top bar and the footer, the same on every page: phone menu, language, theme, sign-in and the year.
import { byId, closest } from './dom';
import { language, onLanguage } from './language';
import { siteText } from './text';

/** Below this width the menu folds into a button (see site.css). */
const FOLDS_AT = 1120;

function startMenu() {
  const bar = byId('top');
  const button = byId('menu');
  const isOpen = () => bar.classList.contains('menu');
  const toggle = (open: boolean) => {
    bar.classList.toggle('menu', open);
    button.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  button.addEventListener('click', () => toggle(!isOpen()));
  byId('nav').addEventListener('click', (event) => { if (closest(event, 'a')) toggle(false); });
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    toggle(false);
    button.focus();
  });
  window.addEventListener('resize', () => { if (window.innerWidth > FOLDS_AT) toggle(false); });
}

function startLanguageButtons() {
  const group = byId('langs');
  group.addEventListener('click', (event) => {
    const chosen = closest(event, 'button')?.dataset.lang;
    if (chosen) window.setOperartisLang?.(chosen as OperartisLang);
  });
  onLanguage(() => group.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.lang === language()))));
}

function startThemeButton() {
  const button = byId('theme');
  const next: Record<OperartisThemeMode, OperartisThemeMode> = { system: 'light', light: 'dark', dark: 'system' };
  const current = () => window.getOperartisTheme?.() ?? 'system';
  const show = () => {
    const label = siteText[language()].theme[current()];
    button.dataset.now = current();
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  button.addEventListener('click', () => window.setOperartisTheme?.(next[current()]));
  window.addEventListener('operartis:theme-change', show);
  onLanguage(show);
}

function startAccountLink() {
  const link = byId('account');
  const signedIn = () => Boolean(window.OperartisAuth?.getUser());
  const show = () => { link.textContent = signedIn() ? siteText[language()].dashboard : siteText[language()].signIn; };
  link.addEventListener('click', (event) => {
    if (!window.OperartisAuth || signedIn()) return; // the link itself leads to the dashboard
    event.preventDefault();
    window.OperartisAuth.showLogin();
  });
  // The sign-in script tells the page first and updates its own state right after.
  for (const name of ['operartis:authenticated', 'operartis:unauthorized', 'operartis:logged-out']) window.addEventListener(name, () => setTimeout(show));
  onLanguage(show);
}

/** Over the dark opening of a page the top bar is graphite; from `next`, the section after it, it is white. */
export function startHeaderColour(next: HTMLElement) {
  const bar = byId('top');
  const update = () => {
    const past = next.getBoundingClientRect().top < 69;
    bar.classList.toggle('on', past);
    bar.classList.toggle('mid', !past && window.scrollY > 4);
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

/** The buttons for language and theme (partials/settings.html). */
export function startSettings() {
  startLanguageButtons();
  startThemeButton();
}

export function startHeader() {
  startMenu();
  startSettings();
  startAccountLink();
  byId('year').textContent = String(new Date().getFullYear());
}
