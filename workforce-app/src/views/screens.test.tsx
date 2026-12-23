// The screens drawn once with a small roster, without a browser: they hold what they should, in every language.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import type { RosterState } from '../data/useRoster';
import { coverShown, gridOf } from '../domain/roster';
import type { Issue, JobStatus, Result, Scenario } from '../domain/types';
import { translator } from '../i18n';
import { answer, dates, desk, result, ruleSets, scenario, solved, state, t, version } from '../testing/example';
import { AbsenceWindow, Changes } from './Absence';
import { CellPanel } from './CellPanel';
import { DataWindow } from './data/DataWindow';
import { rosterLine } from './data/Library';
import { Day } from './Day';
import { Desk } from './Desk';
import { Fairness } from './Fairness';
import { Open } from './Open';
import { cellLines, Roster } from './Roster';
import { Rotation } from './Rotation';
import { Rules, ruleValue } from './Rules';
import { Callouts, facts, runLine, RunRow, SaveWindow, Told } from './Run';
import { RunSentence, SetupPanel } from './Setup';
import { Closed, Start } from './Start';
import { Totals } from './Totals';

vi.mock('react-dom', async (original) => ({ ...(await original() as object), createPortal: (node: unknown) => node }));

// The windows are put into the page's body; here they are drawn where they stand.
vi.stubGlobal('document', { body: null });

