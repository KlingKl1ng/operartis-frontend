import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { de } from './de';
import { en } from './en';
import { translator } from './index';
import { messageIn } from './messages';
import { vi } from './vi';

const flat = (texts: object) => Object.entries(texts).flatMap(([group, names]) => Object.entries(names as Record<string, string>).map(([name, text]) => [`${group}.${name}`, text] as const));
const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
const sources = (folder: string): string => readdirSync(new URL(folder, import.meta.url), { withFileTypes: true }).map((entry) => (
  entry.isDirectory() ? (entry.name === 'i18n' ? '' : sources(`${folder}${entry.name}/`)) : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? readFileSync(new URL(`${folder}${entry.name}`, import.meta.url), 'utf8') : ''
)).join('\n');

describe('the texts', () => {
  const english = new Map(flat(en));
  test.each([['vi', vi], ['de', de]] as const)('%s has every text, with the same names to fill in', (_, texts) => {
    const own = flat(texts);
    expect(own.map(([key]) => key).sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of own) { expect(text.trim(), key).not.toBe(''); expect(names(text), key).toEqual(names(english.get(key)!)); }
  });
  test('every text is used somewhere', () => {
    const source = sources('../') + readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    const built = /^(count\.\w+|page\.goal_\w+|left\.(too_large|too_heavy|no_room|needs_reefer|left_out)|weight\.(within|near|over|axle_\w+)|table\.(rotation|temp)_\w+|rule\.\w+|file\.\w+)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('figures are written as each language writes them', () => {
    expect(translator('en').percent(67.58, 1)).toBe('67.6%');
    expect(translator('de').percent(67.58, 1)).toMatch(/^67,6\s%$/);
    expect(translator('en').metres(11950)).toBe('11.95');
    expect(translator('vi').metres(11950)).toBe('11,95');
    expect(translator('en').sides({ length_cm: 120, width_cm: 80.5, height_cm: 100 })).toBe('120 × 80.5 × 100');
    expect(translator('de').count('unit', 1)).toBe('1 Packstück');
    expect(translator('en').boxes({ kind: 'trailer' }, 2)).toBe('2 vehicles');
    expect(translator('en').box({ kind: 'container' }, 2)).toBe('Container 2');
  });
  test('a standard vehicle has its name in the language of the page, a renamed one keeps its own', () => {
    expect(translator('de').vehicle({ id: 'trailer136', name: 'Semi-trailer 13.6 m' })).not.toBe('Semi-trailer 13.6 m');
    expect(translator('de').vehicle({ id: 'trailer136', name: 'My trailer' })).toBe('My trailer');
    expect(translator('vi').vehicle({ id: '40hc', name: '40 ft High Cube' })).toBe('40 ft High Cube');
  });
});

describe('messages from the server', () => {
  // The backend is a repository of its own beside this one; without it there is nothing to compare.
  const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) { try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* try the next place */ } } return ''; };
  test('what the server can say is said in every language', () => {
    const texts = ['container/router.py', 'container/library.py', 'container/schemas.py'].flatMap((file) => [...read(file).matchAll(/(?:HTTPException\([^"\n]*|ValueError\()f?"([A-Z][^"\n]{6,})"/g)].map((match) => match[1].replace(/\{[^}]+\}/g, '9')));
    for (const text of new Set(texts)) for (const lang of ['vi', 'de'] as const) expect(messageIn(lang, text), text).not.toBe(text);
  });
  test('the reasons and the rules the server names have a text', () => {
    const engine = read('container/engine.py') + read('container/verifier.py');
    for (const [, code] of engine.matchAll(/"reason": "(\w+)"/g)) expect(en.left, code).toHaveProperty(code);
  });
  test('a message loses the words of the check around it', () => {
    expect(messageIn('en', 'body: Value error, Every goods line needs its own id.')).toBe('Every goods line needs its own id.');
    expect(messageIn('de', 'The plan has 3400 units; at most 3000 can be planned at once.')).toMatch(/3400.*3000/);
    expect(messageIn('de', 'Something new.')).toBe('Something new.');
  });
});
