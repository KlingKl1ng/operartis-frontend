// English is in the markup, so a page is complete before any script runs. Vietnamese and German replace it here.
// The chosen language itself is kept by operartis-lang.js, which the module pages use too.

export type Lang = 'en' | 'vi' | 'de';
/** Translations of the markup, by data-t key (the text of an element) or data-l key (its label). */
export type MarkupText<Key extends string = string> = Record<Exclude<Lang, 'en'>, Record<Key, string>>;

const root = document.documentElement;
const tasks: (() => void)[] = [];

export const language = (): Lang => (root.lang === 'vi' || root.lang === 'de' ? root.lang : 'en');

/** Runs `task` now and again after every change of language. */
export function onLanguage(task: () => void) {
  tasks.push(task);
  task();
}
window.addEventListener('operartis:lang-change', () => tasks.forEach((task) => task()));

/** Puts the page's title and every text of its markup into the chosen language. */
export function translateMarkup(titles: Record<Lang, string>, ...texts: MarkupText[]) {
  const written = [...document.querySelectorAll<HTMLElement>('[data-t]')];
  const labelled = [...document.querySelectorAll<HTMLElement>('[data-l]')];
  const english: Record<string, string> = {};
  for (const element of written) english[element.dataset.t!] = element.textContent ?? '';
  for (const element of labelled) english[element.dataset.l!] = element.getAttribute('aria-label') ?? '';

  onLanguage(() => {
    const lang = language();
    const translated: Record<string, string> = lang === 'en' ? english : Object.assign({}, english, ...texts.map((text) => text[lang]));
    document.title = titles[lang];
    for (const element of written) element.textContent = translated[element.dataset.t!];
    for (const element of labelled) element.setAttribute('aria-label', translated[element.dataset.l!]);
  });
}

/** The page stays hidden (partials/head.html) until its first translation is done. */
export const revealPage = () => root.classList.remove('wait');
