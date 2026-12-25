import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type { Forecaster } from '../data/useForecaster';
import { buildTimeline } from '../data/timeline';
import type { DriverCandidate, ForecastResult, ForecastSource, ForecastType, OverviewRow } from '../domain/types';
import { translator, type TextKey } from '../i18n';
import { FORECAST_TYPES } from '../domain/forecastTypes';
import { runTotals } from '../domain/results';
import { Start } from './Start';
import { Totals } from './Board';
import { Board, FIRST_SORT, sortRows, type BoardRow, type Sort } from './Board';
import { Item, type ItemTab } from './Item';
import { ItemAccuracy } from './ItemAccuracy';
import { SetupPanel } from './Setup';
import { DriverColumns } from './data/DriverColumns';
import { GroupColumns, groupsState } from './data/GroupColumns';
import type { Sources } from '../data/useSources';
import { groupColumns, NO_STRUCTURE, structureConfig, treeRows } from '../domain/structure';
import type { CalculatedLine, SourceStructure, StructurePlan } from '../domain/types';

const t = translator('en');
const LANGUAGES = ['en', 'vi', 'de'] as const;
const nothing = () => undefined;
const code = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

const dates = Array.from({ length: 12 }, (_, index) => `2024-${String(index + 1).padStart(2, '0')}-01`);
const result = (sku: string, more: Record<string, unknown> = {}): ForecastResult => ({
  sku, best_ts_model: 'tes', validation_method: 'simple_split', evaluation_metric: 'rmse',
  rmse_validation: 23.8, mae_validation: 18.6, mape_validation: 2.1, wape_validation: 2.1,
  validation_summary: { training_window: 8, validation_period: 2, forecast_horizon: 2, evaluations: 1, scored_pairs: 2 },
  validation_data: [{ date: dates[8], actual: 18, val_forecast: 17 }, { date: dates[9], actual: 19, val_forecast: 20 }],
  forecast_data: dates.map((date, index) => (index < 10 ? { date, actual_history: 10 + index } : { date, future_forecast: 20 + index })),
  ...more,
} as unknown as ForecastResult);

