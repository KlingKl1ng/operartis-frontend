// Runs of the tools: their states, how long they took, and what the counts say.
import type { Counts, Overview, Run } from '../api/types';
import { timeOf } from './time';

export const RUN_STATES = ['queued', 'processing', 'completed', 'failed', 'canceled'] as const;

/** Both spellings of "canceled" are one state. */
export const stateOf = (status: string | null | undefined): string => {
  const state = String(status ?? '').trim().toLowerCase();
  return state === 'cancelled' ? 'canceled' : state;
};
export function countStates(values: Counts | null | undefined): Array<[state: string, count: number]> {
  const counts = new Map<string, number>();
  for (const [status, count] of Object.entries(values ?? {})) counts.set(stateOf(status), (counts.get(stateOf(status)) ?? 0) + Number(count));
  return [...counts];
}
export const isGoing = (run: Run) => ['queued', 'processing', 'pending'].includes(stateOf(run.status));

/** How long a finished run took, in milliseconds. */
export function duration(run: Run): number | null {
  const start = timeOf(run.started_at || run.created_at);
  const end = timeOf(run.completed_at);
  return start !== null && end !== null && end >= start ? end - start : null;
}

/** In whole percent. One failed run among a thousand is still not "100%". */
const share = (counts: Counts) => {
  const failed = counts.failed_jobs ?? 0;
  const finished = (counts.completed_jobs ?? 0) + failed;
  return finished ? Math.min(failed ? 99 : 100, Math.round(((counts.completed_jobs ?? 0) / finished) * 100)) : null;
};
/** The last period in figures, beside the one before. */
export function period({ period: now, previous_period: before, period_days: days, metrics, retention_days }: Overview) {
  const rate = share(now);
  const rateBefore = share(before);
  return {
    days: days || 30,
    runs: now.jobs ?? 0,
    /** In percent of the runs before; null when there were none. */
    change: before.jobs ? Math.round((((now.jobs ?? 0) - before.jobs) / before.jobs) * 100) : null,
    completed: now.completed_jobs ?? 0,
    finished: (now.completed_jobs ?? 0) + (now.failed_jobs ?? 0),
    failed: now.failed_jobs ?? 0,
    rate,
    /** In percentage points. */
    rateChange: rate !== null && rateBefore !== null ? rate - rateBefore : null,
    total: metrics.jobs ?? 0,
    active: metrics.active_jobs ?? 0,
    files: metrics.reports_available ?? 0,
    kept: retention_days || 180,
  };
}
export type Period = ReturnType<typeof period>;
