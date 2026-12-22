import { describe, expect, it } from 'vitest';
import type { Lang } from '../site/language';
import { MODULES, type Module } from '../site/modules';
import { othersThan, renderBody, splitPoint } from './article';
import { ARTICLES, renderDate } from './articles';
import { PUZZLES } from './puzzles/all';
import { TEXTS } from './texts/all';

const LANGS: Lang[] = ['en', 'vi', 'de'];

describe('articles', () => {
  it('there is one for every module, newest first, each with its text and its problem', () => {
    const modules = Object.keys(MODULES).sort();
    expect(ARTICLES.map(({ module }) => module).sort()).toEqual(modules);
    expect(Object.keys(TEXTS).sort()).toEqual(modules);
    expect(Object.keys(PUZZLES).sort()).toEqual(modules);
    const dates = ARTICLES.map(({ date }) => date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it.each(ARTICLES.flatMap((article) => LANGS.map((lang) => [article.module, lang] as [Module, Lang])))('%s in %s has every part of the layout', (module, lang) => {
    const article = ARTICLES.find((each) => each.module === module)!;
    const text = TEXTS[module][lang];
    const html = renderBody(article, text, lang);
    expect(html).not.toMatch(/undefined|<p><\/p>|<h3><\/h3>/);
    for (const paragraph of [...text.why.before, ...text.where.before, ...text.who.before, ...text.tool.before, ...text.who.list!, ...text.tool.after!]) expect(html).toContain(paragraph);
    for (const point of text.tool.list!) {
      const [heading, rest] = splitPoint(point);
      expect(heading.length, point).toBeLessThan(75);
      expect(rest.length, point).toBeGreaterThan(20);
    }
    for (const { src } of text.tool.pictures!) expect(html).toContain(src);
    expect(othersThan(article)).not.toContain(article);
    expect(othersThan(article)).toHaveLength(2);
  });

  it('writes dates in the language of the page', () => {
    expect(LANGS.map((lang) => renderDate(ARTICLES[0], lang).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())).toEqual([
      '22 December 2026 3 min read', '22 tháng 12, 2026 3 phút đọc', '22. Dezember 2026 3 Min. Lesezeit',
    ]);
  });
});
