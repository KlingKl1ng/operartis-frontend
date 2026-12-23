import { expect, it } from 'vitest';
import { followed, gatewayError, noConnection, reply, tooMany } from '../../../app-shared/testing';
import { waitForPlan } from './routing';

const job = (status: string) => reply(200, { job_id: '1', status, progress: 40, error: null });

it('goes on asking while a new version goes live, for the run and for its plan', async () => {
  const answers = [job('optimizing'), gatewayError, noConnection, tooMany, job('completed'), gatewayError, reply(200, { status: 'feasible' })];
  expect(await followed(() => waitForPlan('1', () => {}, new AbortController().signal), null, answers)).toEqual({ outcome: { status: 'feasible' }, asked: 7 });
});
