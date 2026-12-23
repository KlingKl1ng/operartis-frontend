// Saved scenarios: their versions and what the plan kept with each of them cost.
import type { SavedScenarioVersion } from './types';

/** The saved scenario the page shows, and its data as they were saved. */
export interface SavedState { id: string; name: string; versionId: string; versionNumber: number; snapshot: string }

export interface CostChange { difference: number; currency: string | undefined; against: number }

/** The cost against the nearest older version with a plan in the same currency; the newest version comes first. */
export function costChange(versions: SavedScenarioVersion[], index: number): CostChange | null {
  const plan = versions[index]?.latest_plan?.summary;
  const older = versions.slice(index + 1).find((version) => version.latest_plan?.summary.total_cost != null && version.latest_plan.summary.currency === plan?.currency);
  if (plan?.total_cost == null || !older) return null;
  const difference = plan.total_cost - older.latest_plan!.summary.total_cost!;
  return Math.abs(difference) < 0.005 ? null : { difference, currency: plan.currency, against: older.version_number };
}
