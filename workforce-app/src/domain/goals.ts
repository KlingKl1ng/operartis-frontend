// What a planner weighs. A person missing below the minimum is not among it, because that always comes first.
import type { Goals, Scenario } from './types';

export type GoalKey = Exclude<keyof Goals, 'minimum_staffing' | 'changes'>;
/** Each goal with its usual weight. */
export const GOALS: Array<[GoalKey, number]> = [
  ['preferred_staffing', 50], ['extra_staffing', 30], ['target_hours', 20], ['ergonomics', 15], ['wishes', 10], ['rotation', 20], ['fairness', 10],
];
/** The goals this input can have: following a rotation is one only where there is a rotation. */
export const goalsOf = (scenario: Scenario) => GOALS.filter(([key]) => key !== 'rotation' || (scenario.rotations ?? []).length > 0);
export const weightOf = (scenario: Scenario, key: GoalKey) => scenario.goals[key] ?? GOALS.find(([name]) => name === key)![1];

/** The goal with the largest weight, the first one of equal ones; none when nothing is weighed. */
export function firstGoal(scenario: Scenario): GoalKey | null {
  let best: GoalKey | null = null;
  for (const [key] of goalsOf(scenario)) if (weightOf(scenario, key) > (best ? weightOf(scenario, best) : 0)) best = key;
  return best;
}
/** The range of a slider: up to four times the usual weight, and always up to the weight it has. */
export const sliderOf = (base: number, value: number) => ({ max: Math.max(base * 4, value), step: Math.max(1, Math.round(base / 10)) });

export const SOLVE_SECONDS = [10, 30, 60, 120, 300];
