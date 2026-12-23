import { expect, it } from 'vitest';
import { followed, gatewayError, noConnection, reply, tooMany } from '../../../app-shared/testing';
import type { Scenario } from '../domain/types';
import { solve } from './roster';

const job = (status: string) => ({ job_id: '1', status, progress: 40, error: null });

it('goes on asking while a new version goes live, for the run and for its roster', async () => {
  const answers = [reply(200, job('processing')), gatewayError, noConnection, tooMany, reply(200, job('completed')), gatewayError, reply(200, { gaps: [] })];
  expect(await followed(() => solve({} as Scenario, () => {}), job('queued'), answers)).toEqual({ outcome: { jobId: '1', result: { gaps: [] } }, asked: 7 });
});
