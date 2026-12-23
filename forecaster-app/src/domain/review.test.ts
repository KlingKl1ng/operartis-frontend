import { describe, expect, test } from 'vitest';
import { changedPreparation, deriveReview, frequencyChangeDisablesCalendar, reviewSignatures, sourceAnalysis, type ReviewState } from './review';
import type { ForecastSource, Preparation, PreparationMethod, PreviewReview, ReviewItem } from './types';

describe('review of a source', () => {
  const derive = deriveReview;
  const file = new File([], 'sales.csv');
  type ReviewedSource = Pick<ForecastSource, 'file' | 'format' | 'mapping'> & { preparation: Preparation };
  const source: ReviewedSource = { file, format: 'vertical', mapping: { sku: 'ID', date: 'Date', value: 'Quantity' }, preparation: { frequency: 'daily', method: 'forward', overrides: {} } };
  const item = (id: string, method: PreparationMethod, suggested?: PreparationMethod): ReviewItem => ({ id, method, suggested, missing: 0, unresolved: 0 });
  const data: PreviewReview = {
    valid: true, missing_count: 2, period_count: 7, item_count: 1, frequency: 'daily', policy: source.preparation, items: [item('A', 'forward')], records: [],
    empty_count: 2, absent_periods: 0, unresolved: 0,
  };
  const state: ReviewState = { file, frequencySelection: 'daily', mappingSignature: JSON.stringify([source.mapping, source.format]), signature: JSON.stringify([source.mapping, source.preparation, source.format, null]), data };

  test('handling changes retain the review while blocking stale confirmation and export', () => {
    const next: ReviewedSource = { ...source, preparation: { ...source.preparation, overrides: { A: 'interpolation' } } };
    const pending = derive(next, state, '');
    expect(pending.review).toBe(data);
    expect(pending.displayReview!.items[0].method).toBe('interpolation');
    expect(pending.reviewUpdating).toBe(true);
    expect(pending.info.valid).toBe(false);
    const finished = derive(next, { ...state, signature: JSON.stringify([next.mapping, next.preparation, next.format, null]) }, '');
    expect(finished.reviewCurrent).toBe(true);
    expect(finished.info.valid).toBe(true);
  });

  test('auto suggestion previews item recommendations without replacing manual choices', () => {
    const next: ReviewedSource = { ...source, preparation: { ...source.preparation, auto_suggest: true, method: 'none', overrides: { A: 'backward', B: 'none' } } };
    const prior = { ...state, data: { ...data, items: [item('A', 'forward', 'interpolation'), item('B', 'none', 'seasonal'), item('C', 'none', 'interpolation'), item('D', 'none', 'none')] } };
    const result = derive(next, prior, '');
    expect(result.displayReview!.items.map((item) => item.method)).toStrictEqual(['backward', 'none', 'interpolation', 'none']);
    expect(result.info.valid).toBe(false);
    expect(result.displayReview!.policy.auto_suggest).toBe(true);
  });

  test('failed updates retain controls but cannot confirm stale prepared data', () => {
    const failed = derive(source, state, 'Unable to scan');
    expect(failed.review).toBe(data);
    expect(failed.info.valid).toBe(false);
    expect(failed.reviewUpdating).toBe(false);
  });

  test('different files and column mappings never inherit the previous review', () => {
    for (const next of [{ ...source, file: new File([], 'sales.csv') }, { ...source, mapping: { ...source.mapping, value: 'Other' } }, { ...source, format: 'horizontal' }] as ReviewedSource[]) {
      const result = derive(next, state, '');
      expect(result.review).toBe(null);
      expect(result.info.valid).toBe(false);
    }
  });

  test('automatic frequency label stays stable while a handling change is scanned', () => {
    const automatic: ReviewedSource = { ...source, preparation: { ...source.preparation, frequency: null, method: 'interpolation' } };
    const result = derive(automatic, { ...state, frequencySelection: null }, '');
    expect(result.reviewCurrent).toBe(false);
    expect(result.detectedFrequency).toBe('daily');
    expect(derive({ ...automatic, preparation: { ...automatic.preparation, frequency: 'weekly' } }, state, '').detectedFrequency).toBe(null);
  });

  test('handling requires a successfully checked calendar and unlocks after recovery', () => {
    expect(derive(source, state, '').handlingLocked).toBe(false);
    expect(derive(source, state, 'Calendar mismatch').handlingLocked).toBe(true);
    const changed: ReviewedSource = { ...source, preparation: { ...source.preparation, frequency: 'weekly' } };
    expect(derive(changed, state, '').handlingLocked).toBe(true);
    const automatic: ReviewedSource = { ...source, preparation: { ...source.preparation, frequency: null } };
    expect(derive(automatic, state, '').handlingLocked).toBe(true);
    expect(derive(automatic, { ...state, frequencySelection: null }, '').handlingLocked).toBe(false);
    const methodChanged: ReviewedSource = { ...source, preparation: { ...source.preparation, method: 'interpolation' } };
    expect(derive(methodChanged, state, '').handlingLocked).toBe(false);
  });

  test('a confirmed source carries its last period and the plan of its drivers', () => {
    const planned: PreviewReview = {
      ...data, records: ['2026-01-02', '2026-01-03', '2026-01-01'].map((ds) => ({ unique_id: 'A', ds })),
      drivers: { columns: [{ name: 'Price', type: 'level' }], scale: 'units', planned_periods: 6 },
    };
    const withDrivers: ReviewedSource & Pick<ForecastSource, 'drivers'> = { ...source, drivers: { columns: [{ header: 'Price' }] } };
    const current = derive(withDrivers, { ...state, ...reviewSignatures(withDrivers), data: planned }, '');
    expect(sourceAnalysis(withDrivers, current)).toStrictEqual({ valid: true, count: 7, items: 1, frequency: 'daily', lastDate: '2026-01-03', plannedPeriods: { most: 6, fewest: 6 } });
    const stale = derive(withDrivers, { ...state, data: planned }, '');
    expect(sourceAnalysis(withDrivers, stale)).toStrictEqual({ valid: false, count: 7, items: 1, frequency: 'daily', lastDate: '2026-01-03', plannedPeriods: null });
  });

  test('the signature changes with everything that decides the review', () => {
    const { signature, mappingSignature } = reviewSignatures(source);
    expect(signature).toBe(state.signature);
    expect(mappingSignature).toBe(state.mappingSignature);
    expect(reviewSignatures({ ...source, drivers: { columns: [{ header: 'Price' }] } }).signature).not.toBe(signature);
    expect(reviewSignatures(null)).toStrictEqual({ mappingSignature: '', signature: '' });
  });
});

