import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGES, finishPage, keysIn } from '../pages';
import { siteMarkup } from './site/text';

const sourceOf = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

describe.each(Object.keys(PAGES))('%s', (name) => {
  const html = finishPage(name, sourceOf(name));

  const account = sourceOf(name).includes('include base.html'); // the pages behind the links in our emails: no menu, no footer

  it('has the shared head, menu and footer', () => {
    expect(html).not.toContain('<!-- include');
    if (account) return expect(html).not.toMatch(/id="nav"|<footer|operartis-auth-ui/);
    for (const part of ['operartis-lang.js', 'id="nav"', 'id="langs"', 'id="account"', '<footer']) expect(html.split(part)).toHaveLength(2);
  });

  it('uses every translation it has', () => {
    const used = keysIn(html);
    // The Contact page and the articles do without the shared closing section.
    const closing = sourceOf(name).includes('include closing.html');
    const texts = Object.keys({ ...(account ? {} : siteMarkup.vi), ...PAGES[name].vi }).filter((key) => closing || key !== 'end.h');
    expect(texts.filter((key) => !used.includes(key))).toEqual([]);
  });

  it('is not built when a translation is missing', () => {
    expect(() => finishPage(name, sourceOf(name).replace('</head>', '</head><p data-t="not.there">New</p>'))).toThrow(/no "vi" translation for not\.there/);
  });
});
