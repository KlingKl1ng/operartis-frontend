// The screens drawn once with a small plan, without a browser: they hold what they should, in every language.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { ImportError } from '../api/loading';
import type { Loading } from '../data/useLoading';
import { translator } from '../i18n';
import { item, items, loading, moving, own, plan, result, t, truck, truckLoad } from '../testing/example';
import type { Result } from '../domain/types';
import { DataWindow, troubleIn } from './data/DataWindow';
import { Desk, describeItem, legendText } from './Desk';
import { frameOf, VehicleArt } from './VehicleArt';
import { Goods, itemState, type GoodsTab } from './Goods';
import { GoodsTable } from './GoodsTable';
import { LoadPanel, weightTrouble, Weight } from './LoadPanel';
import { MovePanel, ruleText } from './MovePanel';
import { facts, LeftOver, runLine, RunRow, SaveWindow, Told, Totals } from './Run';
import { RunSentence, SetupPanel } from './Setup';
import { Start } from './Start';
import { isWhole, measures, VehicleWindow } from './VehicleWindow';

vi.mock('react-dom', async (original) => ({ ...(await original() as object), createPortal: (node: unknown) => node }));

// The windows are put into the page's body; here they are drawn where they stand.
vi.stubGlobal('document', { body: null });

const nothing = () => undefined;
const draw = renderToStaticMarkup;
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ').replace(/ ([,.:])/g, '$1').trim();
const LANGS = ['en', 'vi', 'de'] as const;
const raw = /\b(page|count|box|run|setup|left|total|desk|weight|goods|table|vehicle|move|rule|data|file|library|notice|settings)\.[a-z_]+\b|undefined|NaN|\[object/;

const sentence = (patch: Partial<Loading> = {}, lang: typeof LANGS[number] = 'en') => words(draw(<RunSentence t={translator(lang)} f={loading(patch)} open={null} onOpen={nothing} onData={nothing} onGoods={nothing} onVehicle={nothing} />));
const goods = (patch: Partial<Loading> = {}, tab: GoodsTab = 'all', solved = true) => draw(<Goods t={t} f={loading(patch, solved)} tab={tab} onTab={nothing} onJump={nothing} />);

describe('every screen, in every language', () => {
  test.each(LANGS)('%s: no text is missing and no figure is broken', (lang) => {
    const say = translator(lang);
    const f = loading();
    const hand = loading({ moving: moving({ on: true, changed: true, loads: result.containers.map((one) => one.placements), picked: 0, box: result.containers[0].placements[0], item: items[0], canTurn: true, missing: [{ item: items[2], quantity: 3 }] }) });
    const screens = [
      <Start t={say} onData={nothing} onOwn={nothing} />, <RunRow t={say} f={f} onGoods={nothing} onSaveAs={nothing} onStartOver={nothing} />, <LeftOver t={say} f={f} onShow={nothing} />, <Totals t={say} f={f} />,
      <SetupPanel t={say} f={f} part="weight" onClose={nothing} />, <Desk t={say} f={f} dark={false} />, <Desk t={say} f={hand} dark />, <Desk t={say} f={loading({}, false)} dark={false} />,
      <Goods t={say} f={f} tab="all" onTab={nothing} onJump={nothing} />, <GoodsTable t={say} f={f} own={false} onClose={nothing} />, <VehicleWindow t={say} f={loading({ plan: { ...plan, container: truck } })} onClose={nothing} />,
      <Weight t={say} container={truck} settings={plan.settings} load={truckLoad} />, <SaveWindow t={say} f={f} onClose={nothing} />,
      ...(['own', 'saved', 'sample'] as const).map((view) => <DataWindow t={say} f={f} view={view} file={null} onOwn={nothing} onClose={nothing} />),
    ];
    for (const screen of screens) expect(draw(screen)).not.toMatch(raw);
    expect(draw(screens[0]).match(/<li>/g)).toHaveLength(4);
  });
});

describe('the sentence and the row under it', () => {
  test('says what is loaded into what, and by which rules', () => {
    expect(sentence()).toBe('For Harbour tour, load 9 units into as few containers as possible, each a Own, in unloading order and with the weight near the middle.');
    expect(sentence({ plan: { ...plan, container: truck, settings: { ...plan.settings, goal: 'single', unloading_order: false } } })).toBe('For Harbour tour, load 9 units, as many as fit into one vehicle, a Box truck 18 t, in any order and with every axle within its limit.');
    expect(sentence({ plan: { ...plan, settings: { ...plan.settings, weight_rules: false } } })).toMatch(/with no check of where the weight lies\.$/);
  });
  test('the line under it counts the ticked goods and says whether the plan is saved', () => {
    expect(facts(t, loading())).toBe('3 items · 2 stops · 310 kg · 9 m³ · Not saved');
    expect(facts(t, loading({ saved: { versionNumber: 3 }, dirty: true } as Partial<Loading>))).toMatch(/Version 3, with changes that are not saved$/);
  });
  test('the line beside the button: a run at work, then what is missing, then the load', () => {
    const f = loading();
    expect(runLine(t, { ...f, work: { stage: 'optimizing', percent: 40 } } as Loading)).toEqual({ text: 'Optimizing… 40%', tone: 'work' });
    expect(runLine(t, { ...f, ticked: { ...f.ticked, lines: 0 } }).tone).toBe('wrong');
    expect(runLine(t, { ...f, outdated: true }).text).toBe('The data have changed. Optimize again.');
    expect(runLine(t, { ...f, solved: { ...f.solved!, result: { ...result, edited: true } } }).text).toBe('Changed by hand, every rule kept');
    expect(runLine(t, f).text).toBe('4,100 loads tried in 2.4 seconds');
    expect(runLine(t, loading({}, false)).text).toMatch(/^Ready to optimize/);
  });
  test('a run can be stopped; without a load there is nothing to export; a saved plan can be copied', () => {
    const row = (patch: Partial<Loading> = {}, solved = true) => draw(<RunRow t={t} f={loading(patch, solved)} onGoods={nothing} onSaveAs={nothing} onStartOver={nothing} />);
    expect(row({ busy: true, work: { stage: 'optimizing', percent: 40 } } as Partial<Loading>)).toMatch(/>Stop<.*aria-valuenow="40"/s);
    expect(row()).toContain('Export to Excel');
    expect(row({}, false)).not.toContain('Export to Excel');
    expect(row()).not.toContain('Save as new plan');
    expect(row({ saved: { versionNumber: 1 } } as Partial<Loading>)).toContain('Save as new plan');
  });
});

describe('the load', () => {
  test('goods that stay behind are named with the reason, in red only when all should go along', () => {
    const html = draw(<LeftOver t={t} f={loading()} onShow={nothing} />);
    expect(words(html)).toContain('3 units are not loaded ICE Ice cream · 3 units · Needs a reefer container');
    expect(html).toContain('is-wrong');
    const f = loading();
    const single = loading({ solved: { ...f.solved!, plan: { ...plan, settings: { ...plan.settings, goal: 'single' } } } });
    expect(draw(<LeftOver t={t} f={single} onShow={nothing} />)).not.toContain('is-wrong');
    expect(itemState(t, items[2], f)).toEqual({ text: 'Not loaded', hint: 'Needs a reefer container', tone: 'is-wrong' });
    expect(itemState(t, items[2], single).tone).toBe('');
    expect(draw(<LeftOver t={t} f={loading({ outdated: true })} onShow={nothing} />)).toBe('');
  });
  test('the figures of the whole plan', () => {
    expect(words(draw(<Totals t={t} f={loading()} />))).toBe('Containers 2 at least 1 needed Units loaded 6 of 9 Volume used 12.5% 6.0 m³ Payload used 14.0% 280 kg');
  });
  test('all loads are listed, and the one with its weight in the wrong place says so', () => {
    const html = draw(<Desk t={t} f={loading()} dark={false} />);
    expect(words(html)).toMatch(/Container 1 25% full · 5 units.*Container 2 Weight too far from the middle 4% full · 1 unit/);
    expect(html).toMatch(/aria-pressed="true".*aria-pressed="false"/s);
    expect(words(html)).toContain('Step 2 of 2 3 × CARTON');
  });
  test('the figures of one container name what the dock has to know', () => {
    const f = loading();
    expect(words(draw(<LoadPanel t={t} f={f} />))).toMatch(/Within limits.*3\.01 m from the front wall Allowed: 2\.70 to 3\.30 m Left to right: in the middle/);
    const other = words(draw(<LoadPanel t={t} f={{ ...f, here: f.drawn[1] }} />));
    expect(other).toMatch(/Over the limit.*7 cm left of the middle, seen from the doors 0\.12 m stay free at the front wall.*cannot be pushed in straight/);
  });
  test('a truck shows its axles at departure and after every stop', () => {
    const html = draw(<Weight t={t} container={truck} settings={plan.settings} load={truckLoad} />);
    expect(words(html)).toMatch(/Axle loads Near the limit Front axle 7,900 kg of 8,000.*Rear axle 9,000 kg of 11,500.*Departure After 1 Front axle 99% 103% Rear axle 78% 43%/);
    expect(html).toMatch(/is-goldt">99%.*is-wrong">103%/s);
    expect(weightTrouble(t, { ...truckLoad, weight_rules_met: false }, plan.settings)).toBe('Axle over its limit');
    expect(weightTrouble(t, truckLoad, plan.settings)).toBeNull();
  });
  test('an item and a colour are described in words', () => {
    expect(describeItem(t, items[0])).toEqual({ title: 'CRATE · Pump crate', detail: '100 × 100 × 100 cm · 120 kg · Stop 2 · Harbour' });
    expect(legendText(t, { key: 'x', color: '#888' })).toBe('Others');
  });
});

describe('the goods', () => {
  test('stand under their stop, with where they were loaded and what else matters', () => {
    const text = words(goods());
    expect(text).toMatch(/Stop 1 Market Hall.*Cartons.*Ice cream.*Stop 2 Harbour.*Pump crate/);
    expect(text).toContain('Priority');
    expect(goods()).toContain('Hazard class 2.1');
    expect(text).toContain('Frozen 2.1 · UN1950');
    expect(text).toContain('Left out');
    expect(text).toContain('Ticked: 9 units · 310 kg · 9 m³');
  });
  test('a tab and a chosen bay narrow the list', () => {
    expect(words(goods({}, 'left'))).not.toContain('Pump crate');
    expect(words(goods({}, 'here'))).not.toContain('Ice cream');
    const bay = words(goods({ bay: 1 }));
    expect(bay).toContain('Only bay 1');
    expect(bay).toContain('Pump crate');
    expect(bay).not.toContain('Cartons');
  });
  test('before a run there is one tab and no column for the load', () => {
    const html = goods({}, 'left', false);
    expect(html).not.toContain('Loaded in');
    expect(html).not.toContain('Not loaded');
    expect(words(html)).toContain('Ready');
  });
  test('the table to edit has one line for each item and all its fields', () => {
    const html = draw(<GoodsTable t={t} f={loading()} own={false} onClose={nothing} />);
    expect(html.match(/<tbody>.*<\/tbody>/s)![0].match(/<tr/g)).toHaveLength(items.length);
    for (const name of ['On top (kg)', 'UN number', 'Rotation', 'Temperature', 'Customer']) expect(html).toContain(name);
    expect(draw(<GoodsTable t={t} f={loading()} own onClose={nothing} />).match(/<tbody>.*<\/tbody>/s)![0].match(/<tr/g)).toHaveLength(1);
  });
});

describe('moving boxes', () => {
  const panel = (patch: Parameters<typeof moving>[0], more: Partial<Loading> = {}) => draw(<MovePanel t={t} f={loading({ moving: moving({ on: true, loads: [[], []], ...patch }), ...more })} />);
  const failed = { result: result as Result, check: { passed: false, errors: [{ code: 'overlap', container: 1, item_id: 'CARTON' }, { code: 'payload_exceeded', container: 2 }, { code: 'brand_new' }] } };
  test('nothing can be kept before something was moved, while it is checked, or against a rule', () => {
    const keep = /<button type="button" class="btn dark" disabled=""[^>]*>Keep the changes/;
    expect(panel({})).toMatch(keep);
    expect(panel({ changed: true, checking: true })).toMatch(keep);
    expect(panel({ changed: true, check: failed as never })).toMatch(keep);
    expect(panel({ changed: true, check: { ...failed, check: { passed: true, errors: [] } } as never })).not.toMatch(keep);
  });
  test('broken rules are named with the container and the item', () => {
    expect(words(panel({ changed: true, check: failed as never }))).toMatch(/3 problems.*Container 1 · CARTON · overlaps another box Container 2 · payload exceeded breaks a rule/);
    expect(ruleText(t, { code: 'needs_reefer' } as never, new Map(), String)).toBe('chilled or frozen goods without a reefer');
  });
  test('weight in the wrong place is seen though it is no rule', () => {
    const f = loading();
    expect(words(panel({}, { here: f.drawn[1], number: 2 }))).toContain('Weight too far from the middle');
  });
  test('a picked box can go to every other container or to a new one, and goods outside can be put in', () => {
    const text = words(panel({ picked: 0, box: result.containers[0].placements[0], item: items[0], missing: [{ item: item('ICE'), quantity: 3 }] }));
    expect(text).toMatch(/Move to … Container 2 New container/);
    expect(text).toMatch(/Not loaded ICE 3 units · 100 × 100 × 100 cm/);
  });
});

describe('the windows', () => {
  test('cells to correct are listed with the column as the file names it', () => {
    const f = { explain: String } as Pick<Loading, 'explain'>;
    expect(troubleIn(t, f, new ImportError('rows_invalid', 'x', [{ sheet: 'Items', row: 4, field: 'length_cm', code: 'value_invalid' }]))).toMatchObject({ text: 'Correct these cells:', rows: [{ row: 4, field: 'length_cm' }] });
    expect(troubleIn(t, f, new ImportError('something_else', 'Something new.', [])).text).toBe('Something new.');
    expect(troubleIn(t, { explain: () => 'No connection' }, new Error('x')).text).toBe('The file could not be read. No connection');
  });
  test('a vehicle is usable only with every size and axle value', () => {
    expect(isWhole(truck)).toBe(true);
    expect(isWhole({ ...truck, width_cm: NaN })).toBe(false);
    expect(isWhole({ ...truck, axles: { ...truck.axles!, groups: [{ ...truck.axles!.groups[0], limit_kg: 0 }] } })).toBe(false);
    expect(measures(t, truck)).toBe('7.30 × 2.48 × 2.50 m');
    expect(frameOf(truck).left).toBeLessThan(-110);
  });
  test('a saved plan is saved again under a name of its own', () => {
    expect(draw(<SaveWindow t={t} f={loading({ saved: { name: 'Harbour tour', versionNumber: 2 } } as Partial<Loading>)} onClose={nothing} />)).toContain('value="Harbour tour (copy)"');
  });
  test('a notice can be closed, and a wrong one is red', () => {
    expect(draw(<Told t={t} notice={{ title: 'Saved', text: '', wrong: false } as never} onClose={nothing} />)).not.toContain('is-wrong');
    expect(draw(<Told t={t} notice={{ title: 'No', text: 'Why', wrong: true } as never} onClose={nothing} />)).toMatch(/is-wrong.*Why.*aria-label="Close"/s);
  });
});

describe('a vehicle from the side', () => {
  const trailer = { ...truck, id: 'trailer136', kind: 'trailer' as const, length_cm: 1362, height_cm: 270, axles: { kind: 'semi' as const, kingpin_cm: 160, steer_share: 0.16, groups: [['steer', -120], ['drive', 220], ['trailer', 930]].map(([key, position_cm]) => ({ key, position_cm, tare_kg: 5000, limit_kg: 9000 })) } } as typeof truck;
  const roofOf = (html: string) => { const [, x, road] = /<g transform="translate\((-?[\d.]+) ([\d.]+)\)"><path class="art-pane"/.exec(html)!; const highest = Math.min(...[...html.matchAll(/<path class="art-cab" d="([^"]+)"/g)].flatMap(([, d]) => [...d.matchAll(/[ V](-\d+(?:\.\d+)?)/g)].map((one) => Number(one[1])))); return { front: Number(x), top: Number(road) + highest }; };

  test('the load space is drawn to scale and the goods stand in it, with the wall cut away', () => {
    for (const vehicle of [own, truck, trailer]) {
      const empty = draw(<VehicleArt container={vehicle} />);
      const loaded = draw(<VehicleArt container={vehicle}><rect id="goods" /></VehicleArt>);
      const space = `<rect class="art-body" width="${vehicle.length_cm}" height="${vehicle.height_cm}"`;
      expect(empty).toContain(space);
      expect(loaded.indexOf('id="goods"')).toBeGreaterThan(loaded.indexOf(space));
      expect(empty).toMatch(/art-(rib|wave)/);
      expect(loaded).not.toMatch(/art-(rib|wave|buckle)/);
    }
  });
  test('the wheels stand where the axles are, three of them under a trailer', () => {
    const wheels = (container: typeof truck) => { const html = draw(<VehicleArt container={container} />); const [front, ...rest] = [...html.matchAll(/translate\((-?[\d.]+) -50\)/g)].map((one) => Number(one[1])).reverse(); return [front + roofOf(html).front, ...rest.reverse()]; };
    expect(wheels(truck)).toEqual([-110, 450]);
    expect(wheels(trailer)).toEqual([-120, 220, 799, 930, 1061]);
  });
  test('whatever size is typed in, nothing is cut off and no number is missing', () => {
    for (const vehicle of [own, truck, trailer]) for (const length_cm of [120, 400, 730.5, 2000]) for (const height_cm of [60, 180, 270, 600]) for (const reefer of [false, true]) {
      const container = { ...vehicle, length_cm, height_cm, reefer };
      const html = draw(<VehicleArt container={container} plain={reefer} />);
      expect(html).not.toMatch(/NaN|undefined|Infinity|="-\d+" height|width="-|height="-/);
      if (vehicle.kind === 'container') continue;
      const frame = frameOf(container);
      expect(roofOf(html).front).toBeGreaterThan(frame.left);
      expect(roofOf(html).top).toBeGreaterThan(frame.top);
      const lastWheel = Math.max(...[...html.matchAll(/translate\((-?[\d.]+) -50\)/g)].map((one) => Number(one[1])));
      expect(lastWheel + 50).toBeLessThan(frame.left + frame.width);
    }
  });
});
