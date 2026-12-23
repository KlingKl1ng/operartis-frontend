// The screens drawn once with a small plan, without a browser: they hold what they should, in every language.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import type { DeskState } from '../data/useDesk';
import type { OpenCase, PlanState } from '../data/usePlan';
import { BALANCED } from '../domain/goals';
import { breachCases, planningDates, scheduleOf, waitingRows } from '../domain/plan';
import type { Checked, Issue, JobStatus, Scenario } from '../domain/types';
import { translator } from '../i18n';
import { checked, desk, finding, link, linked, load, option, placed, savedRoster, scenario, state, t, troubled, version } from '../testing/example';
import { Beds, bedTicks, nightState } from './Beds';
import { CasePanel } from './CasePanel';
import { Changes } from './Changes';
import { DataWindow } from './data/DataWindow';
import { planLine } from './data/Library';
import { Desk } from './Desk';
import { caseLines, Plan } from './Plan';
import { ReportWindow } from './Report';
import { Rules } from './Rules';
import { Callouts, demandBlock, facts, runLine, RunRow, SaveWindow, Told } from './Run';
import { RunSentence, SetupPanel } from './Setup';
import { Closed, Start } from './Start';
import { Surgeons } from './Surgeons';
import { Totals } from './Totals';
import { Waiting } from './Waiting';
import { figuresOf, shortRule, signed, WhyWaiting } from './words';
import { DemandWindow, RosterWindow } from './Workforce';

vi.mock('react-dom', async (original) => ({ ...(await original() as object), createPortal: (node: unknown) => node }));

// The windows are put into the page's body; here they are drawn where they stand.
vi.stubGlobal('document', { body: null });

