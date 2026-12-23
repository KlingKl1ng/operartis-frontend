// The screens drawn once with a small plan, without a browser: they hold what they should, in every language.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import type { Routing } from '../data/useRouting';
import { startDraft } from '../domain/tables';
import { translator } from '../i18n';
import { routing, scenario, solution, t } from '../testing/example';
import { firstValues, readRow } from './AddForm';
import { Day, hourStep } from './Day';
import { Costs, Totals } from './Figures';
import { RouteList } from './RouteList';
import { Callouts, ExportWindow, facts, runLine, RunRow, RunSentence, SaveWindow } from './Run';
import { Start } from './Start';
import { Tables } from './Tables';

vi.mock('react-dom', async (original) => ({ ...(await original() as object), createPortal: (node: unknown) => node }));

// The windows are put into the page's body; here they are drawn where they stand.
vi.stubGlobal('document', { body: null });

const nothing = () => undefined;
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ').replace(/ ([,.:])/g, '$1').trim();
const LANGS = ['en', 'vi', 'de'] as const;
const raw = /\b(page|run|callout|reason|total|desk|map|list|state|day|costs|tables|data|library|export|notice|settings|count|unit)\.[a-z_]+\b|undefined|NaN/;
const list = (patch: Partial<Routing> = {}, solved = true, lang: typeof LANGS[number] = 'en') => renderToStaticMarkup(<RouteList t={translator(lang)} f={routing(patch, solved)} dark={false} onTables={nothing} />);

describe('before there is data', () => {
  test.each(LANGS)('%s: three ways in, and no text is missing', (lang) => {
    const html = renderToStaticMarkup(<Start t={translator(lang)} onData={nothing} />);
    expect(html.match(/<li>/g)).toHaveLength(3);
    expect(html).not.toMatch(raw);
  });
});

describe('the sentence and the row under it', () => {
  test('says what is planned; customers that are left out do not count', () => {
    expect(words(renderToStaticMarkup(<RunSentence t={t} f={routing()} onData={nothing} onTables={nothing} />))).toBe('For Berlin pilot, send 2 vehicles from 2 depots to 3 customers.');
    expect(facts(t, routing())).toMatch(/Not saved$/);
    expect(facts(t, routing({ saved: { id: 's', name: 'Berlin', versionId: 'v', versionNumber: 3, snapshot: '' }, dirty: true } as Partial<Routing>))).toMatch(/Version 3, with changes that are not saved$/);
  });
  const row = (patch: Partial<Routing> = {}, solved = true) => renderToStaticMarkup(<RunRow t={t} f={routing(patch, solved)} onTables={nothing} onSaveAs={nothing} onExport={nothing} onStartOver={nothing} />);
  test('a plan can be exported and made again; without one there is nothing to export', () => {
    expect(row()).toContain('Export');
    expect(row()).toContain('Optimize again');
    expect(row({}, false)).not.toContain('Export');
  });
  test('while a run is at work it can be cancelled, and shows how far it is', () => {
    const html = row({ busy: true, work: { stage: 'improving', percent: 62 } } as Partial<Routing>, false);
    expect(html).toContain('Cancel the run');
    expect(html).toMatch(/aria-valuenow="62"/);
    expect(html).toContain('Improving the routes…');
  });
  test('the line tells first what keeps a run from starting', () => {
    const base = routing({}, false);
    expect(runLine(t, base)).toEqual({ text: 'Ready to plan', tone: 'plain' });
    expect(runLine(t, { ...base, check: { ...base.check!, valid: false, errors: [{ severity: 'error', code: 'x', message: 'x' }] } })).toEqual({ text: 'Correct 1 error first', tone: 'wrong' });
    expect(runLine(t, { ...base, outdated: true }).text).toBe('The data have changed. Optimize again.');
    expect(runLine(t, { ...base, solution: { ...solution, verification: { ...solution.verification, passed: false } } }).tone).toBe('wrong');
  });
  test('customers on no route are named with the reason', () => {
    const html = words(renderToStaticMarkup(<Callouts t={t} f={routing()} onTables={nothing} onCustomer={nothing} />));
    expect(html).toContain('1 customer is on no route');
    expect(html).toContain('Island Café No open depot with a suitable vehicle can reach it within its time window.');
  });
  test('the windows for saving and exporting', () => {
    expect(renderToStaticMarkup(<SaveWindow t={t} f={routing()} onClose={nothing} />)).toContain('value="Berlin pilot"');
    expect(renderToStaticMarkup(<ExportWindow t={t} f={routing()} onClose={nothing} />).match(/<li>/g)).toHaveLength(3);
  });
});

