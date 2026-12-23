// The colours of the shifts. A shift keeps the colour of its place in the input, so it looks the same in every view and
// whatever is filtered. Past the last colour shifts are grey; the letters on them tell them apart.
import { SERIES } from '../../../app-shared/look/series';
import type { Scenario } from './types';

const OTHER = { light: '#6b7378', dark: '#8b949a' };

export function shiftColor(scenario: Pick<Scenario, 'shifts'>, shiftId: string, dark: boolean): string {
  const tone = dark ? 'dark' : 'light';
  return SERIES[tone][scenario.shifts.findIndex((shift) => shift.id === shiftId)] ?? OTHER[tone];
}
