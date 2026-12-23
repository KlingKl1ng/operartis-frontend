import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ago, announcement, apiKey, browser, member, notice, overview, owner, run, runs, statistics } from '../testing/example';
import { apis, changesOf, convertGuide, isNew, markSeen, placeId } from './apis';
import { restOf, topOf } from './chart';
import { countKeys, keyOf, keyState } from './keys';
import { findLanguages, languageName, languages } from './languages';
import { accessChange, addressIn, entries, eventOf, firstWords, focusOf, NOTICE_EVENTS } from './notices';
import { completion, initials, invitableRoles, isEnding, languagesOf, mayChange, maySetSession, rolesFor } from './people';
import { at, readRoute, SECTIONS, writeRoute } from './route';
import { countStates, duration, isGoing, period, stateOf } from './runs';
import { nextOrder, sorted } from './sort';
import { isZone, keepZone, offsetOf, sameClock, savedZone, timeOf, todaysName, zoneGroups, zoneQuestion } from './time';
import { byUse, TOOLS, usageOf } from './tools';

const { window, localStorage } = browser();
beforeEach(() => { localStorage.clear(); vi.stubGlobal('window', window); vi.stubGlobal('localStorage', localStorage); });

describe('the address after the #', () => {
  test('every section can be opened by its name, and anything else opens the overview', () => {
    for (const section of SECTIONS) expect(readRoute(`#${section}`).section).toBe(section);
    for (const hash of ['', '#', '#nowhere', '#Overview', '#constructor']) expect(readRoute(hash)).toEqual(at('overview'));
  });
  test('links in e-mails, messages, tools and guides keep working', () => {
    expect(readRoute('#activity')).toEqual(at('notifications'));
    expect(readRoute('#notifications?filter=system')).toEqual(at('notifications', { filter: 'system' }));
    expect(readRoute('#notifications?filter=nonsense').filter).toBe('all');
    expect(readRoute('#notifications?filter=module-runs&job=R1')).toEqual(at('notifications', { filter: 'module-runs', focus: 'job:R1' }));
    expect(readRoute('#notifications?notification=N1')).toEqual(at('notifications', { filter: 'system', focus: 'notification:N1' }));
    expect(readRoute('#admin-user?id=U2')).toEqual(at('admin-user', { user: 'U2' }));
    expect(readRoute('#api?module=forecaster&doc=job-flow')).toEqual(at('api', { api: 'forecaster', doc: 'job-flow' }));
    expect(readRoute('#security?tab=api-keys').panel).toBe('api-keys');
  });
  test('what is written is read back the same', () => {
    for (const route of [at('overview'), at('notifications', { filter: 'module-runs', focus: 'job:a:b c' }), at('admin-user', { user: 'x&y=z' }), at('api', { api: 'forecaster', doc: '5-models' }), at('security', { panel: 'api-keys' })]) expect(readRoute(`#${writeRoute(route)}`)).toEqual(route);
    expect(writeRoute(at('security'))).toBe('security');
  });
});

describe('runs', () => {
  test('both spellings of canceled are one state, and nothing else is changed', () => {
    const values = { completed: 884, failed: 12, cancelled: 3, canceled: 11 };
    expect(countStates(values)).toEqual([['completed', 884], ['failed', 12], ['canceled', 14]]);
    expect(values).toEqual({ completed: 884, failed: 12, cancelled: 3, canceled: 11 });
    for (const key of ['canceled', 'cancelled', ' CANCELLED ']) expect(countStates({ [key]: 3 })).toEqual([['canceled', 3]]);
    expect(countStates(undefined)).toEqual([]);
    expect(countStates({ custom_status: 2 })).toEqual([['custom_status', 2]]);
    expect(stateOf(null)).toBe('');
  });
  test('how long a run took is known once it has ended', () => {
    expect(duration(run())).toBe(192_000);
    expect(duration(run({ started_at: null, created_at: '2026-12-01T08:03:00' }))).toBe(12_000);
    expect(duration(run({ completed_at: null }))).toBeNull();
    expect(duration(run({ completed_at: '2026-12-01T07:00:00' }))).toBeNull();
    expect(runs.map(isGoing)).toEqual([false, false, true, false]);
  });
  test('the last weeks beside the ones before', () => {
    expect(period(overview)).toMatchObject({ days: 30, runs: 12, change: 20, completed: 9, finished: 10, failed: 1, rate: 90, rateChange: 10, total: 40, active: 1, files: 3, kept: 180 });
    const first = period({ ...overview, previous_period: {}, period: { jobs: 2 } });
    expect([first.change, first.rate, first.rateChange]).toEqual([null, null, null]);
  });
  test('one failed run among many is never "all succeeded"', () => {
    expect(period({ ...overview, period: { jobs: 1000, completed_jobs: 999, failed_jobs: 1 } }).rate).toBe(99);
    expect(period({ ...overview, period: { jobs: 5, completed_jobs: 5, failed_jobs: 0 } }).rate).toBe(100);
  });
  test('the scale of the chart is round, holds every bar and has a whole number in the middle', () => {
    expect([0, 1, 2, 3, 9, 11, 73, 100, 101, 999].map(topOf)).toEqual([2, 2, 2, 4, 10, 12, 80, 100, 120, 1000]);
    for (let most = 1; most < 3000; most++) { const top = topOf(most); expect(top).toBeGreaterThanOrEqual(most); expect(top % 2).toBe(0); expect(top).toBeLessThanOrEqual(Math.max(2, most * 2)); }
    expect(overview.activity.map(restOf)).toEqual([0, 0, 2]);
    expect(restOf({ date: '', total: 1, completed: 2, failed: 0 })).toBe(0);
  });
});

