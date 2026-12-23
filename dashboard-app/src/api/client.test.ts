import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { requests } from './client';

let calls: Array<{ method: string; path: string; body: unknown }> = [];
let answer: () => Response = () => Response.json({});
beforeEach(() => {
  calls = [];
  answer = () => Response.json({});
  vi.stubGlobal('window', {
    location: { hostname: 'operartis.io' },
    OperartisApi: { apiFetch: async (path: string, init: RequestInit = {}) => { calls.push({ method: init.method ?? 'GET', path, body: init.body ? JSON.parse(String(init.body)) : undefined }); return answer(); } },
    OperartisSecurity: { downloadBlob: () => undefined },
  });
});

const { admin, me: _, isOpen: __, ...own } = requests;
/** Every request once, with names that must not break an address. */
const all: Array<() => Promise<unknown>> = [
  () => own.overview('Asia/Ho_Chi_Minh'), own.runs, own.artifacts, own.statistics, () => own.download({ id: 'F/1', module: 'vrp', filename: 'a.xlsx', byte_size: 1, created_at: '', expires_at: '' }), own.notices, () => own.markRead(['N1']),
  () => own.saveProfile({ full_name: 'Mai' }), () => own.changePassword('one', 'two'), own.keys, () => own.createKey({ password: 'x' }), () => own.revokeKey('K/1'), () => own.guide('forecaster'), () => own.guideFile('forecaster', 'sample input.csv'),
  admin.overview, admin.people, () => admin.person('U/2'), () => admin.changePerson('U2', { status: 'ended' }), () => admin.signOut('U2'), () => admin.revokeKey('U2', 'K/1'), admin.invites, () => admin.invite('lena@example.com', 'member'), () => admin.revokeInvite('I1'), admin.runs, admin.audit,
  () => admin.announce({ title: 'a', body: '', severity: 'info', action_url: '' }),
];

describe('the requests', () => {
  test('all of them are here', () => { expect(all).toHaveLength(Object.keys(own).length + Object.keys(admin).length); });
  test('each one has its address on the server', async () => {
    for (const request of all) await request();
    const read = (file: string) => { for (const base of ['../../../../backend/', '../../../../../backend/']) try { return readFileSync(new URL(base + file, import.meta.url), 'utf8'); } catch { /* the next place */ } return ''; };
    const routes = ([['auth.py', '/auth'], ['api_docs.py', '/auth/api-docs']] as const).flatMap(([file, prefix]) => [...read(file).matchAll(/@router\.(get|post|patch|delete)\("([^"]*)"/g)].map(([, method, path]) => ({ method: method.toUpperCase(), path: new RegExp(`^${prefix}${path.replace(/\{\w+\}/g, '[^/]+')}$`) })));
    expect(calls).toHaveLength(all.length);
    if (!routes.length) return;
    expect(routes.length).toBeGreaterThan(25);
    expect(calls.filter(({ method, path }) => !routes.some((route) => route.method === method && route.path.test(path.split('?')[0])))).toEqual([]);
  });
  test('an admin revokes the key of one person, and nobody else\'s', async () => {
    await admin.revokeKey('U/2', 'K 1');
    await own.revokeKey('K1');
    expect(calls).toEqual([{ method: 'DELETE', path: '/auth/admin/users/U%2F2/api-keys/K%201', body: undefined }, { method: 'DELETE', path: '/auth/api-keys/K1', body: undefined }]);
  });
  test('what is sent has the names the server expects', async () => {
    await own.changePassword('old', 'new');
    await own.markRead([], true);
    await own.overview('');
    expect(calls.map((call) => call.body)).toEqual([{ current_password: 'old', new_password: 'new' }, { notification_ids: [], mark_all: true }, undefined]);
    expect(calls[2].path).toBe('/auth/dashboard/overview');
  });
  test('a refusal comes as the server\'s own words, and a tool that is off is simply not open', async () => {
    answer = () => Response.json({ detail: 'API key not found.' }, { status: 404 });
    await expect(own.revokeKey('K1')).rejects.toThrow('API key not found.');
    expect(await requests.isOpen('/surgery/health')).toBe(false);
    answer = () => Response.json({});
    expect(await requests.isOpen('/surgery/health')).toBe(true);
  });
});