describe('the routes', () => {
  test('all of them, then the customers that are on none', () => {
    const html = words(list());
    expect(html).toContain('B-OP 1 €140.00 Van · North depot 2 stops · 2 trips · 50 km 07:15–10:30');
    expect(html).toMatch(/Not served 1 .*Island Café.*Left out of the plan 1 .*Closed Kiosk/);
  });
  test('a picked route shows its trips, a picked customer everything about it', () => {
    const html = words(list({ picked: { route: 'R-01', customer: 'C-001', move: 1 } }));
    expect(html).toContain('Trip 2');
    expect(html).toMatch(/Main Street 1 Time window 08:00–12:00 Arrival 07:45 Waiting 15 min Service starts 08:00 Departure 08:10 Delivered 10 cases Service 10 min Depot North depot Open in the table/);
  });
  test('before there is a plan the customers are listed', () => {
    const html = words(list({}, false));
    expect(html).toMatch(/^Customers 3 .*Island Café.*Left out of the plan 1 .*Closed Kiosk/);
    expect(html).not.toContain('Not served');
  });
  test.each(LANGS)('%s: no text is missing', (lang) => { expect(words(list({ picked: { route: 'R-01', customer: 'C-001', move: 1 } }, true, lang))).not.toMatch(raw); });
});

describe('the day', () => {
  const day = (lang: typeof LANGS[number] = 'en') => renderToStaticMarkup(<Day t={translator(lang)} scenario={scenario} plan={routing().plan!} picked={{ route: null, customer: 'C-002', move: 1 }} dark={false} onRoute={nothing} onCustomer={nothing} />);
  test('one row for each vehicle with its stops, the reload between two trips and the waiting', () => {
    const html = day();
    expect(html.match(/data-block=/g)).toHaveLength(2);
    expect(html.match(/class="is-reload"/g)).toHaveLength(1);
    // From 7 to 11: the first stop from 7:45 to 8:10, the first 15 of its 25 minutes waiting.
    expect(html).toMatch(/data-block="C-001"[^>]*style="left:18\.75%;width:10\.41\d*%"/);
    expect(html).toContain('<i style="width:60%">');
    expect(html).toMatch(/data-block="C-002" aria-pressed="true"/);
  });
  test('the hours never stand on one another', () => { expect([200, 60, 30, 10, 2].map(hourStep)).toEqual([1, 1, 2, 6, 24]); });
  test.each(LANGS)('%s: no text is missing', (lang) => { expect(words(day(lang))).not.toMatch(raw); });
});

describe('the figures', () => {
  test.each(LANGS)('%s: totals, costs and depots', (lang) => {
    const say = translator(lang);
    const html = renderToStaticMarkup(<><Totals t={say} scenario={scenario} solution={solution} vehicles={2} /><Costs t={say} scenario={scenario} solution={solution} plan={routing().plan!} /></>);
    expect(words(html)).not.toMatch(raw);
    expect(html).toContain('<dd class="is-wrong">2');
    if (lang === 'en') expect(words(html)).toMatch(/Cost €140\.00 €2\.80 per km .*Vehicles in use €50\.00 36% Distance €25\.00 18% Working time €65\.00 46%.*North depot 1 2 2 South depot 0 0 0 1 vehicle drives more than one trip\./);
  });
});

describe('the tables', () => {
  const kinds = ['customers', 'depots', 'vehicles', 'vehicleTypes'] as const;
  test.each(kinds.flatMap((kind) => LANGS.map((lang) => [kind, lang] as const)))('%s in %s: a row for each, with a field for each value', (kind, lang) => {
    const html = renderToStaticMarkup(<Tables t={translator(lang)} f={routing()} kind={kind} onClose={nothing} />);
    expect(html.match(/<tr data-id=/g)).toHaveLength({ customers: 4, depots: 2, vehicles: 2, vehicleTypes: 1 }[kind]);
    expect(words(html)).not.toMatch(raw);
    expect(html).not.toMatch(/aria-invalid/);
  });
  test('several depots for one customer stay as they are', () => {
    expect(renderToStaticMarkup(<Tables t={t} f={routing()} kind="customers" onClose={nothing} />)).toContain('<option value="NORTH,SOUTH" selected="">North depot, South depot</option>');
  });
});

describe('the form for a new row', () => {
  const draft = startDraft(scenario, { open: null, allowed: null });
  test('begins with values that fit', () => {
    expect(firstValues(t, draft, 'customers')).toMatchObject({ id: 'C-005', service: '10', from: '08:00', until: '17:00', depot: '' });
    expect(firstValues(t, draft, 'vehicles')).toMatchObject({ id: 'VAN-03', type: 'VAN', depot: 'NORTH', from: '06:00', until: '20:00' });
    expect(firstValues(t, draft, 'depots')).toMatchObject({ reload: '20', from: '06:00', until: '20:00' });
  });
  test('says what is missing or cannot be, field by field', () => {
    const wrong = readRow(t, draft, 'customers', { ...firstValues(t, draft, 'customers'), id: 'C-001', demand: '0', until: '07:00' });
    expect(wrong).toEqual({ wrong: { id: 'tables.used_id', name: 'tables.needed', place: 'tables.bad_place', demand: 'tables.bad_amount', until: 'tables.bad_window' } });
  });
  test('gives the row', () => {
    const good = readRow(translator('de'), draft, 'customers', { ...firstValues(translator('de'), draft, 'customers'), name: ' Neu ', place: '52.5, 13.4', demand: '2,5', depot: 'SOUTH' });
    expect(good).toEqual({ row: { kind: 'customers', id: 'C-005', name: 'Neu', coordinates: [13.4, 52.5], demand: 2.5, time_window: { start: 28800, end: 61200 }, service_duration_seconds: 600, depots: ['SOUTH'] } });
  });
});
