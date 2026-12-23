import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test, vi as mock } from 'vitest';
import { FILTERS, SECTIONS } from '../domain/route';
import { MOST_KEYS } from '../domain/keys';
import { MOST_LANGUAGES } from '../domain/languages';
import { DELETED, NOTICE_EVENTS } from '../domain/notices';
import { PROFILE_FIELDS, ROLES } from '../domain/people';
import { RUN_STATES } from '../domain/runs';
import { FIELDS, TOOL_IDS, toolOf } from '../domain/tools';
import { browser } from '../testing/example';
import { de } from './de';
import { en } from './en';
import { translator } from './index';
import { messageIn } from './messages';
import { vi } from './vi';

mock.stubGlobal('window', browser().window);

const flat = (texts: object) => Object.entries(texts).flatMap(([group, names]) => Object.entries(names as Record<string, string>).map(([name, text]) => [`${group}.${name}`, text] as const));
const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
const sources = (folder: string): string => readdirSync(new URL(folder, import.meta.url), { withFileTypes: true }).map((entry) => (
  entry.isDirectory() ? (['i18n', 'testing'].includes(entry.name) ? '' : sources(`${folder}${entry.name}/`)) : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? readFileSync(new URL(`${folder}${entry.name}`, import.meta.url), 'utf8') : ''
)).join('\n');
// The backend is a repository of its own beside this one; without it there is nothing to compare.
const BACKEND = ['../../../../backend/', '../../../../../backend/'].map((base) => new URL(base, import.meta.url)).find((base) => { try { readFileSync(new URL('auth.py', base)); return true; } catch { return false; } });
const read = (file: string) => { try { return BACKEND ? readFileSync(new URL(file, BACKEND), 'utf8') : ''; } catch { return ''; } };
/** Some of the backend's files, wherever they lie, without its tests and its packages. */
const python = (folder: string): string => (!BACKEND ? '' : readdirSync(new URL(folder, BACKEND), { withFileTypes: true }).map((entry) => (
  entry.isDirectory() ? (/^(\.|tests$|migrations$|__pycache__$|venv$|node_modules$)/.test(entry.name) ? '' : python(`${folder}${entry.name}/`)) : entry.name.endsWith('.py') ? readFileSync(new URL(folder + entry.name, BACKEND), 'utf8') : ''
)).join('\n'));

describe('the texts', () => {
  const english = new Map(flat(en));
  test.each([['vi', vi], ['de', de]] as const)('%s has every text, with the same names to fill in', (_, texts) => {
    const own = flat(texts);
    expect(own.map(([key]) => key).sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of own) { expect(text.trim(), key).not.toBe(''); expect(names(text), key).toEqual(names(english.get(key)!)); }
  });
  test('every text is used somewhere', () => {
    const source = sources('../') + readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    const built = /^(count\.\w+|nav\.[\w-]+|tool\.\w+|tools\.field_\w+|activity\.(filter|none)_[\w-]+|notice\.\w+|kind\.\w+|severity\.\w+|state\.\w+|role\.\w+|job\.\w+|event\.\w+|stats\.source_\w+|overview\.(completed|failed|other|(active|files)_(none|one|many))|profile\.(full_name|company_name|position_title|phone|languages|avatar_data_url|gender_\w+)|security\.(password|api-keys)|api\.(guide|samples|changes|type_\w+)|user\.session_\d+)$/;
    expect([...english.keys()].filter((key) => !built.test(key) && !source.includes(`'${key}'`))).toEqual([]);
  });
  test('every text a key is built for is there', () => {
    for (const section of SECTIONS) if (section !== 'admin-user') expect(en.nav).toHaveProperty(section);
    for (const id of TOOL_IDS) { expect(en.tool).toHaveProperty(id); expect(en.tool).toHaveProperty(`${id}_text`); }
    for (const field of FIELDS) expect(en.tools).toHaveProperty(`field_${field}`);
    for (const filter of FILTERS) { expect(en.activity).toHaveProperty(`filter_${filter}`); expect(en.activity).toHaveProperty(`none_${filter}`); }
    for (const field of PROFILE_FIELDS) expect(en.profile).toHaveProperty(field);
    for (const state of [...RUN_STATES, 'active', 'suspended', 'ended', 'pending', 'accepted', 'expired', 'revoked']) expect(en.state).toHaveProperty(state);
    for (const role of ROLES) expect(en.role).toHaveProperty(role);
    for (const event of NOTICE_EVENTS) { expect(en.notice).toHaveProperty(event); expect(en.notice).toHaveProperty(`${event}_text`); }
    for (const part of ['_role', '_status', '_role_and_status']) expect(en.notice).toHaveProperty(`account_access_updated${part}_text`);
    for (const kind of ['info', 'success', 'warning', 'error']) expect(en.severity).toHaveProperty(kind);
  });
  test('Vietnamese speaks of conditions, not of binding rules', () => { expect(flat(vi).filter(([, text]) => /ràng buộc/i.test(text))).toEqual([]); });
  test('ending an account names the days the privacy policy and the terms name', () => { for (const texts of [en, vi, de]) { expect(texts.users.end_text).toMatch(/90/); expect(texts.users.end_text).toMatch(/\{email\}/); } });
  test('an API key says how it can be lost', () => { for (const texts of [en, vi, de]) expect(texts.keys.secret_text.length).toBeGreaterThan(60); });
});

