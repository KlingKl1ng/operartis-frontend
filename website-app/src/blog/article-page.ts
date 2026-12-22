import { drawClosingPlan } from '../site/closing';
import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup } from '../site/language';
import type { Lang } from '../site/language';
import type { Module } from '../site/modules';
import { siteMarkup } from '../site/text';
import { renderBody, renderEnd, renderOpening, type ArticleText } from './article';
import { articleAbout } from './articles';
import { startPuzzle } from './puzzles/play';
import type { Puzzle } from './puzzles/puzzle';

/** Starts the page of one article. Every article has its own small file in pages/, so it loads only its own text. */
export function startArticle(module: Module, text: Record<Lang, ArticleText>, puzzle: Puzzle) {
  const article = articleAbout(module);
  const title = (lang: Lang) => `Operartis | ${article.words[lang].title}`;
  translateMarkup({ en: title('en'), vi: title('vi'), de: title('de') }, siteMarkup);
  startHeader();
  startHeaderColour(byId('body'));
  startPuzzle(byId('puzzle'), puzzle);
  let written: Lang = 'en'; // by the build
  onLanguage(() => {
    const lang = language();
    if (written === lang) return;
    written = lang;
    byId('say').innerHTML = renderOpening(article, lang);
    byId('body').innerHTML = renderBody(article, text[lang], lang);
    byId('ask').innerHTML = renderEnd(article, text[lang], lang);
  });
  drawClosingPlan();
  revealPage();
}
