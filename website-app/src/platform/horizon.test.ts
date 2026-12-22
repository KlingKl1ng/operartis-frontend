import { describe, expect, it } from 'vitest';
import { CAPABILITIES, GROUPS } from '../site/modules';
import { ROW_COUNT, STEPS, nearestStep, placeOf } from './horizon';
import { platformText } from './text';

describe('the timeline', () => {
  it('has every tool once and runs from far ahead to today', () => {
    expect(STEPS.filter((step) => !step.planned).map((step) => step.key).sort()).toEqual(CAPABILITIES.flatMap((capability) => GROUPS[capability]).sort());
    STEPS.slice(1).forEach((step, index) => expect(step.at).toBeLessThan(STEPS[index].at));
  });

  it('keeps every block inside the timeline, around its own mark, and free of overlaps', () => {
    for (const step of STEPS) {
      expect(placeOf(step.from)).toBeGreaterThanOrEqual(0);
      expect(placeOf(step.to)).toBeLessThanOrEqual(1);
      expect(step.from).toBeGreaterThanOrEqual(step.at);
      expect(step.at).toBeGreaterThanOrEqual(step.to);
    }
    for (let row = 0; row < ROW_COUNT; row++) {
      const line = STEPS.filter((step) => step.row === row).sort((a, b) => b.from - a.from);
      line.slice(1).forEach((step, index) => expect(step.from).toBeLessThanOrEqual(line[index].to));
    }
  });

  it('finds the step under the pointer', () => {
    STEPS.forEach((step, index) => expect(nearestStep(placeOf(step.at))).toBe(index));
    expect(nearestStep(0)).toBe(0);
    expect(nearestStep(1)).toBe(STEPS.length - 1);
  });

  it('has a different question for every step in every language', () => {
    for (const { steps } of Object.values(platformText)) {
      expect(new Set(Object.values(steps).map((step) => step.question)).size).toBe(STEPS.length);
      expect(new Set(Object.values(steps).map((step) => step.distance)).size).toBe(STEPS.length);
    }
  });
});
