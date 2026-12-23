// The screens drawn once with example results, without a browser: they hold what they should, in every language.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import type { Optimizer } from '../data/useOptimizer';
import { DEFAULT_PARAMS } from '../domain/params';
import type { Product } from '../domain/products';
import { summaryRow } from '../domain/summary';
import type { OptimizationResult, SimResult, TimelineDay } from '../domain/types';
import { translator } from '../i18n';
import { Board, Totals } from './Board';
import { Item } from './Item';
import { Callouts, runLine, RunRow } from './Run';
import { RunSentence, SetupPanel } from './Setup';
import { Start } from './Start';

vi.mock('react-dom', async (original) => ({ ...(await original() as object), createPortal: (node: unknown) => node }));

const t = translator('en');
const day = (index: number, patch: Partial<TimelineDay> = {}): TimelineDay => ({
  day: index, date: `2026-12-${String(6 + index).padStart(2, '0')}`, p50: 20, p90: 28, s_t: 100, S_t: 240, invBeforeArrival: 150, arrivedQty: 0, invAfterArrival: 150, actualDemand: index ? 20 : 0, fulfilled: 20,
  invBeforeDemand: 150, invAfterDemand: 150 - index * 30, shortage: 0, backlog: 0, stockoutEvent: false, orderPlaced: null, pipelineOrders: [], inventoryPosition: 150 - index * 30, inTransit: 0, undershoot: 0, isReviewDay: index === 0, isDecisionDay: index === 0, ...patch,
});
const timeline = [day(0), day(1), day(2), day(3, { arrivedQty: 140 }), day(4), day(5, { invAfterDemand: 0, backlog: 12, stockoutEvent: true })];
const result = (skuId: string, patch: Partial<OptimizationResult> = {}): OptimizationResult => ({
  skuId, targetAlpha: 0.95, achievedAlpha: 0.96, achievedAlphaPeriod: 0.99, achievedBeta: 0.985, optimalSafetyFactor: 1.4, avgSt: 101.4, avgST: 240.2, recommendedInitialStock: 240, iterationsUsed: 8, convergenceAchieved: true, status: 'tuned', serviceMeasure: 'cycle', policy: 'rsS',
  orderQuantity: null, judgedCyclesPerRun: 12, mcAvgInventory: 130, mcAvgStockoutDays: 2.4, orderToday: { date: '2026-12-06', stock: 90, openOrders: 0, backorders: 0, inventoryPosition: 90, reorderPoint: 100, orderUpTo: 240, lotSize: null, orderQty: 150 }, metrics: null, ...patch,
});
const results = { 'A-1': result('A-1'), 'B-2': result('B-2', { achievedAlpha: 0.9, status: 'target_not_reachable', orderToday: { ...result('x').orderToday!, orderQty: 0, inventoryPosition: 180 } }) };
const runs: Record<string, SimResult> = { 'A-1': { timeline, metrics: { alpha: 0.9, beta: 0.97, avgInventory: 120, totalStockouts: 1, alpha_cycle: 0.93, alpha_steady: 0.98, beta_steady: 0.97, warmup_days: 2 }, policy: 'rsS' } };
const skus = ['A-1', 'B-2', 'C-3'];
const products: Product[] = [
  { sku: 'A-1', forecastDays: 180, status: 'optimized', row: summaryRow('A-1', results['A-1']), edited: true },
  { sku: 'B-2', forecastDays: 180, status: 'untuned', row: summaryRow('B-2', results['B-2']), outdated: true, spreadBasis: 'group' },
  { sku: 'C-3', forecastDays: 180, status: 'incomplete', row: null, preset: { target: 0.9, measure: 'fill', policy: 'rsq', orderQuantity: 50 } },
];
const nothing = () => undefined;
const state = (patch: Partial<Optimizer> = {}) => ({
  skus, products, product: null, forecasts: Object.fromEntries(skus.map((sku) => [sku, [{ date: '2026-12-07', p50: 20, p90: 28 }, { date: '2026-12-08', p50: 24, p90: 30 }]])), simResults: runs, optimizationResults: results, failures: {},
  ticked: skus, chosen: skus, runTargets: ['A-1', 'B-2'], missingStock: 1, runningSkus: [], busy: false, batch: null, ended: null, outdated: ['B-2'], filename: 'demand.xlsx', saved: null, dirty: false, validation: null, newerForecast: null,
  settings: { params: DEFAULT_PARAMS, mixed: {}, disabled: false }, fileFields: {}, locked: {}, unlocked: {}, isOwn: () => null, changedSinceLoad: () => false, paramsFor: () => ({ ...DEFAULT_PARAMS, initialStock: 90 }),
  ...patch,
}) as unknown as Optimizer;
const boardOf = (compact = false, patch: Partial<Optimizer> = {}) => renderToStaticMarkup(<Board t={t} f={state(patch)} shown={products} openSku={compact ? 'A-1' : null} onOpen={nothing} sort={null} setSort={nothing} compact={compact} query="" setQuery={nothing} onlyBelow={false} onOnlyBelow={nothing} onStock={nothing} />);
const itemOf = (patch: Partial<Optimizer> = {}, sku = 'A-1', view: 'chart' | 'table' = 'chart', lang: 'en' | 'vi' | 'de' = 'en') => renderToStaticMarkup(<Item t={translator(lang)} f={state({ product: sku, ...patch })} sku={sku} neighbours={{ previous: null, next: 'B-2', place: '1 / 3' }} onOpen={nothing} onBack={nothing} onParameters={nothing} settings={null} view={view} onView={nothing} speed={2} onSpeed={nothing} />);
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ');

