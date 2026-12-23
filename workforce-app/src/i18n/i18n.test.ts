import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { GOALS } from '../domain/goals';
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
    const built = /^(count\.\w+|unit\.\w+|page\.(goal|rules|export)_\w+|goal\.\w+|wish\.(want|avoid)(_shift)?|reason\.\w+|desk\.section_\w+|rules\.set_\w+|(rule|basis|breach|issue|sample)\.\w+|data\.note_\w+)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('every text a key is built for is there', () => {
    for (const [key] of GOALS) { expect(en.goal).toHaveProperty(key); expect(en.page).toHaveProperty(`goal_${key}`); }
    for (const id of ['DE', 'VN', 'NEUTRAL']) { expect(en.rules).toHaveProperty(`set_${id}`); expect(en.page).toHaveProperty(`rules_${id}`); }
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('figures and days are written as each language writes them', () => {
    expect(translator('en').percent(99.9, 1)).toBe('99.9%');
    expect(translator('de').percent(99.9, 1)).toMatch(/^99,9\s%$/);
    expect(translator('en').hours(495)).toBe('8.3 h');
    expect(translator('de').hours(495)).toBe('8,3 Std.');
    expect(translator('vi').count('person', 1)).toBe('1 nhân sự');
    expect(translator('de').count('shift', 2)).toBe('2 Schichten');
    expect(translator('en').day('2027-03-01', 'long')).toBe('Monday 1 March');
    expect(translator('de').day('2027-03-01', 'full')).toBe('1. März 2027');
  });
});

describe('messages from the server', () => {
  // The backend is a repository of its own beside this one; without it there is nothing to compare.
  const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) { try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* try the next place */ } } return ''; };
  /** The texts in quotes, with a figure or a name where the server fills one in. Texts on several lines are put together. */
  const said = (source: string, start: RegExp) => [...source.matchAll(new RegExp(`${start.source}\\s*((?:f?"[^"\\n]*"\\s*)+)`, 'g'))].map((match) => [...match[1].matchAll(/f?"([^"\n]*)"/g)].map((part) => part[1]).join('').replace(/\{[^}]+\}/g, '9'));
  const german = (message: string) => messageIn('de', message, (code) => `breach ${code}`);
  const vietnamese = (message: string) => messageIn('vi', message, (code) => `breach ${code}`);
  const beside = read('workforce/router.py') !== '';
  const untold = (texts: string[]) => {
    if (beside) expect(texts.length, 'messages found in the backend').toBeGreaterThan(8);
    return [...new Set(texts)].filter((text) => text.length > 6 && (german(text) === text || vietnamese(text) === text));
  };

  test('what the server can refuse is said in every language', () => {
    expect(untold(['router', 'library', 'jobs', 'repair', 'editing'].flatMap((file) => said(read(`workforce/${file}.py`), /(?:HTTPException\([^"\n]*|_error\([^\n]*?"\w+",|ValueError\(|RuntimeError\()/)).filter((text) => /[a-z] /.test(text)))).toEqual([]);
  });
  test('so is what can be wrong with a file or the data in it', () => {
    expect(untold(said(read('workforce/importer.py'), /ScenarioImportError\(/).filter((text) => !text.startsWith('9')))).toEqual([]);
    expect(untold(said(read('workforce/importer.py'), /\.fail\([^"\n]*,/))).toEqual([]);
    expect(untold(said(read('workforce/schemas.py'), /ValueError\(/))).toEqual([]);
  });
  test('and what the checks of the input and of the roster find', () => {
    expect(untold(said(read('workforce/validation.py'), /report\.(?:error|warn)\("\w+",/).filter((text) => !/^9(: 9)?$/.test(text)))).toEqual([]);
    expect(untold(said(read('workforce/verifier.py'), /self\.(?:breach|open|add|report)\("\w+",/))).toEqual([]);
  });
  test('every code the server names has a text', () => {
    for (const [, code] of read('workforce/validation.py').matchAll(/report\.(?:error|warn)\("(\w+)"/g)) expect(en.issue, code).toHaveProperty(code);
    for (const text of Object.keys(en.breach)) expect(text).toMatch(/^[a-z_]+$/);
  });
  test('so has every rule, and every reason for it', () => {
    const model = read('workforce/rules/model.py').split('class RuleValues')[1]?.split(/\nclass /)[0] ?? '';
    const rules = [...model.matchAll(/^ {4}(\w+): /gm)].map((match) => match[1]);
    if (model) { expect(rules.length).toBeGreaterThan(30); expect(Object.keys(en.rule).sort()).toEqual(rules.sort()); }
    for (const [, basis] of read('workforce/rules/sets.py').matchAll(/basis="(\w+)"/g)) expect(en.basis).toHaveProperty(basis);
  });
  test('a message inside another one is translated too', () => {
    expect(german('Sheet Staff, row 4, Hours per week: x is not a number')).toBe('Blatt Staff, Zeile 4, Hours per week: x ist keine Zahl');
    expect(german('Locked days or earlier work already break a rule. P1: Too much overtime.; Roster: The same shift is assigned twice.')).toBe('Fixierte Tage oder frühere Arbeit verletzen bereits eine Regel. P1: breach monthly_overtime.; Dienstplan: breach duplicate_assignment.');
    expect(messageIn('en', 'body: Value error, a rotation starts on a Monday', String)).toBe('a rotation starts on a Monday');
    expect(german('Something new.')).toBe('Something new.');
    expect(german('The data does not fit the input format: shifts.0: Value error, a shift must end after it starts; add 1440 minutes for the next day; goals.wishes: Input should be a valid integer, unable to parse string as an integer'))
      .toBe('Die Daten passen nicht zum Eingabeformat: shifts.0: eine Schicht muss nach ihrem Beginn enden; für den Folgetag 1440 Minuten addieren; goals.wishes: muss eine ganze Zahl sein');
    expect(messageIn('en', 'The data does not fit the input format: name: Value error, is empty', String)).toBe('The data does not fit the input format: name: is empty');
    expect(german('The file is not valid JSON: Expecting value: line 3 column 7 (char 40)')).toMatch(/Zeile 3 an Stelle 7/);
  });
  test('a day in a finding is written as on the rest of the page', () => {
    const issue = { severity: 'warning', code: 'clock_change', message: 'The clock changes on 2027-03-28.', entity_type: null, entity_id: null, field: null, details: null } as const;
    expect(translator('en').issue(issue)).toBe('The clock changes on 28 March 2027.');
    expect(translator('en').issue({ ...issue, message: 'No such day: 2027-13-45.' })).toBe('No such day: 2027-13-45.');
  });
});