describe('who may do what', () => {
  const primary = owner;
  const other = { ...owner, id: 'U3', is_primary_owner: false };
  const admin = { ...member, id: 'U4', role: 'admin' };
  test('nobody changes their own role, and owners only the primary owner', () => {
    expect(mayChange(primary, primary)).toBe(false);
    expect([mayChange(primary, other), mayChange(primary, admin), mayChange(primary, member)]).toEqual([true, true, true]);
    expect([mayChange(other, primary), mayChange(other, { ...other, id: 'U5' }), mayChange(other, admin), mayChange(other, member)]).toEqual([false, false, true, true]);
    expect([mayChange(admin, primary), mayChange(admin, { ...admin, id: 'U6' }), mayChange(admin, member)]).toEqual([false, false, true]);
    expect(mayChange(member, { ...member, id: 'U7' })).toBe(false);
  });
  test('owners and admins set how long their own sign-in lasts', () => {
    expect([maySetSession(admin, admin), maySetSession(member, member), maySetSession(admin, primary), maySetSession(other, member)]).toEqual([true, false, false, true]);
  });
  test('the roles to choose from always hold the present one', () => {
    expect(rolesFor(primary, 'member')).toEqual(['owner', 'admin', 'member', 'user']);
    expect(rolesFor(other, 'member')).toEqual(['admin', 'member', 'user']);
    expect(rolesFor(admin, 'member')).toEqual(['member', 'user']);
    expect(rolesFor(admin, 'viewer')).toEqual(['viewer', 'member', 'user']);
    expect([invitableRoles(primary), invitableRoles(other), invitableRoles(admin)]).toEqual([['owner', 'admin', 'member', 'user'], ['admin', 'member', 'user'], ['member', 'user']]);
  });
  test('ending an account is asked about, bringing it back is not', () => { expect([isEnding('active', 'ended'), isEnding('suspended', 'ended'), isEnding('ended', 'ended'), isEnding('ended', 'active'), isEnding('active', 'suspended')]).toEqual([true, true, false, false, false]); });
  test('a profile says what it misses', () => {
    expect(completion(member)).toEqual({ percent: 0, missing: ['full_name', 'company_name', 'position_title', 'phone', 'languages', 'avatar_data_url'] });
    expect(completion(owner)).toEqual({ percent: 33, missing: ['company_name', 'position_title', 'phone', 'avatar_data_url'] });
    expect(completion({ ...owner, company_name: 'A', position_title: 'B', phone: '1', avatar_data_url: 'data:' }).percent).toBe(100);
    expect(languagesOf({ ...member, locale: 'de' })).toEqual(['de']);
    expect([initials(owner), initials(member), initials({ ...member, full_name: 'Mai' })]).toEqual(['MN', 'JW', 'MA']);
  });
});

