import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { de } from './de';
import { en } from './en';
import { HELP, HELP_TOPICS } from './help';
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
    const built = /^(status\.\w+|policy\.(rsS|rsq)(_hint)?|measure\.(cycle|period|fill)(_hint)?|total\.(cycle|period|fill)|page\.(review_\d+|policy_rs\w|service_(cycle|period|fill))|setup\.every_\d+|board\.(sku|orderToday|service|target|policy|status|basis_\w+)|item\.class_\w+|item\.demand_(paths|ratios)(_hint)?|data\.(role|kind)_\w+|map\.(operartis_residual|forecaster_prefixed|horizontal|forecaster|vertical|initial_stock|lead_time_\w+|review_period|min_order_qty|target_service_level)|runs\.\w+_forecaster)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('no text sends the user to a sidebar that is no longer there', () => {
    const helpTexts = (['en', 'vi', 'de'] as const).flatMap((lang) => HELP_TOPICS.map((topic) => JSON.stringify(HELP[lang].entries[topic])));
    expect([...flat(en), ...flat(vi), ...flat(de)].map(([, text]) => text).concat(helpTexts).filter((text) => /sidebar|thanh bên|seitenleiste/i.test(text))).toEqual([]);
  });
  test('numbers and shares are written as each language writes them', () => {
    expect(translator('en').percent(0.975, 0, 2)).toBe('97.5%');
    expect(translator('de').percent(0.975, 1, 1)).toBe('97,5\u00a0%');
    expect(translator('vi').number(16277.6)).toBe('16.278');
    expect(translator('de').products(1)).toBe('1 Produkt');
    expect(translator('en').number(null)).toBe('–');
  });
});

describe('messages from the server', () => {
  // The backend is a repository of its own beside this one; without it there is nothing to compare.
  const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) { try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* try the next place */ } } return ''; };
  test('what is wrong with a figure, a sheet or the queue is said in every language', () => {
    const found = [
      ...[...read('inventory_engine.py').matchAll(/InventoryInputError\(\s*(f?)"([^"]+)"\s*\)/g)],
      ...[...read('inventory_parameter_sheet.py').matchAll(/(?:ValueError|ParameterSheetError)\(\s*(f?)"([^"]+)"\s*\)/g)],
      ...[...read('inventory_queue.py').matchAll(/HTTPException\(429, (f?)"([^"]+)"\)/g)],
    ].map((match) => (match[1] ? match[2].replace(/\{what\}/g, 'The review period').replace(/\{[^}]+\}/g, '9') : match[2])).filter((message) => message !== 'Unknown column.');
    for (const message of found) for (const lang of ['vi', 'de'] as const) expect(messageIn(lang, message), message).not.toBe(message);
  });
  test('a message inside another one is translated as well', () => {
    expect(messageIn('de', 'This forecast run has no product the optimizer can use. It has no products.')).toBe('Dieser Prognoselauf enthält kein verwendbares Produkt. Er enthält keine Produkte.');
    expect(messageIn('vi', 'Optimization Error: The forecast is empty.')).toBe('Không tính được. Dự báo trống.');
  });
  test('an unknown message is shown as it came', () => { expect(messageIn('de', 'Something new.')).toBe('Something new.'); });
});