describe('before there is data', () => {
  test.each(['en', 'vi', 'de'] as const)('%s: four ways in, and no text is missing', (lang) => {
    const html = renderToStaticMarkup(<Start t={translator(lang)} onData={nothing} />);
    expect(html.match(/<li>/g)).toHaveLength(4);
    expect(html).not.toMatch(/page\.|undefined/);
  });
});

describe('the sentence and its settings', () => {
  const sentence = (patch: Partial<Optimizer>) => words(renderToStaticMarkup(<RunSentence t={t} f={state(patch)} open={null} onOpen={nothing} onData={nothing} />)).replace(/ ([,.:])/g, '$1').trim();
  test('says how the products are ordered', () => {
    expect(sentence({})).toBe('Plan orders for 3 products from demand.xlsx: check stock every week, order about every week up to the level S, and keep 95% of cycles free of stockouts.');
    expect(sentence({ product: 'A-1' })).toBe('Check stock every week, order about every week up to the level S, and keep 95% of cycles free of stockouts.');
  });
  const panel = (patch: Partial<Optimizer>) => renderToStaticMarkup(<SetupPanel t={t} f={state(patch)} part="policy" onClose={nothing} onHelp={nothing} />);
  test('without a ticked product nothing can be set', () => {
    const html = panel({ ticked: [], settings: { params: DEFAULT_PARAMS, mixed: {}, disabled: true } });
    expect(html).toContain('Tick products on the board');
    expect(html.match(/<select[^>]*>/g)!.every((tag) => tag.includes('disabled'))).toBe(true);
  });
  test('values from the file are only named on the board and locked on a product', () => {
    const file = { fileFields: { reviewPeriod: true, serviceLevel: true } as Optimizer['fileFields'], locked: { reviewPeriod: true, serviceLevel: true } as Optimizer['locked'] };
    expect(panel(file)).toContain('From the file, different per product');
    expect(panel({ ...file, product: 'A-1' })).toContain('Unlock them');
    expect(panel({ ...file, product: 'A-1' })).toMatch(/<select aria-label="Check stock" disabled="">/);
  });
  test('ticked products that differ are marked as mixed', () => {
    const html = panel({ settings: { params: DEFAULT_PARAMS, mixed: { reviewPeriod: true }, disabled: false } });
    expect(html).toContain('<option value="mixed" disabled="" selected="">Mixed</option>');
    expect(html).toContain('2 × review period');
  });
});