describe('the board', () => {
  const row = (sku: string, more: Partial<BoardRow> & { rmse?: number; model?: string } = {}): BoardRow => ({
    row: { sku, status: more.rmse == null ? 'not_run' : 'success', rmse_validation: more.rmse ?? null, best_ts_model: more.model ?? null } as OverviewRow,
    total: more.total ?? null, change: more.change ?? null,
  });
  const rows = [row('SKU-10', { rmse: 5, total: 100, change: 0.1, model: 'tes' }), row('SKU-9'), row('SKU-2', { rmse: 40, total: 300, change: -0.4, model: 'arima' }), row('SKU-1', { rmse: 12, total: 200, change: 0.3, model: 'tes' })];
  const names = (sort: Partial<Sort>) => sortRows(rows, { ...FIRST_SORT, ...sort }).map((entry) => entry.row.sku);

  test('it starts in the order of the file and can be turned round', () => {
    expect(names({})).toEqual(['SKU-10', 'SKU-9', 'SKU-2', 'SKU-1']);
    expect(names({ down: true })).toEqual(['SKU-1', 'SKU-2', 'SKU-9', 'SKU-10']);
  });

  test('IDs sort by their number, and an item without a figure stays last either way', () => {
    expect(names({ key: 'sku' })).toEqual(['SKU-1', 'SKU-2', 'SKU-9', 'SKU-10']);
    expect(names({ key: 'rmse' })).toEqual(['SKU-10', 'SKU-1', 'SKU-2', 'SKU-9']);
    expect(names({ key: 'rmse', down: true })).toEqual(['SKU-2', 'SKU-1', 'SKU-10', 'SKU-9']);
    expect(names({ key: 'total', down: true })).toEqual(['SKU-2', 'SKU-1', 'SKU-10', 'SKU-9']);
    expect(names({ key: 'change' })).toEqual(['SKU-2', 'SKU-10', 'SKU-1', 'SKU-9']);
    expect(names({ key: 'model', down: true })).toEqual(['SKU-1', 'SKU-10', 'SKU-2', 'SKU-9']);
  });

  test('sorting leaves the list it was given as it is', () => {
    names({ key: 'rmse' });
    expect(rows[0].row.sku).toBe('SKU-10');
  });

  const board = (metric: 'rmse' | 'mae', compact: boolean) => {
    const older = { ...result('A'), status: 'success' } as unknown as OverviewRow;
    const f = { type: 'sales', selected: ['A'], board: [older], results: [older], histories: new Map(), busy: false, metric, horizon: 2, frequency: 'monthly', toggleItem: nothing, toggleShown: nothing } as unknown as Forecaster;
    return renderToStaticMarkup(<Board t={t} f={f} rows={[{ row: older, total: 61, change: 0.6 }]} line={buildTimeline(new Map(), [result('A')])} openSku={null} onOpen={nothing} sort={FIRST_SORT} setSort={nothing} compact={compact} query="" setQuery={nothing} />);
  };

  test('after the measure is changed, an older result still shows each error under its own heading', () => {
    const wide = board('mae', false);
    expect(wide).toMatch(/is-judge\s+m-mae" data-label="MAE">18\.6</);
    expect(wide).toMatch(/is-own m-rmse" data-label="RMSE">23\.8</);
    expect(wide).not.toMatch(/is-judge[^"]*m-rmse/);
    const narrow = board('mae', true);
    expect(narrow).toContain('data-label="MAE">18.6<');
    expect(narrow).not.toContain('data-label="RMSE"');
    expect(board('rmse', true)).toContain('data-label="RMSE">23.8<');
  });
});

describe('the page of an item', () => {
  const page = (data: ForecastResult, tab: ItemTab) => renderToStaticMarkup(<Item t={t} data={data} method="simple_split" tab={tab} onTab={nothing} onBack={nothing} previous={null} next={null} onOpen={nothing} place="1 / 1" />);
  const drivers = { used: false, scale: 'units', columns: [{ name: 'Price', type: 'level', status: 'constant' }] };

  test('the Drivers view is offered only for a result with drivers', () => {
    expect(page(result('A'), 'forecast')).not.toContain('item-tab-drivers');
    expect(page(result('A', { drivers: { ...drivers, columns: [] } }), 'forecast')).not.toContain('item-tab-drivers');
    expect(page(result('A', { drivers }), 'forecast')).toContain('item-tab-drivers');
  });

  test('an item without drivers shows its forecast when the Drivers view was open before', () => {
    expect(page(result('A'), 'drivers')).toContain('id="item-panel-forecast"');
  });

  test('every view opens in every language, also for a result with little in it', () => {
    for (const lang of LANGUAGES) for (const tab of ['forecast', 'accuracy', 'drivers', 'details'] as const) for (const data of [result('A', { drivers }), { sku: 'B' } as ForecastResult]) {
      const html = renderToStaticMarkup(<Item t={translator(lang)} data={data} method={null} tab={tab} onTab={nothing} onBack={nothing} previous="X" next="Y" onOpen={nothing} place="1 / 3" />);
      expect(html).toContain(data.sku);
      expect(html).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  test('every view of the validation has its information button, the errors for planning included', () => {
    const backtest = { pairs: 12, spread: 4, bias: 1, origins: 6, complete_origins: 5, planned_origins: 6, skipped_origins: 0, time_limited: false, horizon: 2, first_origin: dates[3], last_origin: dates[8], by_lead: [] };
    const modes = (data: ForecastResult) => (renderToStaticMarkup(<ItemAccuracy t={t} data={data} />).match(/class="hint"/g) || []).length;
    expect(modes(result('A'))).toBe(2);
    expect(modes(result('A', { error_backtest: backtest }))).toBe(3);
  });

  test('every view of the validation is explained in all three languages', () => {
    const perView = ['validation_by', 'info_meaning', 'info_purpose', 'info_reading'].flatMap((key) => ['evaluation', 'distance', 'planning'].map((mode) => `${key}_${mode}`));
    const planning = ['past_forecasts', 'spread', 'bias', 'shift'].flatMap((key) => [`planning_${key}`, `info_planning_${key}`]);
    for (const key of [...perView, ...planning]) {
      const texts = LANGUAGES.map((lang) => translator(lang)(`sidebar.${key}` as TextKey));
      expect(new Set(texts).size, key).toBeGreaterThan(1);
      for (const text of texts) expect(text, key).not.toMatch(/^$|sidebar\./);
    }
  });
});

describe('the setup', () => {
  const setup = (more: Record<string, unknown>) => renderToStaticMarkup(<SetupPanel t={t} part="far" onClose={nothing} onSettings={nothing} f={{
    source: null, horizon: '6', limits: { horizon: 180, train: 500, test: 184 }, problems: {}, type: 'sales', rates: new Map(), held: new Set(), offered: [], selectedModels: [], listedModels: [], method: 'simple_split', metric: 'rmse', valueDomain: 'nonnegative',
    total: 36, train: '30', test: '6', evaluations: 1, frequency: 'monthly', ...more,
  } as unknown as Forecaster} />);

  test('a horizon past the plan of the drivers is said under the horizon', () => {
    const source = { analysis: { plannedPeriods: { most: 6, fewest: 6 } } };
    expect(setup({ source })).not.toContain('is-gold');
    const html = setup({ source, horizon: '8' });
    expect(html).toContain('For periods 7–8');
    expect(html.indexOf('For periods 7–8')).toBeLessThan(html.indexOf('data-part="check"'));
  });

  test('a horizon past the limit is marked and explained', () => {
    const html = setup({ horizon: '200' });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('180');
  });
});

describe('the types of a forecast', () => {
  const start = (type: ForecastType, lang: 'en' | 'vi' | 'de' = 'en') => renderToStaticMarkup(<Start t={translator(lang, type)} type={type} setType={nothing} onData={nothing} />);
  const f = (type: ForecastType, results: ForecastResult[]) => ({ type, results, metric: 'rmse', totals: runTotals(results, results.length) }) as unknown as Forecaster;
  const totals = (type: ForecastType, results: ForecastResult[]) => renderToStaticMarkup(<Totals t={translator('en', type)} f={f(type, results)} />);

  test('the start offers the four types before the ways in, with the chosen one marked', () => {
    for (const lang of LANGUAGES) for (const type of FORECAST_TYPES) {
      const html = start(type, lang);
      expect(html.match(/type="radio"/g)).toHaveLength(4);
      expect(html).toMatch(new RegExp(`checked="" value="${type}"|value="${type}" checked=""`));
      expect(html.indexOf('type="radio"')).toBeLessThan(html.indexOf('<ul'));
    }
    expect(new Set(FORECAST_TYPES.map((type) => start(type))).size).toBe(4);
  });

  test('production says that it is no production plan, and finance who can open its runs', () => {
    expect(start('production')).toContain('not a production plan');
    expect(start('finance')).toContain('Only you can open');
    expect(start('sales')).not.toContain('type-note');
    expect(start('other')).not.toContain('type-note');
  });

  test('all rows are added up for sales only, and errors in different units are not averaged', () => {
    const results = [result('A'), result('B')];
    expect(totals('sales', results)).toMatch(/Total Forecast Vol.*Avg\. RMSE/);
    expect(totals('finance', results)).not.toContain('Total Forecast Vol');
    expect(totals('finance', results)).toContain('Avg. RMSE');
    expect(totals('production', results)).not.toMatch(/Total Forecast Vol|Avg\. RMSE|Avg\. MAE/);
    expect(totals('production', results)).toContain('Avg. WAPE');
  });

  test('a yield stands with its decimals and as an average, on the board and on its own page', () => {
    const yields = { forecast_type: 'production', value_decimals: 3, upper_limit: 1, forecast_data: dates.map((date, index) => (index < 10 ? { date, actual_history: 0.951 } : { date, future_forecast: 0.967 })) };
    const html = renderToStaticMarkup(<Item t={translator('en', 'production')} data={result('Yield', yields)} method={null} tab="forecast" onTab={nothing} onBack={nothing} previous={null} next={null} onOpen={nothing} place="" />);
    expect(html).toMatch(/Average of the next 2 months<\/dt><dd class="is-gold">0\.967/);
    expect(html).toContain('0.967</strong>');
  });

  test('the rates of a file can be held to their limit in the setup', () => {
    const html = renderToStaticMarkup(<SetupPanel t={translator('en', 'production')} part="far" onClose={nothing} onSettings={nothing} f={{
      type: 'production', source: null, horizon: '6', limits: { horizon: 180, train: 500, test: 184 }, problems: {}, offered: [], selectedModels: [], listedModels: [], method: 'simple_split', metric: 'rmse', valueDomain: 'nonnegative',
      total: 36, train: '30', test: '6', evaluations: 1, frequency: 'monthly', rates: new Map([['Yield line 1', 1], ['OEE', 100]]), held: new Set(['Yield line 1']), toggleRate: nothing,
    } as unknown as Forecaster} />);
    expect(html).toMatch(/checked=""\/><span>Yield line 1 <small>never above 1</);
    expect(html).toMatch(/class="tickbox"\/><span>OEE <small>never above 100</);
  });
});

describe('groups', () => {
  const ratios = [{ name: 'Yield', top: 'Good', bottom: 'Input', percent: true }];
  const calculated = [
    { sku: 'Plant X · Good', role: 'sum', path: ['Plant X'], measure: 'Good', lines: ['G1', 'G2'] },
    { sku: 'Plant X · Yield', role: 'ratio', path: ['Plant X'], ratio: 'Yield', percent: true, top: ['G1', 'G2'], bottom: ['I1'] },
  ] as unknown as CalculatedLine[];
  const plan = { outline: { name: null, path: [], calculated: [], items: [{ name: 'Plant X', path: ['Plant X'], calculated: calculated.map((item) => item.sku), items: ['G1', 'G2', 'I1'] }] }, calculated } as unknown as StructurePlan;
  const structure: SourceStructure = { groups: ['Plant'], measure: 'Figure', add_up: true, apart: [], ratios, subtotals: {} };
  const above = (item: CalculatedLine, more: Record<string, unknown> = {}) => ({ ...result(item.sku, { ...item, best_ts_model: null, value_decimals: 1, outlook: { periods: 2, value: 96.4, before: 96.1 }, ...more }), status: 'success' }) as unknown as OverviewRow;

  const board = (lang: (typeof LANGUAGES)[number], more: Record<string, unknown> = {}, closed: string[] = []) => {
    const say = translator(lang, 'production');
    const rowsOf = new Map<string, unknown>([...['G1', 'G2', 'I1'].map((sku) => [sku, { ...result(sku), status: 'success' }] as const), ...calculated.map((item) => [item.sku, above(item)] as const), ...((more.rows as Array<[string, OverviewRow]>) || [])]);
    const { rows, lines } = treeRows<BoardRow>({ plan, entryOf: (sku) => ({ row: rowsOf.get(sku) as OverviewRow, total: 96.4, change: 0.003, points: sku.endsWith('Yield') }), order: (siblings) => siblings.map((item) => item.sku), closed: new Set(closed) });
    const f = { type: 'production', plan, source: { structure }, selected: ['G1'], board: ['G1', 'G2', 'I1'].map((sku) => rowsOf.get(sku)), boardAbove: calculated.map((item) => rowsOf.get(item.sku)), results: [{}], openTotals: new Map(), totalsFailed: false, histories: new Map(), busy: false, metric: 'rmse', horizon: 2, frequency: 'monthly', toggleItem: nothing, toggleShown: nothing, ...more } as unknown as Forecaster;
    return renderToStaticMarkup(<Board t={say} f={f} rows={rows.map(({ entry, ...at }) => ({ ...(entry ?? { row: { sku: at.label, status: 'not_run' } as OverviewRow, total: null, change: null }), tree: at }))} lines={lines} closed={new Set(closed)} setClosed={nothing} line={buildTimeline(new Map(), [])} openSku={null} onOpen={nothing} sort={FIRST_SORT} setSort={nothing} compact={false} query="" setQuery={nothing} />);
  };

  test('a group opens and closes, and its tick stands for its lines', () => {
    const open = board('en');
    expect(open).toMatch(/aria-expanded="true" aria-label="Close Plant X"/);
    expect(open).toContain('Select the measures of Plant X');
    expect(open.match(/data-sku=/g)).toHaveLength(5);
    const shut = board('en', {}, [JSON.stringify([['Plant X'], 'Plant X'])]);
    expect(shut).toMatch(/aria-expanded="false" aria-label="Open Plant X"/);
    expect(shut.match(/data-sku=/g)).toHaveLength(2);           // the totals stay
    expect(shut).toContain('Open all groups');
  });

  test('a total says what it is made of, a ratio stands in percent and changes by points', () => {
    const page = board('en');
    expect(page).toContain('Sum of 2 measures');
    expect(page).toContain('Good ÷ Input');
    expect(page).toContain('96.4%<');
    expect(page).toContain('+0.3 pts');
    expect(page).not.toMatch(/data-sku="Plant X · Good"[^>]*>\s*<td class="pick"><label/);   // nothing to choose: it is calculated
  });

  test('a total that waits for its lines says so', () => {
    const waits = (reason: string) => board('en', { openTotals: new Map([['Plant X · Good', { sku: 'Plant X · Good', reason, lines: ['G2'], of: 2 }]]), rows: [['Plant X · Good', { sku: 'Plant X · Good', status: 'not_run' }]] });
    expect(waits('lines_missing')).toContain('1 of 2 measures forecast');
    expect(waits('other_periods')).toContain(translator('en', 'production')('groups.other_periods').slice(0, 20));
    expect(board('en', { totalsFailed: true, rows: [['Plant X · Good', { sku: 'Plant X · Good', status: 'not_run' }]] })).toContain(translator('en', 'production')('groups.failed').slice(0, 20));
  });

  test('all is added up in one figure only where the user said that all can be', () => {
    const totals = (type: ForecastType, chosen: SourceStructure | null) => renderToStaticMarkup(<Totals t={translator('en', type)} f={{ type, plan: chosen ? plan : null, source: { structure: chosen }, results: [result('A')], totals: runTotals([result('A')], 1), metric: 'rmse' } as unknown as Forecaster} />);
    const volume = t('dashboard.total_vol');
    expect(totals('sales', null)).toContain(volume);
    expect(totals('production', null)).not.toContain(volume);
    expect(totals('production', { ...NO_STRUCTURE, add_up: true })).toContain(volume);
    expect(totals('sales', structure)).not.toContain(volume);
    expect(totals('sales', structure)).not.toContain('Avg. RMSE');   // errors of good output and of hours have no average
  });

  test('the page of a total shows how it was calculated in every language, with a way to its lines', () => {
    for (const lang of LANGUAGES) for (const item of calculated) for (const tab of ['forecast', 'accuracy', 'details'] as const) {
      const data = above(item, { file_line: 'Sum X', file_check: { periods: 10, different: 2, largest: 5 } }) as unknown as ForecastResult;
      const page = renderToStaticMarkup(<Item t={translator(lang, 'production')} data={data} ratios={ratios} method="simple_split" tab={tab} onTab={nothing} onBack={nothing} previous={null} next={null} onOpen={nothing} place="1 / 1" />);
      expect(page).not.toMatch(/groups\.|\{\w+\}|undefined|NaN/);
      if (tab === 'details') { expect(page).toContain('>G1</button>'); expect(page).toContain('Sum X'); }
      if (item.role === 'ratio') expect(page).toContain('Good ÷ Input');
    }
  });

  const file = { headers: ['Line', 'Plant', 'Figure', '2024-01', '2024-02'], format: 'horizontal', mapping: { sku: 'Line', start: '2024-01', end: '2024-02' }, rows: [['G1', 'X', 'Good', 1, 2], ['I1', 'X', 'Input', 1, 2], ['G2', 'Y', 'Good', 1, 2], ['I2', 'Y', 'Input', 1, 2]] };
  const step = (lang: (typeof LANGUAGES)[number], more: Partial<Sources> = {}, own: Partial<SourceStructure> = structure) => {
    const s = { columns: groupColumns(file as unknown as ForecastSource), structure: { ...NO_STRUCTURE, ...own }, subtotals: [], openSubtotals: 0, review: { item_count: 4, items: ['G1', 'I1', 'G2', 'I2'].map((id) => ({ id })) }, setStructure: nothing, setGroups: nothing, addSame: nothing, ...more } as unknown as Sources;
    return renderToStaticMarkup(<GroupColumns t={translator(lang, 'production')} s={s} />);
  };

  test('the step asks for the levels, for what is added up and for the ratios, in every language', () => {
    for (const lang of LANGUAGES) {
      const page = step(lang);
      expect(page).not.toMatch(/groups\.|\{\w+\}|undefined/);
      expect(page).toMatch(/<option value="Plant" selected="">/);
      expect(page).toMatch(/<option value="same:Figure" selected="">/);
      expect(page).toMatch(/<option value="Good" selected="">/);
      expect(page.match(/type="checkbox"[^>]*disabled=""/g)).toHaveLength(2);   // both parts of the yield have to be added up
    }
  });

  test('rows that are totals already are asked about, and a file that is too long says so', () => {
    const found = { subtotals: [{ line: 'All', lines: ['G1', 'G2'] }, { line: 'Rest', lines: ['I1', 'I2'] }], openSubtotals: 2 };
    expect(step('en', found)).toContain('= G1 + G2');
    expect(step('en', found)).toContain('Tick all');
    expect(step('en', found, {})).toContain('>Nothing<');
    expect(step('en', found, { subtotals: { All: ['G1', 'G2'] } })).toContain('>Only the rows ticked above<');
    const long = step('en', { review: { item_count: 101, items: [] } as unknown as Sources['review'] });
    expect(long).toContain('100');
    expect(long).not.toContain('<select');
  });

  test('the closed step says what is asked first, then what is calculated', () => {
    const used = structureConfig({ ...file, structure } as unknown as ForecastSource);
    expect(groupsState(t, used, 0, plan)).toBe('Plant · 1 total, 1 ratio');
    expect(groupsState(t, null, 0, null)).toBe(t('groups.optional'));
    expect(groupsState(t, used, 2, plan)).toContain('2');
  });
});

describe('the data window', () => {
  const column = (header: string, more: Partial<DriverCandidate>): DriverCandidate => ({ header, index: 3, binary: false, amount: false, ...more } as DriverCandidate);
  const editor = (candidates: DriverCandidate[]) => renderToStaticMarkup(<DriverColumns t={t} read={null} change={nothing} candidates={candidates} source={{ drivers: { scale: 'units', columns: candidates.map(({ header }) => ({ header, type: 'level' })) } } as unknown as ForecastSource} />);

  test('Amount stands next to Event and Level, and is greyed out for a column that is never 0', () => {
    expect(editor([column('Price', {})])).toMatch(/<option value="event" disabled="">.*<option value="amount" disabled="">.*<option value="level" selected="">/);
    expect(editor([column('Spend', { amount: true })])).toMatch(/<option value="amount">/);
    expect(editor([column('Promotion', { binary: true, amount: true })])).toMatch(/<option value="event">/);
  });

  test('drivers are asked for vertical files only, before the missing data they decide about', () => {
    const source = code('./data/DataWindow.tsx');
    expect(source).toContain("source.format === 'vertical' && s.candidates.length > 0");
    expect(source.indexOf("title={say('Drivers')}")).toBeLessThan(source.indexOf("title={say('Missing data')}"));
  });

  test('a horizontal file is shown as it is laid out, with its periods in columns', () => {
    expect(code('./data/Preview.tsx')).toContain("source?.format === 'horizontal' ? horizontalForecastPreview(");
  });

  test('a failed check stays on screen until one succeeds, and a check that was overtaken says nothing', () => {
    const source = code('../data/useSources.ts');
    const check = source.slice(source.indexOf("datasetRequest(baseUrl, '/data/preview'"), source.indexOf('return () => controller.abort();'));
    expect(check.indexOf("setReviewError('')")).toBeGreaterThan(check.indexOf('if (controller.signal.aborted) return;'));
    expect(check).toContain('if (!controller.signal.aborted) setReviewError(');
  });

  test('every template can be downloaded beside its choice', () => {
    expect(code('./data/DataWindow.tsx')).toMatch(/FORECAST_TYPE_SETTINGS\[type\]\.templates\.map[\s\S]*?download=\{sample\.file\}/);
  });
});
