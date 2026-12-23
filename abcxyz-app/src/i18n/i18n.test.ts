import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { de } from './de';
import { en } from './en';
import { translator } from './index';
import { messageIn } from './messages';
import { vi } from './vi';

const flat = (texts: object) => Object.entries(texts).flatMap(([group, names]) => Object.entries(names as Record<string, string>).map(([name, text]) => [`${group}.${name}`, text] as const));
const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('the texts', () => {
  const english = new Map(flat(en));
  test.each([['vi', vi], ['de', de]] as const)('%s has every text, with the same names to fill in', (_, texts) => {
    const own = flat(texts);
    expect(own.map(([key]) => key).sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of own) { expect(text.trim(), key).not.toBe(''); expect(names(text), key).toEqual(names(english.get(key)!)); }
  });
  test('every text is used somewhere', () => {
    const source = ['App.tsx', 'views/Start.tsx', 'views/Setup.tsx', 'views/Field.tsx', 'views/Curve.tsx', 'views/List.tsx', 'views/Meaning.tsx', 'views/Results.tsx', 'views/data/DataWindow.tsx', 'views/data/Library.tsx', 'views/data/Preview.tsx', 'data/useSources.ts', 'data/useAnalysis.ts', 'i18n/index.ts'].map((file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).join('\n');
    const built = /^(field\.[abcxyz]|meaning\.[ABC][XYZ](_text)?|meaning\.[abcxyz](_text)?|list\.(class|sku|pattern|totalValue|cumPct|cv|avgDemand)|setup\.limit_[abxy]|data\.role_\w+)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('numbers and shares are written as each language writes them', () => {
    expect(translator('en').percent(79.94, 1, 1)).toBe('79.9%');
    expect(translator('de').percent(79.94, 1, 1)).toBe('79,9\u00a0%');
    expect(translator('vi').number(16277761.66)).toBe('16.277.762');
    expect(translator('de').items(1)).toBe('1 Artikel');
  });
});

describe('messages from the server', () => {
  test('every message of the backend has its translation', () => {
    // The backend is a repository of its own beside this one; without it there is nothing to compare.
    const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) { try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* try the next place */ } } return ''; };
    const library = [...read('abcxyz_library.py').matchAll(/(?:HTTPException\(\d+, |ValueError\()(f?)"([^"]+)"\)/g)].map((match) => (match[1] ? match[2].replace(/\{\w+\}/g, '9') : match[2]));
    const analysis = [...read('abcxyz.py').matchAll(/ValueError\((f?)"([^"]+)"\)/g)].map((match) => match[2].replace(/\{.*\}/g, 'P1'));
    for (const message of [...library, ...analysis]) for (const lang of ['vi', 'de'] as const) expect(messageIn(lang, message), message).not.toBe(message);
  });
  test('an unknown message is shown as it came', () => { expect(messageIn('de', 'Something new.')).toBe('Something new.'); });
});
