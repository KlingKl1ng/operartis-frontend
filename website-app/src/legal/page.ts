// Runs a legal page: language, and on the privacy policy and the terms the questions and the list of sections.
import { byId, closest } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup, type Lang } from '../site/language';
import { siteMarkup } from '../site/text';
import type { LegalText, Question } from './document';
import { renderAnswer, renderDocument, renderQuestions } from './render';

export function startLegalPage(text: Record<Lang, LegalText>, render: (lang: Lang) => { top: string; text: string }, afterwards = () => {}) {
  const title = (lang: Lang) => `Operartis | ${text[lang].title}`;
  translateMarkup({ en: title('en'), vi: title('vi'), de: title('de') }, siteMarkup);
  startHeader();
  startHeaderColour(byId('text'));
  let written: Lang = 'en'; // by the build
  onLanguage(() => {
    if (written !== language()) {
      written = language();
      const html = render(written);
      byId('hero').innerHTML = html.top;
      byId('text').innerHTML = html.text;
    }
    afterwards();
  });
  revealPage();
  // Straight to the address's section: the browser would glide there, or miss it once another language is written.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}

export function startDocument(text: Record<Lang, LegalText>, questions: Record<Lang, Question[]>, options?: { policyLink: boolean }) {
  let chosen = 0;

  /** Moves the small print so that the sentence found stands in the middle of its window. */
  const bringIntoWindow = () => {
    const window = byId('print');
    const sheet = window.firstElementChild as HTMLElement;
    const lines = [...sheet.querySelectorAll('.found')].map((piece) => piece.getBoundingClientRect());
    if (!lines.length) return;
    const middle = (Math.min(...lines.map(({ top }) => top)) + Math.max(...lines.map(({ bottom }) => bottom))) / 2 - sheet.getBoundingClientRect().top;
    const spare = Math.max(0, sheet.offsetHeight - window.clientHeight);
    sheet.style.translate = `0 ${-Math.min(spare, Math.max(0, middle - window.clientHeight / 2))}px`;
  };
  const show = () => {
    byId('hero').querySelectorAll<HTMLElement>('[data-ask]').forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.ask) === chosen)));
    document.querySelectorAll<HTMLElement>('[data-q]').forEach((piece) => piece.classList.toggle('found', Number(piece.dataset.q) === chosen));
    byId('answer').innerHTML = renderAnswer(text[language()], questions[language()], chosen, language());
    bringIntoWindow();
  };

  /** Marks the section being read in the list of sections. */
  const markSection = () => {
    const sections = [...byId('text').querySelectorAll<HTMLElement>('section')];
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    const passed = sections.filter((section) => section.getBoundingClientRect().top < window.innerHeight * 0.3).length;
    const now = atEnd ? sections.length - 1 : Math.max(0, passed - 1);
    byId('contents').querySelectorAll('a').forEach((link, index) => (index === now ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current')));
  };

  startLegalPage(text, (lang) => ({ top: renderQuestions(text[lang], questions[lang], chosen, lang), text: renderDocument(text[lang], questions[lang], options) }), () => { show(); markSection(); });
  byId('hero').addEventListener('click', (event) => {
    const ask = closest(event, '[data-ask]')?.dataset.ask;
    if (!ask) return;
    chosen = Number(ask);
    show();
    byId('answer').scrollIntoView({ block: 'nearest' }); // on a phone it may stand below the screen
  });
  window.addEventListener('scroll', markSection, { passive: true });
  window.addEventListener('resize', () => { bringIntoWindow(); markSection(); });
  document.fonts.ready.then(bringIntoWindow);
}
