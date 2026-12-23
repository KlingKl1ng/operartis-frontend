// The screens drawn once with a small organization, without a browser: they hold what they should, in every language.
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Data } from '../data/useAccount';
import { at, SECTIONS, type Route } from '../domain/route';
import { TOOLS } from '../domain/tools';
import { translator } from '../i18n';
import { account, adminPerson, ago, announcement, apiKey, browser, data, detail, event, invite, member, nobodysStatistics, notice, overview, owner, page, run } from '../testing/example';
import { Activity } from './Activity';
import { AdminOverview } from './admin/Overview';
import { Invites } from './admin/Invites';
import { Audit, detailText, Runs } from './admin/Lists';
import { User } from './admin/User';
import { Users } from './admin/Users';
import { ApiGuide } from './ApiGuide';
import { Bell } from './Bell';
import { Nav } from './Nav';
import { noticeLink, noticeWords } from './notice';
import { behind, Overview } from './Overview';
import { Profile } from './Profile';
import { Reports } from './Reports';
import { KeyList, Security } from './Security';
import { Settings } from './Settings';
import type { Page } from './shared';
import { Statistics } from './Statistics';
import { Told } from './Told';
import { Tools } from './Tools';
import { period } from '../domain/runs';

vi.mock('react-dom', async (original) => ({ ...(await original() as object), createPortal: (node: unknown) => node }));

const { window, localStorage } = browser();
vi.stubGlobal('window', window);
// The windows are put into the page's body; here they are drawn where they stand.
beforeEach(() => { localStorage.clear(); vi.stubGlobal('window', window); vi.stubGlobal('localStorage', localStorage); vi.stubGlobal('document', { body: null, documentElement: { dataset: {} } }); });

