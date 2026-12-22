import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Lang } from '../site/language';
import { linesOf, sectionWith, type LegalText, type Question } from './document';
import { privacyQuestions, termsQuestions } from './questions';
import { renderCompany, renderDocument, renderQuestions, renderRemaining } from './render';
import { imprint } from './texts/imprint';
import { privacy } from './texts/privacy';
import { terms } from './texts/terms';

const LANGS: Lang[] = ['en', 'vi', 'de'];
const TEXTS = { privacy, terms, imprint };
const none: Record<Lang, Question[]> = { en: [], vi: [], de: [] };
const QUESTIONS = { privacy: privacyQuestions, terms: termsQuestions, imprint: none };
const plain = (html: string) => html.replace(/<[^>]+>/g, '').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&');
const wordsOf = (text: LegalText) => [text.title, text.updated, text.lead, ...text.sections.flatMap(({ title, blocks }) => [title, ...linesOf(blocks)])];

describe('legal texts', () => {
  // If one of these fails, a legal text has changed. If that was intended, give it a new date in all three languages
  // and put the new fingerprint here.
  it.each([
    ['privacy', '6a017a9fde878c70'],
    ['terms', 'bf9887eda1be8eee'],
    ['imprint', '6326949f98180b41'],
  ] as const)('the words of %s are the approved ones', (name, fingerprint) => {
    const words = LANGS.map((lang) => wordsOf(TEXTS[name][lang]).join('\n')).join('\n\n');
    expect(createHash('sha256').update(words).digest('hex').slice(0, 16)).toBe(fingerprint);
  });

  it.each(Object.entries(TEXTS))('%s has the same sections, paragraphs and points in every language', (_, text) => {
    const shape = (lang: Lang) => text[lang].sections.map(({ id, blocks }) => [id, blocks.map((block) => (typeof block === 'string' ? 1 : [block.length]))]);
    for (const lang of LANGS) expect(shape(lang)).toEqual(shape('en'));
  });

  it.each((['privacy', 'terms', 'imprint'] as const).flatMap((name) => LANGS.map((lang) => [name, lang] as const)))('the page of %s in %s says every word once, in order', (name, lang) => {
    const text = TEXTS[name][lang];
    const html = name === 'imprint' ? renderCompany(text) + renderRemaining(text)
      : renderQuestions(text, QUESTIONS[name][lang], 0, lang) + renderDocument(text, QUESTIONS[name][lang], { policyLink: name === 'terms' });
    expect(html).not.toMatch(/undefined|\[\[/);
    const document = plain(name === 'imprint' ? html : html.slice(html.indexOf('<div class="text">')));
    let from = 0;
    for (const words of text.sections.flatMap(({ title, blocks }) => [title, ...linesOf(blocks)])) {
      const at = document.indexOf(words, from);
      expect(at, words).toBeGreaterThanOrEqual(from);
      from = at + words.length;
    }
    for (const words of [text.title, text.updated, text.lead]) expect(plain(html)).toContain(words);
    for (const { id } of text.sections) expect(html.split(`id="policy-${id}"`)).toHaveLength(2);
    expect(html).toContain('<a href="mailto:info@operartis.io">info@operartis.io</a>');
    expect(html.includes('<a href="./privacy">')).toBe(name === 'terms');
  });
});

describe('questions', () => {
  it.each((['privacy', 'terms'] as const).flatMap((name) => LANGS.map((lang) => [name, lang] as const)))('%s in %s: every answer is one whole sentence or more from the text, in the same section as in English', (name, lang) => {
    const text = TEXTS[name][lang];
    QUESTIONS[name][lang].forEach(({ ask, answer }, index) => {
      expect(ask).toMatch(/\?$/);
      const section = sectionWith(text, answer);
      expect(section, ask).toBe(sectionWith(TEXTS[name].en, QUESTIONS[name].en[index].answer));
      const line = linesOf(text.sections[section].blocks).find((each) => each.includes(answer))!;
      const at = line.indexOf(answer);
      expect(at === 0 || /[.!?] $/.test(line.slice(0, at)), answer).toBe(true);
      expect(answer).toMatch(/\.$/);
    });
    expect(QUESTIONS[name][lang]).toHaveLength(QUESTIONS[name].en.length);
  });

  it('an answer that is not in the text stops the build', () => {
    expect(() => sectionWith(privacy.en, 'We sell everything.')).toThrow('0 times');
  });
});
