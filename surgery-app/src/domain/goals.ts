// What a planner weighs against each other, and how long the search may take.
import type { Goals, Scenario } from './types';

export type PresetId = 'balanced' | 'dueDates' | 'fullRooms' | 'stable';
/** What each preset changes from the balanced weights. */
export const PRESETS: Record<PresetId, Partial<Goals>> = {
  balanced: {},
  dueDates: { late_day: 60, waiting_day: 2 },
  fullRooms: { unscheduled: 250, unscheduled_minute: 0.6, overtime_minute: 0.75 },
  stable: { move_day: 180, move_room: 30, drop_planned: 600 },
};
export const BALANCED: Goals = {
  waiting_day: 1, late_day: 20, unscheduled: 100, unscheduled_minute: 0.25, overtime_minute: 1.5, ward_over_target: 20, move_day: 60, move_room: 10, drop_planned: 200,
};
export const presetGoals = (id: PresetId): Goals => ({ ...BALANCED, ...PRESETS[id] });
/** The preset the weights equal, or ``null`` when they were set by hand. */
export function presetOf(goals: Goals): PresetId | null {
  const same = (id: PresetId) => { const preset = presetGoals(id); return (Object.keys(BALANCED) as Array<keyof Goals>).every((key) => goals[key] === preset[key]); };
  return (Object.keys(PRESETS) as PresetId[]).find(same) ?? null;
}

export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

/** The weights a planner sets on the page, each with the step of its slider; the others follow the preset. */
export const GOALS: Array<[keyof Goals, number]> = [['late_day', 0.5], ['unscheduled', 5], ['overtime_minute', 0.25], ['ward_over_target', 1], ['move_day', 5]];
/** The range of a slider: up to four times the usual weight, and always up to the weight it has. */
export const mostOf = (key: keyof Goals, value: number) => Math.max(BALANCED[key] * 4, value);

export const SOLVE_SECONDS = [5, 10, 20, 30, 60, 120];
export const FROZEN_DAYS = [0, 1, 2, 3, 5, 7, 14];
/** The choices of a list, with the value the input has, wherever that came from. */
export const withOwn = (choices: number[], value: number) => [...new Set([...choices, value])].sort((a, b) => a - b);
export const patchPlanning = (scenario: Scenario, patch: Partial<Scenario['planning']>): Scenario => ({ ...scenario, planning: { ...scenario.planning, ...patch } });
