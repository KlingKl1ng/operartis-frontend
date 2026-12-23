import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { GOALS, PRESET_IDS } from '../domain/goals';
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
    const built = /^(count\.\w+|page\.(goal|export)_\w+|page\.say_(room|surgeon)s?|goal\.\w+|desk\.section_\w+|(reason|short|breach|finding|issue|cost)\.\w+|changes\.kind_\w+|beds\.(over|icu_full|above)|data\.note_\w+)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('every text a key is built for is there', () => {
    for (const [key] of GOALS) expect(en.goal).toHaveProperty(key);
    for (const id of [...PRESET_IDS, 'custom']) { expect(en.goal).toHaveProperty(id); expect(en.page).toHaveProperty(`goal_${id}`); }
    for (const kind of ['dropped', 'day', 'room', 'session', 'new']) expect(en.changes).toHaveProperty(`kind_${kind}`);
    for (const part of ['waiting', 'late', 'unscheduled', 'overtime', 'ward_over_target', 'moved']) expect(en.cost).toHaveProperty(part);
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('figures and days are written as each language writes them', () => {
    expect(translator('en').percent(67.1, 1)).toBe('67.1%');
    expect(translator('de').percent(67.1, 1)).toMatch(/^67,1\s%$/);
    expect(translator('en').hours(450)).toBe('7.5 h');
    expect(translator('de').hours(450)).toBe('7,5 Std.');
    expect(translator('en').count('case', 1)).toBe('1 case');
    expect(translator('de').count('case', 1200)).toBe('1.200 Fälle');
    expect(translator('en').day('2027-03-01', 'long')).toBe('Monday 1 March');
    expect(translator('de').day('2027-03-01', 'full')).toBe('1. März 2027');
    expect(translator('en').number(-0.2)).not.toBe('0.2');
  });
});

