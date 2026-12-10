import { describe, expect, it } from 'vitest';
import { demandModelOf, pathGroupOf } from './inventory';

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
