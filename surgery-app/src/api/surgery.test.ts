import { expect, it } from 'vitest';
import { followed, gatewayError, noConnection, reply, tooMany } from '../../../app-shared/testing';
import type { Scenario } from '../domain/types';
import { solve } from './surgery';

const job = (status: string) => ({ job_id: '1', status, progress: 40, error: null });

it('goes on asking while a new version goes live, for the run and for its plan', async () => {
  const answers = [reply(200, job('processing')), gatewayError, noConnection, tooMany, reply(200, job('completed')), gatewayError, reply(200, { assignments: [] })];
  expect(await followed(() => solve({} as Scenario, () => {}), job('queued'), answers)).toEqual({ outcome: { assignments: [] }, asked: 7 });
});