describe('changes of the preparation', () => {
  test('handling edits invalidate confirmation but explicit confirmation can restore it', () => {
    let preparation: Preparation = { frequency: 'daily', frequency_confirmed: true, method: 'forward' };
    const policy = preparation;
    const update = (patch: Partial<Preparation>) => { preparation = changedPreparation(preparation, policy, patch); };
    update({ method: 'interpolation' });
    expect(preparation.frequency_confirmed).toBe(false);
    update({ frequency_confirmed: true });
    expect(preparation.frequency_confirmed).toBe(true);
    update({ overrides: { A: 'backward' } });
    expect(preparation.frequency_confirmed).toBe(false);
  });

  test('a frequency other than daily switches the calendar off with its decisions', () => {
    const calendar = { enabled: true, start: '2026-01-01', end: '2026-12-31', weekdays: [0], ids: [], exceptions: [] };
    const current: Preparation = { frequency: 'daily', operating_calendar: calendar, calendar_sales_resolutions: { A: { '2026-01-04': 'closed' } } };
    const weekly = changedPreparation(current, null, { frequency: 'weekly' });
    expect(weekly.operating_calendar).toStrictEqual({ ...calendar, enabled: false });
    expect(weekly.calendar_sales_resolutions).toStrictEqual({});
    expect(changedPreparation(current, null, { frequency: null }).operating_calendar!.enabled).toBe(false);
    expect(changedPreparation(current, null, { frequency: 'business_daily' }).operating_calendar!.enabled).toBe(true);
    expect(changedPreparation(current, null, { method: 'zero' }).operating_calendar).toBe(calendar);
    expect(frequencyChangeDisablesCalendar({ frequency: 'weekly', operating_calendar: calendar })).toBe(false);
  });
});
