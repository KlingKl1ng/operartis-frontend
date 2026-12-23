import { afterEach, expect, it, vi } from 'vitest';
import { solve } from './api';
import type { LoadPlan } from './types';

const reply = (status: number, body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status }));
const gatewayError = () => Promise.resolve(new Response('Bad Gateway', { status: 502 }));
const noConnection = () => Promise.reject(new TypeError('Failed to fetch'));
const job = (status: string) => reply(200, { job_id: '1', status, progress: 40, error: null, result: { containers: [] } });

/** Starts a run whose status questions get these answers, one after the other; the last one stays. */
function run(...answers: Array<() => Promise<Response>>) {
  vi.useFakeTimers();
  let asked = 0;
  const apiFetch = (path: string) => (path === '/container/solve' ? reply(200, { job_id: '1' })() : answers[Math.min(asked++, answers.length - 1)]());
  vi.stubGlobal('window', { OperartisApi: { apiFetch }, location: { hostname: 'operartis.io' }, setTimeout });
  const outcome = solve({} as LoadPlan, () => {}).then(({ result }) => result, (problem: Error) => problem.message);
  return vi.advanceTimersByTimeAsync(60_000).then(async () => ({ outcome: await outcome, asked }));
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('goes on asking while a new version goes live', async () => {
  expect(await run(job('optimizing'), gatewayError, noConnection, job('optimizing'), gatewayError, job('completed'))).toEqual({ outcome: { containers: [] }, asked: 6 });
});

it('waits when this network has asked too often', async () => {
  const busy = reply(429, { detail: 'Too many requests. Please wait and try again.' });
  expect(await run(busy, busy, busy, job('completed'))).toEqual({ outcome: { containers: [] }, asked: 4 });
});

it('gives up when the server stays away', async () => {
  expect(await run(noConnection)).toEqual({ outcome: 'Failed to fetch', asked: 6 });
});

it('takes a refusal at its word', async () => {
  expect(await run(reply(404, { detail: 'Job not found' }))).toEqual({ outcome: 'Job not found', asked: 1 });
});
