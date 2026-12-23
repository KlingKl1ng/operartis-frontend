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
    const built = /^(count\.\w+|time\.\w+|unit\.\w+|run\.(checking|submitting|queued|matrix|constructing|improving|packing|verifying|cancelling|working)|reason\.\w+|state\.(unserved|pending)|tables\.(customers|depots|vehicles|vehicleTypes)(_hint)?|tables\.add_\w+|export\.(xlsx|json|geojson)(_hint)?)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('figures are written as each language writes them', () => {
    expect(translator('en').money(3504739.44, 'VND')).toBe('₫3,504,739');
    expect(translator('en').money(140, 'EUR')).toBe('€140.00');
    expect(translator('de').km(165385)).toMatch(/^165\skm$/);
    expect(translator('de').km(67240)).toMatch(/^67,2\skm$/);
    expect(translator('en').duration(22620)).toBe('6 h 17 min');
    expect(translator('de').count('vehicle', 1)).toBe('1 Fahrzeug');
    expect(translator('vi').amount(14, 'cases')).not.toMatch(/cases/);
    expect(translator('en').amount(3, 'Sacks')).toBe('3 Sacks');
  });
});

describe('messages from the server', () => {
  // The backend is a repository of its own beside this one; without it there is nothing to compare.
  const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) { try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* try the next place */ } } return ''; };
  test('what the check of the data and of the plan can say is said in every language', () => {
    const texts = ['vrp/validation.py', 'vrp/verifier.py'].flatMap((file) => [...read(file).matchAll(/(?<!")f?"([A-Z][^"\n]{12,}\.)"(?!")/g)].map((match) => match[1].replace(/\{[^}]+\}/g, '9')));
    for (const text of new Set(texts)) for (const lang of ['vi', 'de'] as const) expect(messageIn(lang, text), text).not.toBe(text);
  });
  test('several findings behind one frame are each translated', () => {
    expect(messageIn('en', 'Scenario failed road-network validation: Customer C-9 has no compatible depot and enabled vehicle.')).toBe('Customer C-9 has no compatible depot and enabled vehicle.');
    expect(messageIn('de', 'Independent VRP verification failed: Trip T1 exceeds vehicle capacity.; Vehicle V1 appears more than once.')).toBe('Der Plan hat die Prüfung nicht bestanden: Fahrt T1 übersteigt die Kapazität des Fahrzeugs. Fahrzeug V1 kommt mehr als einmal vor.');
  });
  test('a report on the structure of a file is cut down to its fields', () => {
    const line = (field: string) => `${field}\n  Field required [type=missing, input_value={'a': 1}, input_type=dict]\n    For further information visit https://errors.pydantic.dev/2.10/v/missing`;
    const report = `The uploaded JSON scenario is invalid: 5 validation errors for Scenario\n${['name', 'planning_date', 'depots', 'customers.0.demand', 'vehicles'].map(line).join('\n')}`;
    expect(messageIn('en', report)).toBe('The uploaded JSON scenario is invalid: name: Field required; planning_date: Field required; depots: Field required; customers.0.demand: Field required; and 1 more.');
    expect(messageIn('de', report)).toMatch(/^Das JSON-Szenario ist ungültig: name: .*und 1 weitere\.$/);
  });
  test('trouble with the road service is said in plain words, in English too', () => {
    expect(messageIn('en', 'OSRM request failed: HTTP Error 400: Bad Request')).toMatch(/too many places/);
    expect(messageIn('en', 'matrix_provider_error: OSRM request failed: timed out')).toBe('The driving times could not be found. The road service did not answer properly. Try again in a few minutes.');
    expect(messageIn('en', 'Duplicate customer ID: C-1')).toBe('Duplicate customer ID: C-1');
  });
  test('an unknown message is shown as it came', () => { expect(messageIn('de', 'Something new.')).toBe('Something new.'); });
});
