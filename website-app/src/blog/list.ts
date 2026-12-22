// The blog page's list of articles. The build writes it in English, the page itself in the other languages.
import type { Lang } from '../site/language';
import { ARTICLES, addressOf, renderDate } from './articles';
import { PUZZLES } from './puzzles/all';
import { renderField } from './puzzles/puzzle';

/** The newest article opens the page with its problem; the others are in the list. */
export const [NEWEST, ...OTHERS] = ARTICLES;

export const renderNewest = (lang: Lang) => `<a class="btn solid" href="${addressOf(NEWEST)}">${NEWEST.words[lang].title}</a><p class="when">${renderDate(NEWEST, lang)}</p>`;

export const renderList = (lang: Lang) => OTHERS.map((article) => {
  const { title, lead } = article.words[lang];
  return `<li><a href="${addressOf(article)}"><div class="thumb">${renderField(PUZZLES[article.module](), lang, true)}</div><div><h3 class="big">${title}</h3><p>${lead}</p><p class="when">${renderDate(article, lang)}</p></div></a></li>`;
}).join('\n');
