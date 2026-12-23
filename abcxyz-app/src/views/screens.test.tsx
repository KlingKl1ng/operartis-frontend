import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type { Analyzer } from '../data/useAnalysis';
import { classify, FIRST_LIMITS, matrixOf } from '../domain/classes';
import { FIRST_SORT } from '../domain/list';
import type { ClassCode, Measured, Source } from '../domain/types';
import { translator } from '../i18n';
import server from '../domain/server-answers.json';
import { Curve } from './Curve';
import { Field } from './Field';
import { List } from './List';
import { RunSentence } from './Setup';
import { Start } from './Start';

const t = translator('en');
const items = (server.items as unknown as Measured[]).map((item) => classify(item, FIRST_LIMITS));
const matrix = matrixOf(items);
const source = { mode: 'custom', fileName: 'parts.xlsx', file: new File([], 'parts.xlsx'), headers: ['SKU', 'Cost', 'Jan', 'Feb'], rows: [['A-1', 2, 3, 4], ['', 1, 'x', 5]], mapping: { sku: 0, cost: 1, data: [2, 3] } } as Source;
const state = (change: Partial<Analyzer>) => ({ source, limits: FIRST_LIMITS, drawn: FIRST_LIMITS, items: [], matrix, summary: null, measured: null, busy: false, failed: false, ...change }) as unknown as Analyzer;
const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const nothing = () => {};
const list = (f: Analyzer, narrow: { code: ClassCode | null; top: number | null } = { code: null, top: null }, query = '') => renderToStaticMarkup(<List t={t} f={f} narrow={narrow} onNarrow={nothing} query={query} setQuery={nothing} sort={FIRST_SORT} setSort={nothing} />);

describe('the screens', () => {
  test('the start page offers three ways in, in every language', () => {
    for (const lang of ['en', 'vi', 'de'] as const) {
      const markup = renderToStaticMarkup(<Start t={translator(lang)} onData={nothing} />);
      expect(markup.match(/<li>/g)).toHaveLength(3);
      expect(markup).not.toMatch(/\{\w+\}|undefined/);
    }
  });
  test('the sentence names the data and both pairs of limits', () => {
    expect(text(renderToStaticMarkup(<RunSentence t={t} f={state({})} open={null} onOpen={nothing} onData={nothing} />))).toContain('parts.xlsx');
    expect(text(renderToStaticMarkup(<RunSentence t={t} f={state({})} open={null} onOpen={nothing} onData={nothing} />))).toMatch(/2 items.*80% and 95%.*0\.5 and 1 \./);
  });
  test('the nine classes can be chosen, and an empty one cannot', () => {
    const some = items.filter((item) => item.class !== 'AY');
    const markup = renderToStaticMarkup(<Field t={t} items={some} matrix={matrixOf(some)} limits={FIRST_LIMITS} chosen="BX" onChoose={nothing} onMeaning={nothing} />);
    expect(markup.match(/aria-pressed="(true|false)"/g)).toHaveLength(9);
    expect(markup).toMatch(/aria-pressed="true"[^>]*aria-label="BX,/);
    expect(markup.match(/disabled=""[^>]*aria-label="AY/)).toBeTruthy();
    expect(markup.match(/<circle/g)).toHaveLength(some.length);
  });
  test('the curve says what the first class carries', () => {
    expect(text(renderToStaticMarkup(<Curve t={t} items={items} limits={FIRST_LIMITS} onCut={nothing} />))).toContain('7 of 36 items carry 76.8% of the value.');
    // One item above the limit of A: nothing is in A, and the picture speaks of that one item.
    const one = [classify({ ...items[0], cumPct: 90, itemPct: 50 }, FIRST_LIMITS), classify({ ...items[1], cumPct: 100, itemPct: 100 }, FIRST_LIMITS)];
    expect(text(renderToStaticMarkup(<Curve t={t} items={one} limits={FIRST_LIMITS} onCut={nothing} />))).toContain('1 of 2 items carries 90% of the value.');
  });
  test('before the run the list shows the demand in the file', () => {
    const markup = list(state({}));
    expect(markup.match(/class="item"/g)).toHaveLength(2);
    expect(markup).not.toContain('is-class');
  });
  test('after the run it shows the class, and only what was asked for', () => {
    const f = state({ items });
    expect(list(f).match(/class="item"/g)).toHaveLength(36);
    expect(list(f, { code: 'AX', top: null }).match(/class="item"/g)).toHaveLength(matrix.AX.count);
    expect(text(list(f, { code: 'AX', top: null }))).toContain(`${matrix.AX.count} of 36 items`);
    expect(list(f, { code: null, top: 9 }).match(/class="item"/g)).toHaveLength(9);
    expect(text(list(f, { code: null, top: null }, 'no such item'))).toContain(t('list.no_match'));
  });
});
