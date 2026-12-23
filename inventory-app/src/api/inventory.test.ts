import { describe, expect, it } from 'vitest';
import { followed, gatewayError, noConnection, reply, tooMany } from '../../../app-shared/testing';
import { demandModelOf, pathGroupOf, waitForBatch } from './inventory';

describe('how a result says its demand was drawn', () => {
  it('reads the demand model, and takes anything it does not know as the gamma draw', () => {
    expect(demandModelOf('error_paths')).toBe('error_paths');
    expect(demandModelOf('ratio_paths')).toBe('ratio_paths');
    for (const value of ['gamma', 'quantiles', '', null, undefined]) expect(demandModelOf(value)).toBe('gamma');
  });

  it('reads whose paths were used: a demand class, all products, or nobody\'s', () => {
    for (const value of ['steady', 'erratic', 'intermittent', 'lumpy', 'all']) expect(pathGroupOf(value)).toBe(value);
    // The gamma draw has no paths; a result from before the engine said so has no field.
    for (const value of [null, undefined, '', 'smooth']) expect(pathGroupOf(value)).toBeNull();
  });
});

it('goes on asking while a new version goes live, for the batch and for its result', async () => {
  const batch = (status: string) => ({ job_id: '1', status, position: 0, completed_skus: 0, total_skus: 0 });
  const done = { job_id: '1', total_skus: 0, successful: 0, results: {} };
  const answers = [reply(200, batch('processing')), gatewayError, noConnection, tooMany, reply(200, batch('completed')), gatewayError, reply(200, done)];
  const { outcome, asked } = await followed(() => waitForBatch(batch('queued') as Parameters<typeof waitForBatch>[0], () => {}), null, answers);
  expect(outcome).toMatchObject({ jobId: '1', totalSkus: 0, results: {}, failures: {} });
  expect(asked).toBe(7);
});
