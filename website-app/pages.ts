// Turns a page's source into finished HTML: fills in the shared parts and makes sure every text is translated.
import { readFileSync } from 'node:fs';
import { aboutMarkup } from './src/about/text';
import { inviteMarkup, resetMarkup } from './src/account/text';
import { renderApis, renderChart, renderItems, renderOutcome, renderRequest, renderStages } from './src/api/render';
import { apiMarkup } from './src/api/text';
import { renderBody, renderEnd, renderOpening } from './src/blog/article';
import { ARTICLES, pageOf } from './src/blog/articles';
import { NEWEST, renderList, renderNewest } from './src/blog/list';
import { PUZZLES } from './src/blog/puzzles/all';
import { renderPuzzle } from './src/blog/puzzles/puzzle';
import { blogMarkup } from './src/blog/text';
import { TEXTS } from './src/blog/texts/all';
import { renderBoard, renderReleases, renderResult } from './src/changelog/render';
import { changelogMarkup } from './src/changelog/text';
import { contactMarkup } from './src/contact/text';
import { renderCapabilities } from './src/home/capability-list';
import { homeMarkup } from './src/home/text';
import { LEGAL } from './src/legal/all';
import { lostMarkup } from './src/lost/text';
import { platformMarkup } from './src/platform/text';
import { renderTools } from './src/platform/tool-list';
import type { MarkupText } from './src/site/language';
import { siteMarkup } from './src/site/text';
import { whyMarkup } from './src/why/text';
import { sharedData, withVersions } from './shared-data';

const here = new URL('./', import.meta.url);

/** The pages of the website, each with the translations of its own markup. */
export const PAGES: Record<string, MarkupText> = {
  'index.html': homeMarkup,
  'platform.html': platformMarkup,
  'why-aps.html': whyMarkup,
  'about.html': aboutMarkup,
  'contact.html': contactMarkup,
  'blog.html': blogMarkup,
  'changelog.html': changelogMarkup,
  'api-docs.html': apiMarkup,
  'accept-invite.html': inviteMarkup,
  'reset-password.html': resetMarkup,
  '404.html': lostMarkup,
  ...Object.fromEntries(Object.keys(LEGAL).map((page) => [page, { vi: {}, de: {} }])), // their texts are not in the markup
  ...Object.fromEntries(ARTICLES.map((article) => [pageOf(article), { vi: {}, de: {} }])), // nor are these
};

const articleOn = (page: string) => ARTICLES.find((article) => pageOf(article) === page) ?? NEWEST;

const { OPERARTIS_CHANGELOG: log, OPERARTIS_API_CATALOG: catalog } = sharedData();

/** Parts that come from the text files. The build writes them in English, the page itself in the other languages. */
const PARTS: Record<string, (page: string) => string> = {
  capabilities: () => renderCapabilities('en'),
  tools: () => renderTools('en'),
  newest: () => renderNewest('en'),
  articles: () => renderList('en'),
  puzzle: (page) => renderPuzzle(PUZZLES[articleOn(page).module](), 'en'),
  opening: (page) => renderOpening(articleOn(page), 'en'),
  body: (page) => renderBody(articleOn(page), TEXTS[articleOn(page).module].en, 'en'),
  board: () => renderBoard(log, 'en'),
  result: () => renderResult(log, {}, 'en'),
  releases: () => renderReleases(log, 'en'),
  items: () => renderItems('en', 'jackets'),
  chart: () => renderChart('jackets', 'en'),
  stages: () => renderStages('en', 'read'),
  outcome: () => renderOutcome('jackets', 'read', 'en'),
  request: () => renderRequest(catalog),
  apis: () => renderApis(catalog, log, 'en'),
  legaltop: (page) => LEGAL[page].top(),
  legaltext: (page) => LEGAL[page].text(),
  end: (page) => renderEnd(articleOn(page), TEXTS[articleOn(page).module].en, 'en'),
};

/** The data-t and data-l keys used in a piece of markup. */
export const keysIn = (html: string) => [...new Set([...html.matchAll(/ data-[tl]="([^"]+)"/g)].map((match) => match[1]))];

/** Puts in the shared parts, which can include others. */
const withPartials = (html: string): string => html.replace(/<!-- include ([\w-]+\.html) -->\n?/g, (_line, partial: string) => withPartials(readFileSync(new URL(`partials/${partial}`, here), 'utf8')));

export function finishPage(name: string, source: string): string {
  let html = withPartials(source.replace(/^(<!DOCTYPE html>)\s*<!--[\s\S]*?-->/i, '$1')) // without the note for authors
    .replace(/<!-- render (\w+) -->/g, (_mark, part: string) => PARTS[part](name));
  html = withVersions(html);
  // The shared menu points to sections of the home page; there, these are links within the page.
  if (name === 'index.html') html = html.replaceAll('href="./#', 'href="#');
  html = html.replace(`<a href="./${name.replace('.html', '')}" data-t="nav.`, (link) => link.replace(' data-t', ' aria-current="page" data-t'));
  if (name.startsWith('blog')) html = html.replace('<a href="./blog">', `<a href="./blog" aria-current="${name === 'blog.html' ? 'page' : 'true'}">`);
  for (const lang of ['vi', 'de'] as const) {
    const texts = { ...siteMarkup[lang], ...PAGES[name][lang] };
    const missing = keysIn(html).filter((key) => !texts[key as keyof typeof texts]);
    if (missing.length) throw new Error(`${name}: no "${lang}" translation for ${missing.join(', ')}`);
  }
  return html;
}