describe('messages from the server', () => {
  // The backend is a repository of its own beside this one; without it there is nothing to compare.
  const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) { try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* try the next place */ } } return ''; };
  /** The texts in quotes, with a figure or a name where the server fills one in. Texts on several lines are put together. */
  const said = (source: string, start: RegExp) => [...source.matchAll(new RegExp(`${start.source}\\s*\\(?\\s*((?:f?"[^"\\n]*"\\s*)+)`, 'g'))]
    .map((match) => [...match[1].matchAll(/f?"([^"\n]*)"/g)].map((part) => part[1]).join('').replace(/\{name\}(?= bed)/, 'ICU').replace(/\{[^}]+\}/g, '9'));
  const german = (message: string) => messageIn('de', message);
  const vietnamese = (message: string) => messageIn('vi', message);
  const beside = read('surgery/router.py') !== '';
  /** The messages without a text of their own. `least`: how many have to be found, so that a changed spelling in the backend does not empty the test. */
  const untold = (texts: string[], least: number) => {
    const all = [...new Set(texts)];
    if (beside) expect(all.length, 'messages found in the backend').toBeGreaterThanOrEqual(least);
    return all.filter((text) => german(text) === text || vietnamese(text) === text);
  };
  const words = (text: string) => /[a-z] [a-z]/i.test(text);

  test('what the server can refuse is said in every language', () => {
    expect(untold([...said(read('surgery/router.py'), /"message":/), ...said(read('surgery/router.py'), /HTTPException\(status\.\w+,/), ...said(read('surgery/library.py'), /_error\([\w.]+, "\w+",/),
      ...said(read('surgery/jobs.py'), /(?:HTTPException\(429,|mark_failed\(job_id,)/), ...said(read('surgery/roster_link.py'), /RosterUnusable\("\w+",/)].filter(words), 17)).toEqual([]);
  });
  test('so is what can be wrong with a file or the data in it', () => {
    expect(untold(said(read('surgery/importer.py'), /ScenarioImportError\(/).filter((text) => !text.includes(': 9') || text.startsWith('The')).filter(words), 7)).toEqual([]);
    expect(untold(said(read('surgery/importer.py'), /\.fail\([^"\n]*(?:"[^"\n]*")?,/), 10)).toEqual([]);
    expect(untold(said(read('surgery/schemas.py'), /ValueError\(/), 6)).toEqual([]);
  });
  test('and what the checks of the input and of the plan find', () => {
    expect(untold(said(read('surgery/validation.py'), /report\.(?:error|warn)\("\w+",/).filter((text) => !text.startsWith('9 9')), 15)).toEqual([]);
    expect(untold(said(read('surgery/verifier.py'), /(?:message=|"\w+":)/).filter(words), 13)).toEqual([]);
    // The reasons put into the two messages about a case that fits nowhere or loses its date.
    expect(untold(said(read('surgery/validation.py').split('class ')[0], /"\w+":/), 14)).toEqual([]);
  });
  test('each kind of entry that names something unknown is told by its own name', () => {
    for (const entry of ['Room 9', 'Room calendar row 9/9 (row 9)', 'Closure 9', 'Surgeon day 9 2027-03-01', 'Case 9']) {
      for (const kind of ['specialty', 'room', 'surgeon', 'urgency']) {
        const message = `${entry} names the ${kind} 9, which is not in the input.`;
        for (const own of [german(message), vietnamese(message)]) { expect(own).not.toBe(message); expect(own).not.toMatch(/\b(Closure|Surgeon|Case|specialty|room|urgency|names)\b/); }
      }
    }
  });
  test('every code the server names has a text', () => {
    for (const [, code] of read('surgery/validation.py').matchAll(/report\.(?:error|warn)\("(\w+)"/g)) expect(en.issue, code).toHaveProperty(code);
    const verifier = read('surgery/verifier.py');
    const codes = [...verifier.matchAll(/code="(\w+)"/g), ...verifier.matchAll(/"(\w+)": f"/g), ...read('surgery/validation.py').split('class ')[0].matchAll(/^ {4}"(\w+)":/gm)].map((match) => match[1]);
    if (beside) expect(new Set(codes).size).toBeGreaterThanOrEqual(13);
    for (const code of codes) expect(en.breach, code).toHaveProperty(code);
    for (const code of [...Object.keys(en.reason), ...Object.keys(en.short)]) if (code !== 'session_not_usable') expect(en.breach, code).toHaveProperty(code);
    for (const code of Object.keys(en.finding)) expect(en.breach, code).toHaveProperty(code);
  });
  test('a message inside another one is translated too', () => {
    expect(german('Sheet Cases, row 4, Minutes: x is not a number')).toBe('Blatt Cases, Zeile 4, Minutes: x ist keine Zahl');
    expect(german('Case C1 cannot keep its planned date: the surgeon does not operate on that day. It is planned like any other case.')).toMatch(/Fall C1 .*: der Operateur operiert an diesem Tag nicht\./);
    expect(german('The independent check refused the plan: Case C1 is planned more than once.')).toBe('Die getrennte Prüfung hat den Plan abgelehnt: Fall C1 ist mehrfach geplant.');
    expect(german('The data does not fit the input format: sessions.0: Value error, a session must end after it starts; days: Input should be a valid integer, unable to parse string as an integer'))
      .toBe('Die Daten passen nicht zum Eingabeformat: sessions.0: eine Sitzung muss nach ihrem Beginn enden; days: muss eine ganze Zahl sein');
    expect(messageIn('en', 'body: Value error, a locked case needs its planned date and room')).toBe('a locked case needs its planned date and room');
    expect(german('The file is not valid JSON: Expecting value: line 3 column 7 (char 40)')).toMatch(/Zeile 3 an Stelle 7/);
    expect(german('Something new.')).toBe('Something new.');
  });
  test('a day in a finding is written as on the rest of the page', () => {
    const issue = { severity: 'warning', code: 'already_late', message: 'Case C1 was due on 2027-02-20, before the plan starts.', entity_type: null, entity_id: null, field: null, details: null } as const;
    expect(translator('en').issue(issue)).toBe('Case C1 was due on 20 February 2027, before the plan starts.');
    expect(translator('de').issue(issue)).toMatch(/20\. Februar 2027/);
    expect(translator('en').issue({ ...issue, message: 'No such day: 2027-13-45.' })).toBe('No such day: 2027-13-45.');
    expect(translator('en').issue({ ...issue, message: 'Failed to fetch' })).toBe(en.notice.connection);
  });
});