describe('figures and times', () => {
  const at = '2026-12-23T09:05:07';
  test('are written as each language writes them', () => {
    expect([translator('en').percent(98), translator('en').number(1200), translator('en').bytes(2_621_440)]).toEqual(['98%', '1,200', '2.5 MB']);
    expect(translator('de').percent(98)).toMatch(/^98\s%$/);
    expect([translator('de').number(1200), translator('de').bytes(900)]).toEqual(['1.200', '900 B']);
    expect([translator('en').count('run', 1), translator('en').count('run', 0), translator('de').count('run', 2)]).toEqual(['1 run', '0 runs', '2 Läufe']);
    expect([translator('en').duration(400), translator('en').duration(192_000), translator('en').duration(7_260_000)]).toEqual(['1s', '3m 12s', '2h 1m']);
    expect([translator('en').day('2026-12-21'), translator('en').day('2026-12-21', true)]).toEqual(['21 Dec', 'Mon 21 Dec']);
  });
  test('are shown in the time zone of the profile', () => {
    expect(translator('en', 'Asia/Ho_Chi_Minh').dateTime(at)).toMatch(/16:05:07/);
    expect(translator('en', 'America/New_York').dateTime(at)).toMatch(/04:05:07/);
    expect(translator('de', 'Pacific/Auckland').date('2026-12-23T20:00:00')).toBe('24.12.2026');
  });
  test('an empty or broken instant breaks nothing', () => {
    const t = translator('en');
    expect([t.ago(null), t.dateTime(undefined), t.date('soon')]).toEqual([en.page.nothing, en.page.nothing, 'soon']);
    expect(t.ago(new Date(Date.now() - 3 * 3_600_000).toISOString())).toBe('3 hours ago');
    expect(t.ago(new Date(Date.now() + 5 * 86_400_000).toISOString())).toBe('in 5 days');
  });
  test('an unknown tool keeps the name the server gave it', () => { expect([translator('en').tool('something'), translator('en').tool(null)]).toEqual(['something', en.page.nothing]); });
});