const nothing = () => undefined;
const draw = renderToStaticMarkup;
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ').replace(/&quot;/g, '"').replace(/ ([,.:])/g, '$1').trim();
const LANGS = ['en', 'vi', 'de'] as const;
const raw = /\b(page|count|run|setup|total|desk|day|fair|goal|wish|cell|reason|open|rotation|rules?|basis|breach|issue|sample|data|library|notice|callout|settings|absence|changes|start|unit)\.[a-z_]+\b|undefined|NaN|\[object|\{\w+\}/;

const sentence = (patch: Partial<RosterState> = {}, lang: typeof LANGS[number] = 'en') => words(draw(<RunSentence t={translator(lang)} f={state(patch)} open={null} onOpen={nothing} onData={nothing} />));
const line = (patch: Partial<RosterState> = {}, planned = true) => runLine(t, state(patch, planned));
const job = (patch: Partial<JobStatus>): JobStatus => ({ job_id: 'J1', status: 'processing', progress: 40, position: 0, error: null, warnings: [], ...patch });
const good: Result = { ...result, status: 'complete', gaps: [], verification: { ...result.verification, legal: true, breaches: [], open_points: [], missing_staff: 0, coverage: result.verification.coverage.map((one) => ({ ...one, planned: 2 })) } };
const issue = (code: string, message: string): Issue => ({ severity: 'warning', code, message, entity_type: null, entity_id: null, field: null, details: null });
const openCell = { staffId: 'P1', date: '2027-03-02', answer, trouble: null };

describe('every screen, in every language', () => {
  test.each(LANGS)('%s: no text is missing and no figure is broken', (lang) => {
    const say = translator(lang);
    const f = state();
    const screens = [
      <Start t={say} onData={nothing} />, <Closed t={say} />, <RunRow t={say} f={f} onSaveAs={nothing} onStartOver={nothing} />, <Totals t={say} result={result} onSection={nothing} />,
      ...(['period', 'wards', 'rules', 'goals'] as const).map((part) => <SetupPanel t={say} f={f} part={part} onRules={nothing} onClose={nothing} />),
      <Desk t={say} f={f} desk={desk()} dark={false} onAbsence={nothing} />, <Desk t={say} f={state({ cell: openCell })} desk={desk()} dark onAbsence={nothing} />, <Desk t={say} f={state({}, false)} desk={desk()} dark={false} onAbsence={nothing} />,
      <Day t={say} scenario={scenario} result={result} dark={false} desk={desk()} />, <Open t={say} scenario={scenario} result={result} onDay={nothing} />, <Fairness t={say} scenario={scenario} result={result} onPerson={nothing} />,
      <Rotation t={say} scenario={scenario} result={result} dark={false} onPerson={nothing} />, <Rules t={say} scenario={scenario} result={result} ruleSets={ruleSets} onPerson={nothing} />,
      <AbsenceWindow t={say} f={f} roster={f.roster!} person="P1" onClose={nothing} />, <Changes t={say} roster={f.roster!} dark={false} onPerson={nothing} onClose={nothing} />, <SaveWindow t={say} f={f} onClose={nothing} />,
      <CellPanel t={say} f={state({ cell: openCell })} dark={false} focus={false} />, <Callouts t={say} f={state({ check: { valid: false, schema_version: '', counts: {}, errors: [issue('period', 'Period: too long')], warnings: [issue('no_previous_roster', 'x')] } })} onSection={nothing} />,
      ...(['own', 'saved', 'sample'] as const).map((view) => <DataWindow t={say} f={f} view={view} file={null} onClose={nothing} />),
    ];
    for (const screen of screens) expect(words(draw(screen))).not.toMatch(raw);
    expect(sentence({}, lang)).not.toMatch(raw);
  });
});

describe('the sentence and the line under it', () => {
  test('says who is planned where, for how long and by which rules', () => {
    expect(sentence()).toMatch(/^For Lakeside clinic, .*4 people.*2 wards.*1 March 2027.*1 week.*\.$/);
    expect(sentence({ scenario: { ...scenario, days: 10 } })).toMatch(/10 days/);
    expect(sentence({ saved: { id: 'I', name: 'Spring', versionId: 'V', versionNumber: 1, snapshot: '' } })).toMatch(/^For Spring,/);
  });
  test('one ward is not something to choose', () => {
    const one = { ...scenario, wards: scenario.wards.slice(0, 1) };
    expect(draw(<RunSentence t={t} f={state({ scenario: one, effective: one })} open={null} onOpen={nothing} onData={nothing} />)).not.toMatch(/<button[^>]*>[^<]*1 ward/);
  });
  test('tells whether the input is saved', () => {
    const saved = { id: 'I', name: 'Spring', versionId: 'V', versionNumber: 3, snapshot: '' };
    expect(facts(t, state())).toMatch(/3 shifts · Not saved$/);
    expect(facts(t, state({ saved }))).toMatch(/3$/);
    expect(facts(t, state({ saved, dirty: true }))).not.toBe(facts(t, state({ saved })));
  });
});

describe('how a run stands', () => {
  test('counts the runs before this one; the server counts this one too', () => {
    const waiting = (position: number) => line({ busy: true, run: { jobId: 'J1', job: job({ status: 'queued', position }), repair: false, stopping: false } }).text;
    expect(waiting(1)).toBe(line({ busy: true, run: { jobId: null, job: null, repair: false, stopping: false } }).text);
    expect(waiting(2)).toMatch(/\bone\b|\b1\b/i);
    expect(waiting(4)).toMatch(/\b3\b/);
  });
  test('says how far it is, and tells planning from repairing', () => {
    const run = (repair: boolean) => line({ busy: true, run: { jobId: 'J1', job: job({}), repair, stopping: false } });
    expect(run(false)).toMatchObject({ tone: 'work', text: expect.stringContaining('40%') });
    expect(run(true).text).not.toBe(run(false).text);
  });
  test('names what is missing and what is broken', () => {
    expect(line().tone).toBe('wrong');
    expect(line({ roster: solved({ result: good }) })).toMatchObject({ tone: 'plain', text: expect.stringContaining('8 shifts') });
    expect(line({ check: { valid: false, schema_version: '', counts: {}, errors: [issue('a', 'b'), issue('c', 'd')], warnings: [] } }).text).toMatch(/2/);
  });
  test('nothing starts while the input has an error or a run is on its way', () => {
    const start = (patch: Partial<RosterState>) => draw(<RunRow t={t} f={state(patch)} onSaveAs={nothing} onStartOver={nothing} />).match(/<button[^>]*class="btn dark"[^>]*>/)![0];
    expect(start({})).not.toMatch(/disabled/);
    expect(start({ busy: true, run: { jobId: 'J1', job: job({}), repair: false, stopping: false } })).toMatch(/disabled/);
    expect(start({ check: { valid: false, schema_version: '', counts: {}, errors: [issue('a', 'b')], warnings: [] } })).toMatch(/disabled/);
  });
  test('a roster can be exported, an input without one cannot', () => {
    expect(words(draw(<RunRow t={t} f={state()} onSaveAs={nothing} onStartOver={nothing} />))).toMatch(/Excel.*JSON/);
    expect(words(draw(<RunRow t={t} f={state({}, false)} onSaveAs={nothing} onStartOver={nothing} />))).not.toMatch(/Excel/);
  });
});

describe('the figures', () => {
  test('never read as full while somebody is missing', () => {
    expect(coverShown(99.97, 1)).toBe(99.9);
    expect(coverShown(97.14, 2)).toBe(97.1);
    expect(coverShown(100, 0)).toBe(100);
    expect(rosterLine(t, version()).text).toMatch(/99\.9%/);
    expect(rosterLine(t, version()).text).toMatch(/1 ward/);
    expect(rosterLine(t, version({ latest_roster: null })).wrong).toBe(false);
  });
  test('what has to be put right leads to where it stands', () => {
    const shown = draw(<Totals t={t} result={result} onSection={nothing} />);
    expect(shown.match(/<button/g)).toHaveLength(2);
    expect(words(shown)).toMatch(/13 of 14/);
    expect(draw(<Totals t={t} result={good} onSection={nothing} />)).not.toMatch(/<button/);
  });
});

describe('the roster', () => {
  const grid = gridOf(scenario, result);
  const lines = (id: string, date: string) => { const person = scenario.staff.find((one) => one.id === id)!; return cellLines(t, scenario, person, date, grid.cell(person, date), true); };
  test('a day tells its shift, its wish, its lock and what moved', () => {
    expect(lines('P1', '2027-03-01').join(' ')).toMatch(/Early 06:00–14:00 Surgery Nurse .*locked/i);
    expect(lines('P1', '2027-03-02').join(' ')).toMatch(/granted|met/i);
    expect(lines('P1', '2027-03-03').join(' ')).toMatch(/Intensive care/);
    expect(lines('P1', '2027-03-03')).toContain(t('cell.holiday'));
    expect(lines('P1', '2027-03-03')).toContain(t('cell.moved'));
    expect(lines('P3', '2027-03-04')).toContain(t('cell.broken'));
    expect(lines('P4', '2027-03-05')[0]).toBe(t('cell.absent'));
    expect(lines('P3', '2027-03-07')).toContain(t('cell.locked_off'));
  });
  test('shows everybody, a person without a name by their id, and a cell for each day', () => {
    const shown = draw(<Roster t={t} scenario={scenario} result={result} dark={false} desk={desk()} cell={null} onCell={nothing} />);
    for (const name of ['Ada Arndt', 'Bo Berg', 'Cem Celik', 'P4']) expect(shown).toContain(name);
    expect(shown.match(/data-p="P1"/g)!.length).toBeGreaterThanOrEqual(dates.length);
  });
  test('the search and the lists above it leave out the others', () => {
    const shown = (patch: Parameters<typeof desk>[0]) => draw(<Roster t={t} scenario={scenario} result={result} dark={false} desk={desk(patch)} cell={null} onCell={nothing} />);
    expect(shown({ words: 'ada' })).not.toContain('Bo Berg');
    expect(shown({ ward: 'B' })).toContain('Cem Celik');
    expect(shown({ ward: 'B' })).not.toContain('Bo Berg');
  });
  test('a name in the input is text, not markup', () => {
    const odd: Scenario = { ...scenario, staff: scenario.staff.map((one, index) => (index ? one : { ...one, name: '<img src=x onerror=alert(1)>' })) };
    expect(draw(<Roster t={t} scenario={odd} result={result} dark={false} desk={desk()} cell={null} onCell={nothing} />)).not.toContain('<img');
  });
});

describe('one day of one person', () => {
  const panel = (patch: Partial<RosterState> = {}) => draw(<CellPanel t={t} f={state({ cell: openCell, ...patch })} dark={false} focus={false} />);
  test('allowed choices first, then the others with the rule they break', () => {
    const shown = words(panel());
    expect(shown.indexOf(t('cell.allowed'))).toBeLessThan(shown.indexOf(t('cell.blocked')));
    expect(shown.slice(shown.indexOf(t('cell.blocked')))).toMatch(/8.*11|11.*8/);
  });
  test('a locked day cannot be changed before it is unlocked', () => {
    const buttons = (html: string) => (html.match(/<ul class="choices">.*<\/ul>/s)![0].match(/<button[^>]*>/g) ?? []);
    expect(buttons(panel()).every((one) => !/disabled/.test(one))).toBe(true);
    const locked = buttons(panel({ cell: { ...openCell, answer: { ...answer, locked: true } } }));
    expect(locked.length).toBeGreaterThan(0);
    expect(locked.every((one) => /disabled/.test(one))).toBe(true);
  });
});

describe('a single day', () => {
  test('whoever is on a break is on duty; only a place without anybody is missing', () => {
    const missing = (roster: Result) => draw(<Day t={t} scenario={scenario} result={roster} dark={false} desk={desk()} />).includes('day-miss');
    // Both have their break at different times: one is left at work, as many as are needed.
    expect(missing(result)).toBe(false);
    // Both at the same time: nobody covers the break, but nobody is missing from the shift.
    expect(missing({ ...result, assignments: result.assignments.map((one) => (one.break_starts ? { ...one, break_starts: [180] } : one)) })).toBe(false);
    const more = { ...result, verification: { ...result.verification, coverage: result.verification.coverage.map((one) => ({ ...one, minimum: 3 })) } };
    expect(missing(more)).toBe(true);
  });
  test('shows the people at work with their times', () => {
    const shown = words(draw(<Day t={t} scenario={scenario} result={result} dark={false} desk={desk()} />));
    expect(shown).toMatch(/Ada Arndt/);
    expect(shown).not.toMatch(/Cem Celik/);
  });
});

describe('the lists', () => {
  test('an open place says why nobody could take it', () => {
    const shown = words(draw(<Open t={t} scenario={scenario} result={result} onDay={nothing} />));
    expect(shown).toContain(t('reason.not_allowed', { count: '2' }));
    expect(shown).not.toContain(t('reason.absent', { count: '0' }));
    expect(shown).toMatch(/09:00–09:30/);
  });
  test('rules are written with their unit, their source and where it is kept', () => {
    const values = ruleSets[0].values;
    expect(Object.keys(values).map((name) => ruleValue(t, name, values[name]))).toEqual(['11 h', '6', 'over 6 h: 30 min', 'No', 'No limit', '23:00', '14 days']);
    const shown = draw(<Rules t={t} scenario={scenario} result={result} ruleSets={ruleSets} onPerson={nothing} />);
    expect(shown).toMatch(/href="https:\/\/www\.gesetze-im-internet\.de\/arbzg\/__5\.html"[^>]*rel="[^"]*noopener/);
    expect(words(shown)).toMatch(/ArbZG § 5/);
  });
  test('a repair names each day it changed', () => {
    const shown = words(draw(<Changes t={t} roster={solved()} dark={false} onPerson={nothing} onClose={nothing} />));
    expect(shown).toMatch(/P4/);
    expect(shown).toMatch(/Ada Arndt/);
  });
});

test('a notice is read out and can be closed', () => {
  const shown = draw(<Told t={t} notice={{ kind: 'tell', title: 'Saved', text: 'With its roster.' }} onClose={nothing} />);
  expect(shown).toMatch(/role="status"/);
  expect(shown).toMatch(/aria-label="Close"/);
});