describe('messages', () => {
  test('the event is named by the server, or known by an old title in any language', () => {
    expect(eventOf(notice())).toBe('login_success');
    expect(eventOf(notice({ title: 'Neue Anmeldung', details: null }))).toBe('login_success');
    expect(eventOf(notice({ title: 'Passwort geändert', body: 'Ihr Passwort wurde zurückgesetzt.', details: null }))).toBe('password_reset_completed');
    expect(eventOf(notice({ title: 'Password changed', body: 'Your password was changed.', details: null }))).toBe('password_changed');
    expect(eventOf(notice({ details: { event: 'invite_accepted' } }))).toBe('invite_accepted');
    expect(eventOf(notice({ details: { event: 'invite_accepted', accepted_user_id: 'U2' } }))).toBe('invite_accepted_inviter');
    expect(NOTICE_EVENTS).toContain('job_failed');
  });
  test('an announcement keeps its own words, whatever its title', () => {
    expect(eventOf(announcement)).toBeNull();
    expect(eventOf({ ...announcement, title: 'New login' })).toBeNull();
    expect(eventOf(notice({ title: 'Something new', details: { event: 'something_new' } }))).toBeNull();
  });
  test('what an access change was about', () => {
    const changed = (details: Record<string, unknown>) => accessChange(notice({ details }));
    expect(changed({ role: 'admin', previous_role: 'member', status: 'active', previous_status: 'active' })).toBe('_role');
    expect(changed({ role: 'admin', previous_role: 'admin', status: 'ended', previous_status: 'active' })).toBe('_status');
    expect(changed({ role: 'admin', previous_role: 'member', status: 'suspended', previous_status: 'active' })).toBe('_role_and_status');
    expect(changed({})).toBe('');
    expect(addressIn(notice({ body: 'lena@example.com accepted an Operartis invite.', details: null }))).toBe('lena@example.com');
    expect(firstWords('one two three', 2)).toBe('one two…');
  });
  test('runs and messages stand in one list, newest first, and a run is not told twice', () => {
    const notices = [notice(), notice({ id: 'N3', category: 'job', created_at: ago(0) }), announcement];
    expect(entries(runs, notices, 'all').map((entry) => entry.key)).toEqual(['job:R3', 'job:R1', 'notification:N1', 'notification:N2', 'job:R2', 'job:R4']);
    expect(entries(runs, notices, 'system').map((entry) => entry.key)).toEqual(['notification:N1', 'notification:N2']);
    expect(entries(runs, notices, 'module-runs')).toHaveLength(4);
  });
  test('a message about a run leads to the run', () => {
    expect(focusOf(notice({ category: 'job', details: { job_id: 'R2' } }))).toEqual({ filter: 'module-runs', focus: 'job:R2' });
    expect(focusOf(notice({ category: 'job', details: null }))).toEqual({ filter: 'module-runs', focus: null });
    expect(focusOf(notice())).toEqual({ filter: 'system', focus: 'notification:N1' });
  });
});

describe('time', () => {
  test('the server writes UTC, also when it does not say so', () => {
    expect(timeOf('2026-12-23T10:00:00')).toBe(Date.UTC(2026, 11, 23, 10));
    expect(timeOf('2026-12-23T10:00:00.123456')).toBe(Date.UTC(2026, 11, 23, 10, 0, 0, 123));
    expect(timeOf('2026-12-23T10:00:00+07:00')).toBe(Date.UTC(2026, 11, 23, 3));
    expect([timeOf(''), timeOf(null), timeOf('soon')]).toEqual([null, null, null]);
  });
  test('zones: today\'s names, offsets, and two names for one clock', () => {
    expect([isZone('Europe/Berlin'), isZone('Mars/Base'), isZone('')]).toEqual([true, false, false]);
    expect(todaysName('Asia/Saigon')).toBe('Asia/Ho_Chi_Minh');
    expect(savedZone({ timezone: 'Mars/Base' })).toBe('');
    expect(offsetOf('Asia/Ho_Chi_Minh')).toBe('UTC+07:00');
    expect(offsetOf('UTC')).toBe('UTC+00:00');
    expect([sameClock('Europe/Berlin', 'Europe/Paris'), sameClock('Europe/London', 'Africa/Accra'), sameClock('Asia/Saigon', 'Asia/Ho_Chi_Minh')]).toEqual([true, false, true]);
  });
  test('the list of zones holds the saved one, and those without a region come last', () => {
    const groups = zoneGroups(['Etc/GMT+3']);
    expect(groups.flatMap((group) => group.zones).filter((one) => one.zone === 'Etc/GMT+3')).toHaveLength(1);
    expect(groups.flatMap((group) => group.zones).some((one) => one.zone === 'Asia/Saigon')).toBe(false);
    expect(groups.at(-1)!.region).toBe('');
    expect(groups.length).toBeGreaterThan(8);
  });
  test('the question about the zone is asked once, and only when the clocks differ', () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const far = { timezone: sameClock(device, 'Pacific/Kiritimati') ? 'America/Denver' : 'Pacific/Kiritimati' };
    expect(zoneQuestion({ timezone: device })).toBeNull();
    expect(zoneQuestion({ timezone: '' })).toBeNull();
    const question = zoneQuestion(far)!;
    expect(question.saved).toBe(far.timezone);
    keepZone(question);
    expect(zoneQuestion(far)).toBeNull();
  });
});

