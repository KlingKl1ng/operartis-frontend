import { describe, expect, it } from 'vitest';
import { sharedData } from '../../shared-data';
import { API, DAYS, allReleases, boardDays, boardRows, count, countToCheck, isApi, isShown, nameOf, needsCheck, type Changelog } from './releases';
import { renderBoard, renderReleases, renderResult } from './render';

const log = sharedData().OPERARTIS_CHANGELOG;
const LANGS = ['en', 'vi', 'de'] as const;
const text = (all: string) => ({ en: all, vi: all, de: all });
const small: Changelog = {
  MODULES: { vrp: text('Routing'), other: text('Other tool') },
  PRODUCT: [
    { id: 'b', date: '2027-01-02', module: 'vrp', kind: 'fixed', title: text('B'), points: { en: ['1 < 2'], vi: ['1 < 2'], de: ['1 < 2'] } },
    { id: 'a', date: '2026-12-30', module: 'other', kind: 'new', title: text('A'), points: { en: ['x'], vi: ['x'], de: ['x'] } },
  ],
  API: [{ id: 'api-a', date: '2027-01-02', area: 'vrp', title: text('Use `x`'), changes: [{ type: 'added', text: text('`x`') }, { type: 'removed', text: text('y') }] }],
};

describe('the releases', () => {
  it('come newest first, the product before the API on the same day', () => {
    expect(allReleases(small).map(({ id }) => id)).toEqual(['b', 'api-a', 'a']);
    const dates = allReleases(log).map(({ date }) => date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('are chosen by day and by row; the API only when asked for', () => {
    expect(count(small, {})).toBe(2);
    expect(count(small, { since: '2027-01-01' })).toBe(1);
    expect(count(small, { row: API })).toBe(1);
    expect(count(small, { since: '2027-01-01', row: 'other' })).toBe(0);
    expect(count(log, {}) + count(log, { row: API })).toBe(log.PRODUCT.length + log.API.length);
  });

  it('ask for a look at the integration when something was changed or removed', () => {
    expect(countToCheck(small)).toBe(1);
    expect(log.API.filter(needsCheck).every((release) => release.changes.some(({ type }) => type !== 'added'))).toBe(true);
  });

  it('have a name for every row in every language', () => {
    for (const lang of LANGS) for (const row of boardRows(log)) expect(nameOf(log, row, lang)).toBeTruthy();
    expect(nameOf(small, 'other', 'de')).toBe('Other tool'); // a module the website does not know yet
  });
});

describe('the board', () => {
  it('has a column for the latest days and a mark for every release on them', () => {
    const days = boardDays(log);
    expect(days.length).toBeLessThanOrEqual(DAYS);
    const board = renderBoard(log, 'en');
    for (const release of allReleases(log).filter(({ date }) => days.includes(date))) expect(board, `${release.id}: two releases of one module on one day share a mark`).toContain(`href="#${release.id}"`);
  });

  it('explains only the signs it shows', () => {
    expect(renderBoard(small, 'en')).toMatch(/class="fixed"/);
    const signs = renderBoard(log, 'en').split('class="signs"')[1];
    for (const kind of ['new', 'improved', 'fixed']) expect(signs.includes(`"${kind}"`)).toBe(kind === 'new' || log.PRODUCT.some((release) => release.kind === kind));
  });

  it('says the result in one sentence', () => {
    expect(renderResult(small, {}, 'en')).toBe('2 product updates so far, and 1 to the API.');
    expect(renderResult(small, { since: '2027-01-02' }, 'en')).toBe('1 product update since 2 January, and 1 to the API.');
    expect(renderResult(small, { since: '2026-12-30', row: 'vrp' }, 'en')).toBe('Vehicle routing: 1 update since 30 December 2026.');
    expect(renderResult(small, { row: API }, 'en')).toBe('API: 1 update so far. 1 of them asks you to check your integration.');
    expect(renderResult(small, { since: '2027-01-02', row: 'other' }, 'de')).toBe('Other tool: kein Update seit 2. Januar.');
  });
});

describe('the list', () => {
  it.each(LANGS)('has every release in %s, with those of the API hidden at first', (lang) => {
    const list = renderReleases(log, lang);
    for (const release of allReleases(log)) {
      const [article] = list.match(new RegExp(`<article id="${release.id}"[^>]*>`)) ?? [];
      expect(article, release.id).toBeDefined();
      expect(article!.includes(' hidden')).toBe(isApi(release));
      expect(isShown(release, {})).toBe(!isApi(release));
    }
    expect(list).not.toMatch(/undefined|`/);
  });

  it('writes code as code and escapes the rest', () => {
    const list = renderReleases(small, 'en');
    expect(list).toContain('Use <code>x</code>');
    expect(list).toContain('1 &lt; 2');
  });
});