describe('the board', () => {
  test('shows what to order today and the service against its target, but not s and S', () => {
    const text = words(boardOf());
    expect(text).toContain('150');
    expect(text).toMatch(/α c 96\.0% target 95%/);
    expect(text).toContain('No order');
    expect(text).toContain('Earlier settings');
    expect(text).toContain('Spread estimated');
    expect(text).toContain('q = 50');
    expect(text).not.toMatch(/101|240|1\.40/);
  });
  test('a figure below its target is red, one that reaches it is not', () => {
    const html = boardOf();
    const row = (sku: string) => html.slice(html.indexOf(`data-sku="${sku}"`)).split('</tr>')[0];
    expect(row('B-2')).toMatch(/is-figure"><span class="is-wrong"/);
    expect(row('A-1')).not.toContain('is-wrong');
  });
  test('beside an open product it keeps the order and the service', () => {
    const html = boardOf(true);
    expect(html).toContain('aria-current="true"');
    expect(html.match(/<th [^>]*scope="col"/g)).toHaveLength(4);
  });
  test('the totals name the target and lead to the products below it', () => {
    const html = renderToStaticMarkup(<Totals t={t} products={products} onlyBelow={false} onOnlyBelow={nothing} />);
    expect(words(html)).toContain('Average over 2 products, from 500 simulated runs each');
    expect(html).toContain('Show only the products below target');
    expect(words(html)).not.toContain('for 2 of 2');
    const mixed = [products[0], { ...products[1], row: summaryRow('B-2', { ...results['B-2'], serviceMeasure: 'fill' }) }];
    expect(words(renderToStaticMarkup(<Totals t={t} products={mixed} onlyBelow={false} onOnlyBelow={nothing} />))).toContain('target ≥ 95% (for 1 of 2)');
  });
});

describe('the run row', () => {
  const row = (patch: Partial<Optimizer>, whole = true) => renderToStaticMarkup(<RunRow t={t} f={state(patch)} whole={whole} onParameters={nothing} onSaveAs={nothing} onUpdate={nothing} onStartOver={nothing} />);
  test('counts only products that can run, and offers the report once there is a result', () => {
    expect(row({})).toContain('Optimize 2 products');
    expect(row({})).toContain('Download the report');
    expect(row({ products: products.slice(2) })).not.toContain('Download the report');
    expect(row({})).not.toContain('Update forecast');
    expect(row({ saved: { inputId: '1', name: 'x', versionId: '2', versionNumber: 3, signature: '' } })).toContain('Update forecast');
  });
  test('says what keeps a run from starting, how it stands and how it ended', () => {
    const said = (patch: Partial<Optimizer>) => runLine(t, state(patch));
    expect(said({ chosen: [] })).toEqual({ text: 'Select at least one product.', tone: 'wrong' });
    expect(said({ runTargets: [] }).tone).toBe('wrong');
    expect(said({ busy: true, batch: { status: 'queued', position: 3, completed: 0, total: 2 } }).text).toBe('Waiting in queue · position 3');
    expect(said({ busy: true, batch: { status: 'processing', position: 0, completed: 1, total: 2 } }).text).toBe('1 of 2 products');
    expect(said({ ended: { how: 'failed', failed: 1, total: 2 } })).toEqual({ text: '1 of 2 products could not be optimized', tone: 'wrong' });
    expect(said({}).text).toBe('2 of 3 products optimized');
  });
  test('missing stock and earlier settings are said beside the run, not while it works', () => {
    const callouts = (patch: Partial<Optimizer>) => words(renderToStaticMarkup(<Callouts t={t} f={state(patch)} onParameters={nothing} />));
    expect(callouts({})).toContain('1 product has no stock figure.');
    expect(callouts({})).toContain('1 result was made with earlier settings.');
    expect(callouts({ busy: true }).trim()).toBe('');
  });
});

describe('a product', () => {
  test('leads with what to order and says why', () => {
    const text = words(itemOf());
    expect(text).toContain('Best policy found · Average of 500 simulated runs');
    expect(text).toContain('Order today 150');
    expect(text).toContain('2026-12-06: position 90 ≤ s 100, order up to S 240');
    expect(text).toContain('target ≥ 95% · Target reached');
    expect(text).toMatch(/Reorder point s, on average 101\.4/);
  });
  test('the single run is named as one, with its days and its own figures', () => {
    const text = words(itemOf());
    expect(text).toContain('One simulated run');
    expect(text).toContain('Not counting the first 2 days');
    expect(text).toContain('Day 5 of 5');
    expect(text).toMatch(/In this run α c 93\.0% α p 98\.0% β 97\.0%/);
  });
  test('the table has every day, "Today" first', () => {
    const html = itemOf({}, 'A-1', 'table');
    expect(html.match(/<tr data-day/g)).toHaveLength(6);
    expect(words(html)).toContain('Today 2026-12-06 · Warm-up');
  });
  test('an (r, s, q) policy has a quantity instead of S', () => {
    const html = itemOf({ optimizationResults: { 'A-1': result('A-1', { policy: 'rsq', orderQuantity: 48 }) }, simResults: { 'A-1': { ...runs['A-1'], policy: 'rsq' } } });
    expect(words(html)).toContain('Order quantity q 48');
    expect(html).not.toContain('is-S');
  });
  test('a policy that misses its target, a failure and a product that never ran each say so', () => {
    expect(words(itemOf({}, 'B-2'))).toContain('Target not reachable');
    expect(words(itemOf({}, 'B-2'))).toContain('Simulate a run');
    expect(words(itemOf({ optimizationResults: {}, simResults: {}, failures: { 'A-1': 'The forecast is empty.' } }))).toContain('This product could not be optimized The forecast is empty.');
    expect(words(itemOf({}, 'C-3'))).toContain('Not optimized yet');
  });
  test.each(['vi', 'de'] as const)('%s: no text is missing', (lang) => { expect(itemOf({}, 'A-1', 'table', lang)).not.toMatch(/>(item|run|board|total|params|page|setup)\.\w+|undefined|NaN/); });
});