const nothing = () => undefined;
const draw = renderToStaticMarkup;
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/ ([,.:])/g, '$1').trim();
const LANGS = ['en', 'vi', 'de'] as const;
const raw = /\b(page|unit|count|setup|goal|run|callout|total|desk|case|move|short|waiting|changes|beds|surgeons|rules|cost|reason|breach|finding|issue|report|roster|demand|data|library|notice|settings)\.[a-z_]+\b|undefined|NaN|\[object|\{\w+\}/;

const sentence = (patch: Partial<PlanState> = {}, lang: typeof LANGS[number] = 'en') => words(draw(<RunSentence t={translator(lang)} f={state(patch)} open={null} onOpen={nothing} onData={nothing} />));
const line = (patch: Partial<PlanState> = {}, planned = true) => runLine(t, state(patch, planned));
const job = (patch: Partial<JobStatus>): JobStatus => ({ job_id: 'J1', status: 'processing', progress: 40, position: 0, error: null, ...patch });
const issue = (code: string, message: string, severity: Issue['severity'] = 'warning'): Issue => ({ severity, code, message, entity_type: null, entity_id: null, field: null, details: null });
const wrong = (...errors: Issue[]) => ({ valid: false, schema_version: '1.0', counts: {}, errors, warnings: [] });
const saved = { id: 'I', name: 'Spring', versionId: 'V', versionNumber: 3, snapshot: '' };
const options = [option('2027-03-01', 0, { current: true }), option('2027-03-02', -40, { blockers: ['surgeon_unavailable', 'room_time'] }), option('2027-03-03', 12), option('2027-03-04', -5)];
const moving: OpenCase = { id: 'C2', moving: true, options: { case_id: 'C2', held: false, placed: true, waiting_cost_change: 30, options } };
const at = (id: string): OpenCase => ({ id, moving: false, options: null });

describe('every screen, in every language', () => {
  test.each(LANGS)('%s: no text is missing and no figure is broken', (lang) => {
    const say = translator(lang);
    const f = state();
    const bad = state({ checked: troubled });
    const with_roster = state({ scenario: linked, newer: savedRoster('R2', '2027-02-24T08:00:00Z') });
    const list = { t: say, scenario, dark: false, onCase: nothing };
    const screens = [
      <Start t={say} onData={nothing} />, <Closed t={say} />, <RunRow t={say} f={f} onSaveAs={nothing} onStartOver={nothing} onDemand={nothing} />, <RunRow t={say} f={with_roster} onSaveAs={nothing} onStartOver={nothing} onDemand={nothing} />,
      <Totals t={say} checked={checked} given onSection={nothing} />, <Totals t={say} checked={troubled} given={false} onSection={nothing} />,
      ...(['period', 'given', 'people', 'goals'] as const).flatMap((part) => [f, with_roster].map((one) => <SetupPanel t={say} f={one} part={part} onReport={nothing} onRoster={nothing} onClose={nothing} />)),
      <Desk t={say} f={f} desk={desk()} dark={false} />, <Desk t={say} f={state({ open: moving })} desk={desk()} dark />, <Desk t={say} f={state({ open: at('C2'), checked: troubled })} desk={desk({ words: 'c2' })} dark={false} />, <Desk t={say} f={state({ checked: null }, false)} desk={desk()} dark={false} />,
      ...scenario.cases.map((item) => <CasePanel t={say} f={state({ open: at(item.id) })} dark={false} focus={false} />),
      <Waiting {...list} checked={checked} planned searched />, <Waiting {...list} checked={checked} planned={false} searched={false} />, <Changes t={say} f={bad} dark={false} onCase={nothing} />, <Changes t={say} f={state({}, false)} dark={false} onCase={nothing} />,
      <Beds t={say} scenario={scenario} checked={checked} />, <Surgeons t={say} scenario={scenario} checked={checked} />, <Surgeons t={say} scenario={linked} checked={checked} />, <Rules t={say} f={bad} onCase={nothing} />, <Rules t={say} f={state({}, false)} onCase={nothing} />, <Rules t={say} f={with_roster} onCase={nothing} />,
      <ReportWindow t={say} f={f} onClose={nothing} />, <RosterWindow t={say} f={with_roster} onClose={nothing} />, <DemandWindow t={say} f={with_roster} onClose={nothing} />, <SaveWindow t={say} f={f} onClose={nothing} />,
      <Callouts t={say} f={state({ checked: troubled, newer: with_roster.newer, check: { ...wrong(issue('no_sessions', 'x', 'error')), warnings: [issue('already_late', 'Case C1 was due on 2027-02-20, before the plan starts.')] } })} onSection={nothing} />,
      ...(['own', 'saved', 'sample'] as const).map((view) => <DataWindow t={say} f={f} view={view} file={null} onClose={nothing} />),
    ];
    screens.forEach((screen, index) => expect(words(draw(screen)), `screen ${index}`).not.toMatch(raw));
    expect(sentence({}, lang)).not.toMatch(raw);
  });
});

describe('the sentence and the line under it', () => {
  test('says what is planned where, for how long, and what stays', () => {
    expect(sentence()).toBe('For Lakeside theatres, place 4 cases in 1 room with 2 surgeons from 1 March 2027 for 1 week. Dates in the first 2 days stay, and every goal has its usual weight.');
    expect(sentence({ saved })).toMatch(/^For Spring,/);
    expect(sentence({ scenario: { ...scenario, days: 10, goals: { ...BALANCED, late_day: 1 }, planning: { ...scenario.planning, freeze_days: 0 } } })).toMatch(/for 10 days\. Every given date may move, and your own weights decide\.$/);
    expect(sentence({ scenario: { ...scenario, cases: scenario.cases.map((item) => ({ ...item, planned: null, locked: false })) } })).toMatch(/No date is given yet/);
  });
  test('German bends rooms and surgeons as the sentence needs them', () => {
    const several = { ...scenario, rooms: [scenario.rooms[0], { ...scenario.rooms[0], id: 'R2' }] };
    expect(sentence({ scenario: several }, 'de')).toMatch(/2 Sälen .*2 Operateuren/);
  });
  test('tells the dates given, the roster and whether the input is saved', () => {
    expect(facts(t, state())).toBe('Mon 1 Mar to Sun 7 Mar · 2 dates given · 1 locked · Not saved');
    expect(facts(t, state({ scenario: linked }))).toContain('Roster: Theatres');
    expect(facts(t, state({ saved, dirty: true }))).toMatch(/Version 3, with unsaved changes$/);
    expect(facts(t, state({ saved }))).toMatch(/Version 3, plan not saved$/);
    expect(facts(t, state({ saved, check: wrong(issue('a', 'b')) }))).toMatch(/Saved, version 3$/);
  });
});

describe('how a run stands', () => {
  test('counts the runs before this one; the server counts this one too', () => {
    const waiting = (position: number) => line({ busy: true, run: { jobId: 'J1', job: job({ status: 'queued', position }), stopping: false } }).text;
    expect(waiting(1)).toBe(t('run.waiting'));
    expect(waiting(2)).toBe('Waiting: 1 run ahead');
    expect(waiting(4)).toBe('Waiting: 3 runs ahead');
    expect(line({ busy: true, run: { jobId: null, job: null, stopping: false } }).text).toBe(t('run.waiting'));
  });
  test('says how far it is, and what the plan holds', () => {
    expect(line({ busy: true, run: { jobId: 'J1', job: job({}), stopping: false } })).toEqual({ tone: 'work', text: 'Planning… 40%' });
    expect(line()).toEqual({ tone: 'plain', text: '2 of 4 cases have a date; the others wait. No rule broken. Found in 3.2 seconds.' });
    expect(line({ seconds: null }).text).not.toMatch(/Found/);
    expect(line({ checked: troubled })).toEqual({ tone: 'wrong', text: t('run.broken_one') });
    expect(line({ outdated: true }).text).toBe(t('run.changed'));
    expect(line({}, false).text).toMatch(/2 dates already given/);
    expect(line({ check: wrong(issue('a', 'b'), issue('c', 'd')) })).toMatchObject({ tone: 'wrong', text: expect.stringContaining('2') });
  });
  test('nothing starts while the input has an error or a run is on its way', () => {
    const start = (patch: Partial<PlanState>) => draw(<RunRow t={t} f={state(patch)} onSaveAs={nothing} onStartOver={nothing} onDemand={nothing} />).match(/<button[^>]*class="btn dark"[^>]*>/)![0];
    expect(start({})).not.toMatch(/disabled/);
    expect(start({ busy: true, run: { jobId: 'J1', job: job({}), stopping: false } })).toMatch(/disabled/);
    expect(start({ check: wrong(issue('a', 'b')) })).toMatch(/disabled/);
  });
  test('a plan is exported as the server last judged it, the input whenever it is right', () => {
    const off = (patch: Partial<PlanState>) => [...draw(<RunRow t={t} f={state(patch)} onSaveAs={nothing} onStartOver={nothing} onDemand={nothing} />).matchAll(/<button([^>]*)>(Export[^<]*)</g)].filter(([, attributes]) => attributes.includes('disabled')).map(([, , name]) => name);
    expect(off({})).toEqual([]);
    expect(off({ settled: false })).toEqual(['Export plan (Excel)', 'Export plan (JSON)']);
    expect(off({ settled: false, check: wrong(issue('a', 'b')) })).toHaveLength(3);
  });
  test('the demand for theatre staff needs a team and a plan for the input as it is', () => {
    expect(demandBlock(state())).toBe('demand.needs_team');
    expect(demandBlock(state({ scenario: linked }))).toBeNull();
    expect(demandBlock(state({ scenario: linked, outdated: true }))).toBe('demand.needs_plan');
    expect(demandBlock(state({ scenario: linked }, false))).toBe('demand.needs_plan');
  });
});

describe('the figures', () => {
  test('what has to be looked at leads to where it stands', () => {
    const shown = draw(<Totals t={t} checked={checked} given onSection={nothing} />);
    expect(shown.match(/<button/g)).toHaveLength(2);
    expect(words(shown)).toMatch(/Cases scheduled 2 of 4 Waiting 2 50% of the list .*Planned overtime 12 min in 1 session/);
    // Before any patient knows a date, none can change.
    expect(words(draw(<Totals t={t} checked={checked} given={false} onSection={nothing} />))).toMatch(/– No dates given yet$/);
  });
  test('a difference carries its sign, a finding its figures', () => {
    expect([12, -5, 0.3, -0.3].map((value) => signed(t, value))).toEqual(['+12', '−5', '±0', '±0']);
    expect(figuresOf(t, finding({ code: 'room_time', details: { needed: 510, available: 480 } }))).toMatch(/510.*480/);
    expect(figuresOf(t, finding({ code: 'room_time', details: { needed: 510 } }))).toBeNull();
    expect(figuresOf(t, finding({ code: 'locked_case_moved' }))).toBeNull();
  });
  test('a saved plan says how many cases it holds', () => {
    expect(planLine(t, version())).toEqual({ wrong: false, text: expect.stringMatching(/2.*4.* · .*1/) });
    expect(planLine(t, version({ latest_plan: null }))).toEqual({ wrong: false, text: t('library.no_plan') });
    const broken = version(); broken.latest_plan!.summary = { ...broken.latest_plan!.summary, valid: false, breaches: 2 };
    expect(planLine(t, broken)).toMatchObject({ wrong: true });
  });
});

describe('the plan', () => {
  const plan = (patch: { checked?: Checked; scenario?: Scenario; open?: OpenCase | null; lit?: Set<string> | null; planned?: boolean } = {}) => {
    const now = patch.checked ?? checked;
    return draw(<Plan t={t} scenario={patch.scenario ?? scenario} dates={planningDates(scenario)} schedule={scheduleOf(now)} breaches={breachCases(now)} lit={patch.lit ?? null} open={patch.open ?? null} dark={false} asked={{ id: null, at: 0 }} live onCase={nothing} onPlace={nothing} />);
  };
  const block = (html: string, id: string) => html.match(new RegExp(`<button[^>]*data-case="${id}".*?</button>`))![0];
  test('each case stands in its session and says what one has to know about it', () => {
    const shown = plan();
    expect(shown.match(/data-case="/g)).toHaveLength(2);
    expect(block(shown, 'C1')).toMatch(/aria-label="Case C1, HIP, Dr\. One, 90 min · Soon, Date kept"/);
    expect(caseLines(t, scenario, placed('C4', '2027-03-04', { late: true, moved: 'day' }), true)).toEqual(['HIP', 'Dr. One', '90 min · Soon', t('desk.broken'), t('desk.late'), t('desk.moved')]);
    // Days without a session are shut, the first two are frozen.
    expect(shown.match(/<td class="[^"]*is-shut/g)).toHaveLength(4);
    expect(shown.match(/<th scope="col" class="[^"]*is-frozen/g)).toHaveLength(2);
  });
  test('a session over its time never reads as full', () => {
    const slightly: Checked = { ...checked, verification: { ...checked.verification, sessions: [load('2027-03-01', { cases: 1, case_minutes: 90, load_minutes: 481, overtime_minutes: 1 })] } };
    expect(words(plan({ checked: slightly }))).toMatch(/101%/);
    expect(words(plan({ checked: slightly }))).not.toMatch(/\b100%/);
  });
  test('a broken rule marks its cases, a filter dims the others', () => {
    expect(block(plan({ checked: troubled }), 'C2')).toMatch(/is-broken/);
    expect(block(plan({ checked: troubled }), 'C1')).not.toMatch(/is-broken/);
    const lit = plan({ lit: new Set(['C1']) });
    expect(block(lit, 'C2')).toMatch(/is-dim/);
    expect(block(lit, 'C1')).not.toMatch(/is-dim/);
  });
  test('while a case is moved every session answers for itself', () => {
    const everyDay: Checked = { ...checked, verification: { ...checked.verification, sessions: options.map((one) => load(one.date)) } };
    const shown = plan({ open: moving, checked: everyDay });
    expect(shown.match(/data-place="/g)).toHaveLength(2);
    expect(shown.match(/is-best/g)).toHaveLength(1);
    expect(shown).toMatch(/data-place="2027-03-04\|R1\|DAY"[^>]*is-best/);
    expect(words(shown)).toContain(`${shortRule(t, 'surgeon_unavailable')} +1`);
    expect(words(shown)).toContain(t('move.now'));
    // The cases cannot be chosen meanwhile.
    expect(block(shown, 'C1')).toMatch(/aria-disabled="true"/);
  });
  test('a name in the input is text, not markup', () => {
    const odd: Scenario = { ...scenario, rooms: [{ ...scenario.rooms[0], name: '<img src=x onerror=alert(1)>' }], surgeons: scenario.surgeons.map((one) => ({ ...one, name: '<img src=x>' })) };
    expect(plan({ scenario: odd })).not.toContain('<img');
    expect(draw(<Rules t={t} f={state({ scenario: odd, checked: troubled })} onCase={nothing} />)).not.toContain('<img');
  });
  test('the filters say how many cases they leave', () => {
    const hits = (patch: Partial<DeskState>) => words(draw(<Desk t={t} f={state()} desk={desk(patch)} dark={false} />).match(/<p class="note" role="status">.*?<\/p>/)![0]);
    expect(hits({})).toBe('');
    expect(hits({ words: 'C1' })).toBe(t('desk.hits_one'));
    expect(hits({ surgeon: 'S1' })).toBe('2 cases in the plan match');
    expect(hits({ surgeon: 'S2' })).toBe(t('desk.hits_none'));
  });
});

describe('one case', () => {
  const panel = (id: string, patch: Partial<PlanState> = {}) => draw(<CasePanel t={t} f={state({ open: at(id), ...patch })} dark={false} focus={false} />);
  const off = (html: string) => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].filter(([, attributes]) => attributes.includes('disabled=""')).map(([, , name]) => words(name));
  test('a locked date stays until it is unlocked', () => {
    expect(off(panel('C1'))).toEqual(['Move', 'Take off the plan']);
    expect(words(panel('C1'))).toContain(t('case.held_locked'));
    expect(words(panel('C1'))).toContain('Unlock');
    expect(off(panel('C2'))).toEqual([]);
  });
  test('names the rule it breaks where it is', () => {
    expect(words(panel('C2', { checked: troubled }))).toContain(t('breach.surgeon_unavailable'));
    expect(words(panel('C2'))).not.toContain(t('breach.surgeon_unavailable'));
  });
  test('a case that waits can be placed, and one without a place says why', () => {
    expect(words(panel('C3'))).toMatch(/On the waiting list.*Room time|On the waiting list.*5/);
    expect(words(panel('C3'))).toContain(t('case.place'));
    expect(words(panel('C4'))).toContain(t('waiting.no_session'));
  });
  test('the open sessions come with the best one first', () => {
    const shown = words(panel('C2', { open: moving }));
    expect(shown).toContain('2 sessions are open for it');
    expect(shown.indexOf('−5')).toBeLessThan(shown.indexOf('+12'));
    expect(shown).not.toContain('−40');
    expect(words(panel('C2', { open: { ...moving, options: { ...moving.options!, options: options.slice(0, 2) } } }))).toContain(t('move.none'));
    expect(words(panel('C2', { open: { ...moving, options: null } }))).toContain(t('move.loading'));
  });
});

describe('the lists', () => {
  test('a waiting case says what the search weighed, and claims nothing after a change by hand', () => {
    const row = { ...waitingRows(scenario, checked)[1], free: 2 };
    const why = (searched: boolean, free = 2) => words(draw(<WhyWaiting t={t} row={{ ...row, free }} planned searched={searched} />));
    expect(why(true)).toBe('Fits 2 sessions, but placing it there costs more than waiting');
    expect(why(false)).toBe('Fits 2 sessions as the plan stands');
    expect(why(false, 0)).toMatch(/5.*2/);
    expect(words(draw(<WhyWaiting t={t} row={row} planned={false} searched={false} />))).toBe(t('waiting.not_planned'));
  });
  test('the most urgent case waits at the top', () => {
    const shown = words(draw(<Waiting t={t} scenario={scenario} checked={checked} planned searched dark={false} onCase={nothing} />));
    expect(shown).toMatch(/^2 cases wait/);
    expect(shown.indexOf('C4')).toBeLessThan(shown.indexOf('C3'));
  });
  test('a change shows both dates and the rule behind it; a first date stands apart', () => {
    const shown = words(draw(<Changes t={t} f={state({ checked: troubled })} dark={false} onCase={nothing} />));
    expect(shown).toMatch(/Changed dates \(2\).*First dates \(1\)/);
    expect(shown).toMatch(/C2 Other day Mon 1 Mar Theatre 1 Wed 3 Mar Theatre 1 \+2/);
    expect(shown).toMatch(/C4 Lost its date .*Waiting list –.*Better plan overall/);
    expect(shown).not.toMatch(/C1/);
  });
  test('a night is judged by its free beds and by the target of the ward', () => {
    expect(checked.verification.beds.map((day) => nightState(day, scenario))).toEqual(['icu_full', 'above', null]);
    expect(nightState({ date: '2027-03-01', icu_used: 3, icu_free: 2, ward_used: 0, ward_free: 10 }, scenario)).toBe('over');
    expect(bedTicks(3)).toEqual([0, 1, 2, 3]);
    expect(bedTicks(47).at(-1)).toBeGreaterThanOrEqual(47);
    const shown = words(draw(<Beds t={t} scenario={scenario} checked={checked} />));
    expect(shown).toMatch(/Mon 1 Mar 2 2 8 10 8/);
    expect(shown).toMatch(/Wed 3 Mar 1 – 30 – –/);
  });
  test('surgeons show their hours, a day at the limit and two rooms at once', () => {
    const shown = draw(<Surgeons t={t} scenario={scenario} checked={checked} />);
    expect(shown).toMatch(/is-full"[^>]*title="360 of 360 minutes"/);
    expect(shown).toMatch(/title="90 of 360 minutes\. Two rooms at the same time"/);
    expect(words(shown)).toMatch(/6\.0/);
    expect(words(draw(<Surgeons t={t} scenario={linked} checked={checked} />))).toContain(t('surgeons.not_in_roster'));
  });
  test('the rules say what holds, what is broken and which dates could not be kept', () => {
    const shown = words(draw(<Rules t={t} f={state({ checked: troubled })} onCase={nothing} />));
    expect(shown).toContain(t('rules.broken_one'));
    expect(shown).toContain(t('rules.released'));
    expect(shown).toMatch(/Wed 3 Mar · Dr\. One/);
    expect(words(draw(<Rules t={t} f={state()} onCase={nothing} />))).toContain(t('rules.valid'));
    expect(words(draw(<Rules t={t} f={state({}, false)} onCase={nothing} />))).toContain(t('rules.before'));
  });
});

describe('what stands above the plan', () => {
  const told = (patch: Partial<PlanState>, planned = true) => words(draw(<Callouts t={t} f={state(patch, planned)} onSection={nothing} />));
  test('dates patients have to hear about, and the way to mark them as given', () => {
    expect(told({ checked: troubled })).toMatch(/breaks one rule.*2 given dates are different in this plan\. 1 case has a date that is not given yet\..*Mark as given/);
    expect(told({ checked: troubled }, false)).toBe('');
    expect(draw(<Callouts t={t} f={state({ checked: troubled, settled: false })} onSection={nothing} />)).toMatch(/disabled="">Mark as given/);
  });
  test('an error comes with its name and its day in words', () => {
    expect(told({ check: wrong(issue('no_sessions', 'No room is open between 2027-03-01 and 2027-03-07. Check the room calendar, the closures and the public holidays.', 'error')) })).toMatch(new RegExp(`${t('issue.no_sessions')}\\. No room is open between 1 March 2027 and 7 March 2027`));
  });
  test('a newer roster can be taken over', () => {
    expect(told({ scenario: linked, newer: savedRoster('R2', '2027-02-24T08:00:00Z') })).toMatch(/version 2.*Use the new roster/);
  });
});

describe('the windows', () => {
  test('changes that were reported can be taken back', () => {
    const shown = words(draw(<ReportWindow t={t} f={state({ scenario: { ...scenario, closures: [{ room_id: null, start: '2027-03-05', end: '2027-03-06' }] } })} onClose={nothing} />));
    expect(shown).toMatch(/Tue 2 Mar/);
    expect(shown).toMatch(/Fri 5 Mar to Sat 6 Mar/);
  });
  test('the roster window speaks about what there is', () => {
    const shown = (patch: Partial<PlanState>) => words(draw(<RosterWindow t={t} f={state(patch)} onClose={nothing} />));
    expect(shown({ rosters: { workforce_open: false, rosters: [] } })).toContain(t('roster.closed'));
    expect(shown({ rosters: { workforce_open: true, rosters: [] } })).toContain(t('roster.none'));
    expect(shown({ rosters: null })).toContain(t('roster.loading'));
    expect(shown({ rosters: null, rostersFailed: true })).toContain(t('notice.connection'));
    expect(shown({ scenario: linked, rosters: { workforce_open: true, rosters: [savedRoster(link.roster_id, link.saved_at)] } })).toMatch(/Theatres · In use.*Remove roster/);
  });
  test('a notice is read out and can be closed', () => {
    const shown = draw(<Told t={t} notice={{ kind: 'tell', title: 'Saved', text: 'With its plan.' }} onClose={nothing} />);
    expect(shown).toMatch(/role="status"/);
    expect(shown).toMatch(/aria-label="Close"/);
  });
});
