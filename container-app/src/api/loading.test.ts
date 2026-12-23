import { expect, it } from 'vitest';
import { followed, gatewayError, noConnection, reply, tooMany } from '../../../app-shared/testing';
import { waitForResult } from './loading';

const job = (status: string) => reply(200, { job_id: '1', status, progress: 40, error: null, result: { containers: [] } });
const run = (...answers: Parameters<typeof followed>[2]) => followed(() => waitForResult('1', () => {}, new AbortController().signal), null, answers);

it('goes on asking while a new version goes live', async () => {
  expect(await run(job('optimizing'), gatewayError, noConnection, job('optimizing'), gatewayError, job('completed'))).toEqual({ outcome: { containers: [] }, asked: 6 });
});

it('waits when this network has asked too often', async () => {
  expect(await run(tooMany, tooMany, tooMany, job('completed'))).toEqual({ outcome: { containers: [] }, asked: 4 });
});

it('gives up when the server stays away', async () => {
  expect(await run(noConnection)).toEqual({ outcome: 'Failed to fetch', asked: 6 });
});

it('takes a refusal at its word', async () => {
  expect(await run(reply(404, { detail: 'Job not found' }))).toEqual({ outcome: 'Job not found', asked: 1 });
});