describe('what the server says', () => {
  const said = (source: string) => [...source.matchAll(/detail=f?"([^"\n]+)"/g)].map((match) => match[1].replace(/\{[^}]+\}/g, '5'));
  // Said on the sign-in, invitation and reset pages, or to a program that calls the API with a key: never to this page.
  const elsewhere = ['Invalid email or password.', 'Invite is invalid or expired.', 'Reset link is invalid or expired.', 'Job not found.', 'Use Authorization: Bearer <api_key>.', 'Authorization and X-API-Key must not disagree.',
    'Missing API key.', 'Invalid or revoked API key.', 'API key rate limit exceeded. Wait and retry.', 'API key is missing the forecast scope.'];
  test('is said in every language', () => {
    const all = [...new Set(['auth.py', 'api_keys.py', 'api_docs.py'].flatMap((file) => said(read(file))))].filter((text) => !elsewhere.includes(text));
    if (BACKEND) expect(all.length).toBeGreaterThanOrEqual(40);
    expect(all.filter((text) => messageIn('de', text) === text || messageIn('vi', text) === text)).toEqual([]);
  });
  test('messages with a figure in them are translated too, unknown ones stay', () => {
    expect(messageIn('de', 'String should have at least 8 characters')).toBe('Mindestens 8 Zeichen.');
    expect(messageIn('vi', 'expires_in_days must be between 1 and 730.')).toBe('Thời hạn phải từ 1 đến 730 ngày.');
    expect(messageIn('en', 'Value error, Choose at most 3 languages.')).toBe('Choose at most 3 languages.');
    expect(messageIn('de', 'Something new.')).toBe('Something new.');
    expect(translator('de').error(new Error('Failed to fetch'), 'page.not_loaded')).toBe(de.page.connection);
    expect(translator('de').error(null, 'page.not_loaded')).toBe(de.page.not_loaded);
  });
  test('every event of the audit log has a name', () => {
    const source = python('./');
    const events = new Set([...source.matchAll(/\b_?audit\(\s*[^"\n]*?\s*"(\w+)"/g), ...source.matchAll(/event_type="(\w+)"/g)].map((match) => match[1]));
    if (BACKEND) expect(events.size).toBeGreaterThanOrEqual(40);
    expect([...events].filter((name) => !(name in en.event))).toEqual([]);
    // And none is named that nobody writes any more.
    if (BACKEND) expect(Object.keys(en.event).filter((name) => !source.includes(`"${name}"`))).toEqual([]);
  });
  test('so does every kind of run', () => {
    const kinds = new Set([...python('./').matchAll(/(?:job_type|JOB_TYPE)\s*=\s*"(\w+)"/g)].map((match) => match[1]));
    if (BACKEND) expect(kinds.size).toBeGreaterThanOrEqual(10);
    expect([...kinds].filter((name) => !(name in en.job))).toEqual([]);
  });
  test('and every message it leaves for a person', () => {
    const events = new Set([...read('auth.py').matchAll(/"event": "(\w+)"/g)].map((match) => match[1]));
    if (BACKEND) expect(events.size).toBeGreaterThanOrEqual(6);
    expect([...events].filter((name) => name !== 'admin_announcement' && !(NOTICE_EVENTS as readonly string[]).includes(name))).toEqual([]);
  });
  test('its limits are the ones the page names', () => {
    if (!BACKEND) return;
    expect(read('api_keys.py')).toMatch(new RegExp(`MAX_API_KEYS_PER_USER = ${MOST_KEYS}\\b`));
    expect(read('auth.py')).toMatch(/MAX_AVATAR_BYTES = 256 \* 1024/);
    expect(read('schemas.py')).toMatch(new RegExp(`languages: list\\[str\\] = Field\\(default_factory=list, max_length=${MOST_LANGUAGES}\\)`));
    expect(python('./')).toContain(DELETED);
  });
  test('every tool that stores runs is known by the name it stores them under', () => {
    const modules = new Set([...python('./').matchAll(/(?:module|MODULE)\s*=\s*"(\w+)"/g)].map((match) => match[1]));
    if (BACKEND) expect(modules.size).toBeGreaterThanOrEqual(7);
    expect([...modules].filter((name) => !toolOf(name))).toEqual([]);
  });
});