const nothing = () => undefined;
const draw = (node: ReactNode) => renderToStaticMarkup(node);
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/ ([,.:])/g, '$1').trim();
const LANGS = ['en', 'vi', 'de'] as const;
const t = translator('en', 'Europe/Berlin');
const raw = /\b(page|nav|count|overview|tools?|activity|stats|table|reports|profile|security|keys|api|settings|admin|users?|invites|runs|audit|bell|notice|kind|severity|state|role|job|event)\.[a-z_]+\b(?!\.)|undefined|NaN|\[object|\{\w+\}/;
const VIEWS: Array<[Route, (props: Page) => ReactNode]> = [
  [at('overview'), Overview], [at('modules'), Tools], [at('notifications'), Activity], [at('reports'), Reports], [at('profile'), Profile], [at('security'), Security], [at('security', { panel: 'api-keys' }), Security], [at('api'), ApiGuide],
  [at('settings'), Settings], [at('admin-overview'), AdminOverview], [at('admin-users'), Users], [at('admin-user', { user: 'U2' }), User], [at('admin-invites'), Invites], [at('admin-jobs'), Runs], [at('admin-audit'), Audit],
];
const show = (View: (props: Page) => ReactNode, patch: Partial<Data> = {}, route = at('overview')) => draw(<View {...page(t, route, account(patch))} />);
const headings = (html: string) => [...html.matchAll(/<th [^>]*>(.*?)<\/th>/g)].map((match) => words(match[1]));

describe('every section, in every language', () => {
  test('all of them are drawn here', () => { expect(new Set(VIEWS.map(([route]) => route.section))).toEqual(new Set(SECTIONS)); });
  test.each(LANGS)('%s: no text is missing and no figure is broken', (lang) => {
    const say = translator(lang, 'Europe/Berlin');
    for (const [route, View] of VIEWS) {
      for (const of of [account(), account({ me: owner }, { data: { me: owner } }), account({}, { data: { me: owner }, failed: Object.fromEntries(Object.keys(data).map((part) => [part, true])) })]) {
        const text = words(draw(<View {...page(say, route, of)} />)).replace(/[\w.]+@example\.com|https:\/\/\S+|\w+\.(json|xlsx)/g, '');
        expect(text, route.section).not.toMatch(raw);
        expect(text.length).toBeGreaterThan(10);
      }
    }
    const more = [<Nav {...page(say)} />, <Bell {...page(say)} onClose={nothing} />, <Statistics t={say} figures={detail().run_statistics} title="x" />, <Told t={say} messages={[{ id: 1, text: 'Done', wrong: false }]} onClose={nothing} />];
    for (const one of more) expect(words(draw(one))).not.toMatch(raw);
  });
  test('every section begins with a title the keyboard can go to', () => { for (const [route, View] of VIEWS) expect(draw(<View {...page(t, route)} />).match(/data-title="true" tabindex="-1"/gi), route.section).toHaveLength(1); });
});

describe('the overview', () => {
  test('says what happened in the last weeks, and only leads to what is there', () => {
    const html = show(Overview);
    expect(words(html)).toMatch(/^Welcome, Mai Nguyen\. You started 12 runs in the last 30 days\. .*90%.*1 .*3 files are ready to download\./);
    expect(html).toMatch(/href="\/dashboard#notifications\?filter=module-runs"/);
    expect(html).toMatch(/href="\/dashboard#reports"/);
    expect(html).toMatch(/class="word is-wrong"/);
    const good = show(Overview, { overview: { ...overview, metrics: { jobs: 5 }, period: { jobs: 5, completed_jobs: 5 } } });
    expect(good).not.toMatch(/word is-wrong|dashboard#reports"[^>]*class="word"|class="word"[^>]*dashboard#reports/);
  });
  test('beside it stands how that compares with the weeks before', () => {
    expect(behind(t, period(overview))).toMatch(/20%.*9 of 10.*10.*40 runs in total.*180 days/);
    expect(behind(t, period({ ...overview, previous_period: {} }))).not.toMatch(/before/);
  });
  test('somebody new is asked for a tool and sees neither an empty chart nor an empty list', () => {
    const html = show(Overview, { me: { ...owner, full_name: 'Lena' }, runs: [], overview: { ...overview, metrics: {}, period: {}, previous_period: {}, activity: [] } });
    expect(words(html)).toMatch(/^Welcome, Lena\. Which tool do you want to open first\?/);
    expect(html).not.toMatch(/runs-chart|<table/);
    for (const tool of TOOLS) expect(html).toContain(`href="${tool.href}"`);
  });
  test('a complete profile is not asked for', () => {
    expect(words(show(Overview))).toMatch(/33% complete\. Still missing: Company, Position, Phone, Picture/);
    expect(words(show(Overview, { me: { ...owner, company_name: 'A', position_title: 'B', phone: '1', avatar_data_url: 'data:x' } }))).not.toMatch(/complete/);
  });
  test('the chart can be read without seeing it', () => { expect(words(show(Overview))).toMatch(/22 Dec 5 4 1 0 23 Dec 7 5 0 2/); });
});

describe('the tools', () => {
  test('stand under the kind of work they plan, with how much they were used', () => {
    const text = words(show(Tools));
    expect(text).toMatch(/Demand and stock.*ML Forecaster.*Movement.*Vehicle Routing.*4 runs.*Schedules.*Surgery Scheduling.*2 runs/);
    expect(text).toMatch(/Not used yet/);
  });
  test('one that is switched off on the server is not offered', () => {
    const html = draw(<Tools {...page(t, at('modules'), account({}, { tools: TOOLS.filter((tool) => !tool.health) }))} />);
    expect(html).not.toMatch(/\/surgery\/|\/workforce\//);
  });
});

describe('activity', () => {
  test('shows runs and messages, why a run failed and how far one is', () => {
    const text = words(show(Activity, {}, at('notifications')));
    expect(text).toMatch(/Vehicle Routing.*Hanoi north\.json \(3m 12s\)/);
    expect(text).toMatch(/No room is open\./);
    expect(text).toMatch(/\(42%\)/);
    expect(text).toMatch(/New sign-in/);
  });
  test('the entry the address names is marked, and one that is gone is said to be', () => {
    expect(show(Activity, {}, at('notifications', { filter: 'module-runs', focus: 'job:R2' }))).toMatch(/id="row-job:R2" class="[^"]*is-marked/);
    expect(show(Activity, {}, at('notifications', { filter: 'module-runs', focus: 'job:R99' }))).toMatch(/class="callout"/);
  });
  test('messages are said in the words of the page, announcements in their own', () => {
    const german = translator('de');
    expect(noticeWords(german, notice()).title).toBe('Neue Anmeldung');
    expect(noticeWords(german, announcement)).toEqual({ title: 'Maintenance on Sunday', text: 'The tools rest from 8 to 9.' });
    const change = notice({ details: { event: 'account_access_updated', role: 'admin', previous_role: 'member', status: 'active', previous_status: 'active' } });
    expect(noticeWords(t, change).text).toMatch(/Member.*Admin/);
    expect(noticeWords(t, notice({ details: { event: 'invite_accepted', email: '[deleted account]' } })).text).toMatch(/^A deleted account/);
  });
  test('an announcement leads to this site or a secure address, never to a script', () => {
    const to = (action_url: string) => noticeLink({ ...announcement, action_url });
    expect([to('/vrp/'), to('https://operartis.io/blog'), to('javascript:alert(1)'), to('//evil.example'), to('http://x.example'), to('')]).toEqual(['/vrp/', 'https://operartis.io/blog', null, null, null, null]);
    expect(noticeLink(notice({ action_url: '/dashboard' }))).toBeNull();
  });
  test('the bell shows new messages apart from read ones', () => {
    const html = draw(<Bell {...page()} onClose={nothing} />);
    expect(html.match(/class="is-new"/g)).toHaveLength(1);
    expect(html.match(/>Mark as read</g)).toHaveLength(1);
  });
});

describe('figures', () => {
  test('canceled runs are one column, waiting and running ones appear when there are any', () => {
    const { run_statistics } = detail();
    const html = draw(<Statistics t={t} figures={run_statistics} title="All" />);
    expect(headings(html).slice(0, 5)).toEqual(['Started on', 'Runs', 'Completed', 'Failed', 'Canceled']);
    expect(words(html)).toMatch(/Page 5 3 0 2 API 1 0 1 0/);
    const going = draw(<Statistics t={t} figures={{ ...run_statistics, statuses: { ...run_statistics.statuses, processing: 1 } }} title="All" />);
    expect(headings(going)).toContain('Running');
    expect(headings(going)).not.toContain('Waiting');
  });
  test('where all runs were started in one way, that is not a table', () => {
    const { run_statistics } = detail();
    expect(headings(draw(<Statistics t={t} figures={{ ...run_statistics, sources: [run_statistics.sources[0]] }} title="All" />))[0]).toBe('Tool');
    expect(words(draw(<Statistics t={t} figures={nobodysStatistics} title="All" />))).toBe('All No runs yet.');
  });
});

describe('password and keys', () => {
  const keys = (list: Data['keys']) => show(Security, { keys: list }, at('security', { panel: 'api-keys' }));
  test('a key is made with the password; five of them are enough', () => {
    expect(keys(data.keys)).toMatch(/type="password"[^>]*autoComplete="current-password"/i);
    const five = keys([1, 2, 3, 4, 5].map((id) => apiKey({ id: `K${id}` })));
    expect(five).not.toMatch(/type="password"/);
    expect(five).toMatch(/class="callout"/);
  });
  test('a revoked key cannot be revoked again, and nobody\'s name stands beside one\'s own keys', () => {
    const html = draw(<KeyList t={t} keys={data.keys} label="Keys" onRevoke={nothing} busy={false} />);
    expect(html.match(/>Revoke</g)).toHaveLength(1);
    expect(headings(html)).toEqual(['Name', 'Begins with', 'Status', 'Last used', 'Valid until', 'Actions']);
    expect(html).not.toContain(owner.email);
  });
  test('runs by API name their key', () => { expect(words(keys(data.keys))).toMatch(/ML Forecaster Running ERP \(opk_ab\)/); });
  test('a password manager is told whose password it is', () => { expect(show(Security, {}, at('security'))).toMatch(/autoComplete="username"[^>]*value="mai@example.com"|value="mai@example.com"[^>]*autoComplete="username"/i); });
});

describe('the API guides', () => {
  test('nothing of a guide is in the page before the server has sent it', () => {
    const html = show(ApiGuide, {}, at('api'));
    expect(words(html)).toMatch(/ML Forecaster.*https:\/\/api\.operartis\.io\/api\/v1\/forecaster.*Loading/);
    expect(words(html)).toMatch(/1 key/);
    expect(html).not.toMatch(/train_horizon|Authorization: Bearer/);
  });
});

describe('the organization', () => {
  test('its sections are only there for owners and admins', () => {
    expect(draw(<Nav {...page()} />).match(/#admin-/g)).toHaveLength(5);
    expect(draw(<Nav {...page(t, at('overview'), account({ me: member }))} />)).not.toMatch(/#admin-/);
    expect(draw(<Nav {...page(t, at('admin-user', { user: 'U2' }))} />)).toMatch(/#admin-users" aria-current="page"/);
  });
  test('says how many people have an account', () => { expect(words(show(AdminOverview))).toMatch(/^2 people have an account, 1 of them active\. 1 invitation is open, and 3 sign-ins are valid now\. Stored files take 4\.9 KB/); });
  test('nobody can change their own account or one above them', () => {
    const admin = { ...member, id: 'U4', role: 'admin' };
    expect(show(Users).match(/<select aria-label/g)).toHaveLength(2);
    expect(show(Users, { me: admin, people: [adminPerson({ ...owner }), adminPerson({ ...admin })] })).not.toMatch(/<select aria-label/);
  });
  test('ending an account can be chosen, and the list shows when its data goes', () => {
    const html = show(Users, { people: [adminPerson({ status: 'ended', ended_at: ago(5), deletion_due_at: '2027-03-18T10:00:00' })] });
    expect(html).toMatch(/<option value="ended" selected="">Ended<\/option>/);
    expect(words(html)).toMatch(/Data will be deleted from 18\/03\/2027/);
    expect(words(show(Users))).not.toMatch(/will be deleted/);
  });
  test('only an open invitation can be revoked', () => {
    expect(show(Invites)).toMatch(/>Revoke</);
    expect(show(Invites, { invites: [invite({ status: 'accepted' }), invite({ id: 'I2', status: 'expired' })] })).not.toMatch(/>Revoke</);
  });
  test('the runs and the log show the exact time, and a deleted account without its address', () => {
    const runs = words(show(Runs, { allRuns: [run({ user_email: '[deleted account]', created_at: '2026-12-01T08:00:00' })] }));
    expect(runs).toMatch(/A deleted account/);
    expect(runs).toMatch(/09:00:00/);
    const log = words(show(Audit, { audit: [event({ event_type: 'account_deleted', user_email: null, details: { email: '[deleted account]', inputs: 3 }, created_at: '2026-12-01T08:00:00' }), event({ id: 'A2', event_type: 'something_new', details: null })] }));
    expect(log).toMatch(/Ended account and its data deleted – email: A deleted account; inputs: 3 .*09:00:00/);
    expect(log).toMatch(/something new/);
  });
  test('details of an event are readable', () => {
    expect(detailText(t, { fields: ['name', 'phone'], reason: null, empty: '', nested: { a: 1 }, user_id: 7 })).toBe('fields: name, phone; nested: {"a":1}; user id: 7');
    expect(detailText(t, null)).toBe('');
  });
});

describe('what was just done', () => {
  test('a mistake is told at once, anything else when there is a pause', () => {
    const html = draw(<Told t={t} messages={[{ id: 1, text: 'Saved', wrong: false }, { id: 2, text: 'Not saved', wrong: true }]} onClose={nothing} />);
    expect(html).toMatch(/role="status"[^>]*><p>Saved/);
    expect(html).toMatch(/role="alert"[^>]*><p>Not saved/);
  });
});
