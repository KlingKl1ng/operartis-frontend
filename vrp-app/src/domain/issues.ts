// What the server's checks found: before the plan in the data, after it in the plan itself.
import type { DataKind, ScenarioCheck, ServerIssue, Solution } from './types';

export interface Issue {
  id: string;
  /** 'note': nothing to look at, only what is still to come. */
  tone: 'error' | 'warning' | 'note';
  /** In English, as the server wrote it. */
  message: string;
  /** The row it is about. */
  kind: DataKind | null;
  entity: string | null;
}

const KIND: Record<string, DataKind> = { customer: 'customers', depot: 'depots', vehicle: 'vehicles', vehicle_type: 'vehicleTypes' };

const fromServer = (issue: ServerIssue, index: number): Issue => ({
  id: `${issue.code}-${issue.entity_id ?? ''}-${index}`,
  tone: issue.code === 'matrix_check_deferred' ? 'note' : issue.severity,
  message: issue.message,
  kind: issue.entity_id && issue.entity_type ? KIND[issue.entity_type] ?? null : null,
  entity: issue.entity_id ?? null,
});

const fromVerifier = (tone: Issue['tone']) => (found: Record<string, unknown>, index: number): Issue => ({
  id: `${tone}-${index}-${String(found.code ?? '')}`,
  tone,
  message: String(found.message ?? (tone === 'error' ? 'The independent verifier rejected part of the solution.' : 'The solution has a verification warning.')),
  kind: null,
  entity: null,
});

/** Errors first. Customers the plan leaves out are not in here: the page lists them with their reasons. */
export function issuesOf(check: ScenarioCheck | null, solution: Solution | null): Issue[] {
  const found = [
    ...(check?.errors ?? []).map(fromServer),
    ...(check?.warnings ?? []).map(fromServer),
    ...(solution?.verification.errors ?? []).map(fromVerifier('error')),
    ...(solution?.verification.warnings ?? []).map(fromVerifier('warning')),
  ];
  const order = { error: 0, warning: 1, note: 2 };
  return found.sort((a, b) => order[a.tone] - order[b.tone]);
}