describe('tools', () => {
  test('the one used last comes first, then the most used, then by name', () => {
    const usage = usageOf(statistics);
    expect(usage.last).toBe('surgery');
    expect([...usage.most]).toEqual(['vrp']);
    expect(byUse(TOOLS, usage, (tool) => tool, 'en').map((tool) => tool.id)).toEqual(['surgery', 'vrp', 'abcxyz', 'container', 'forecaster', 'inventory', 'mlforecaster', 'workforce']);
  });
  test('two names of one tool are counted together, unknown ones left out', () => {
    const module = (name: string, total: number) => ({ module: name, total, statuses: {}, sources: {}, last_run_at: null });
    const usage = usageOf({ ...statistics, modules: [module('inventory', 2), module('inventory_optimizer', 3), module('something', 9)] });
    expect(usage.by.get('inventory')).toEqual({ runs: 5, last: 0 });
    expect([usage.by.size, usage.last, [...usage.most]]).toEqual([1, null, ['inventory']]);
    expect(usageOf(null).most.size).toBe(0);
  });
  test('only tools that can be switched off are asked for', () => { expect(TOOLS.filter((tool) => tool.health).map((tool) => tool.id)).toEqual(['workforce', 'surgery']); });
});

describe('tables', () => {
  test('a column sorts upwards, then downwards, then not at all', () => {
    const up = nextOrder(null, 'name');
    const down = nextOrder(up, 'name');
    expect([up, down, nextOrder(down, 'name'), nextOrder(down, 'size')]).toEqual([{ column: 'name', direction: 'ascending' }, { column: 'name', direction: 'descending' }, null, { column: 'size', direction: 'ascending' }]);
  });
  test('empty cells stay at the end, numbers in texts count as numbers', () => {
    const rows = ['run 10', '', 'run 9', null, 'Ämter'];
    expect(sorted(rows, (row) => row, 'ascending', 'de')).toEqual(['Ämter', 'run 9', 'run 10', '', null]);
    expect(sorted(rows, (row) => row, 'descending', 'de')).toEqual(['run 10', 'run 9', 'Ämter', '', null]);
    expect(sorted([3, 20, 1], (row) => row, 'ascending', 'en')).toEqual([1, 3, 20]);
    expect(rows[0]).toBe('run 10');
  });
});

describe('API keys', () => {
  test('a key that has ended still counts until it is revoked', () => {
    const keys = [apiKey(), apiKey({ id: 'K2', expires_at: ago(1) }), apiKey({ id: 'K3', revoked_at: ago(1) }), apiKey({ id: 'K4', expires_at: null })];
    expect(keys.map((key) => keyState(key))).toEqual(['active', 'expired', 'revoked', 'active']);
    expect(countKeys(keys)).toBe(3);
    expect([keyOf(runs[2]), keyOf(run())]).toEqual(['ERP (opk_ab)', '']);
  });
});

describe('languages of the profile', () => {
  test('are found by their names in any of the languages, with or without accents', () => {
    expect(languages('en').length).toBeGreaterThan(70);
    expect(languageName('vi', 'de')).toBe('Vietnamesisch');
    for (const search of ['tieng viet', 'Vietnamese', 'VI', 'Tiếng Việt']) expect(findLanguages('en', search, []).map((one) => one.code), search).toContain('vi');
    expect(findLanguages('en', 'de', [])[0].code).toBe('de');
    expect(findLanguages('en', 'zzzz', [])).toEqual([]);
  });
  test('the chosen ones come first, also one the list does not know', () => { expect(findLanguages('en', '', ['vi', 'tlh']).slice(0, 2).map((one) => one.code).sort()).toEqual(['tlh', 'vi']); });
});

describe('the APIs', () => {
  test('a change is new until it was looked at', () => {
    const [api] = apis();
    expect(api.id).toBe('forecaster');
    expect(changesOf(api).length).toBeGreaterThan(0);
    expect(isNew(api)).toBe(true);
    markSeen(api);
    expect(isNew(api)).toBe(false);
  });
  test('the guide becomes sections whose places the address can name', () => {
    const guide = convertGuide('# The API\nHello **you**.\n\n## 2. Job flow\nText <script>x</script>', 'Copy');
    expect(guide.sections.map((section) => section.id)).toEqual(['api-doc-overview', placeId('job-flow')]);
    expect(guide.sections[1].html).not.toMatch(/<script/);
    expect([placeId('#api-doc-job-flow'), placeId('job-flow')]).toEqual(['api-doc-job-flow', 'api-doc-job-flow']);
  });
});
