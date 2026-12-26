// The review of a file while its settings change: the last answer of the
// server stays on screen, but only an answer for the settings as they are now
// lets the user confirm.
import { structureConfig } from './structure';
import type { DetectedFrequency, Frequency, ForecastSource, Preparation, PreviewReview, SourceAnalysis } from './types';

type ReviewedSource = Pick<ForecastSource, 'file' | 'format' | 'mapping' | 'preparation' | 'drivers'> & Partial<Pick<ForecastSource, 'structure' | 'headers' | 'forecastType'>>;

/** What the mapping of a source is, and all that decides its review. */
export const reviewSignatures = (source: Omit<ReviewedSource, 'file'> | null | undefined): { mappingSignature: string; signature: string } => ({
  mappingSignature: source ? JSON.stringify([source.mapping, source.format]) : '',
  // The drivers are part of it: they decide which rows are history and which are plans.
  // So are the groups: a row that is a total has no gaps of its own to decide about.
  // A finance file is also looked at as a P&L.
  signature: source ? JSON.stringify([source.mapping, source.preparation, source.format, source.drivers || null, ...(structureConfig(source) ? [structureConfig(source)] : []), ...(source.forecastType === 'finance' ? ['finance'] : [])]) : '',
});

/** An answer of POST /data/preview with what was asked. */
export interface ReviewState {
  file: File;
  mappingSignature: string;
  signature: string;
  /** The frequency that was chosen; null for automatic detection. */
  frequencySelection: Frequency | null;
  data: PreviewReview;
}
export interface DerivedReview {
  /** The last review of this file and mapping, also while a change is being checked. */
  review: PreviewReview | null;
  /** The same with the changed settings already in it. */
  displayReview: PreviewReview | null;
  /** Whether the review is for the settings as they are now. */
  reviewCurrent: boolean;
  reviewUpdating: boolean;
  info: { valid: boolean; count: number; items: number; frequency?: DetectedFrequency };
  detectedFrequency: Frequency | null;
  handlingLocked: boolean;
}
export const deriveReview = (source: ReviewedSource | null | undefined, reviewState: ReviewState | null | undefined, reviewError: string | null | undefined): DerivedReview => {
  const { mappingSignature, signature } = reviewSignatures(source);
  // Keep the mounted review and preview while new handling rules are scanned.
  // Only a response for the exact current rules may enable confirmation/export.
  const review = reviewState && reviewState.file === source?.file && reviewState.mappingSignature === mappingSignature ? reviewState.data : null;
  const reviewCurrent = !!review && reviewState!.signature === signature;
  const handlingLocked = !!reviewError || !review || (reviewState!.frequencySelection ?? null) !== (source?.preparation?.frequency ?? null);
  const detectedFrequency = review && reviewState!.frequencySelection == null && source?.preparation?.frequency == null ? review.frequency : null;
  const reviewUpdating = !!review && !reviewCurrent && !reviewError;
  const draftPolicy = source?.preparation || review?.policy;
  const displayReview = review && !reviewCurrent
    ? { ...review, policy: { ...review.policy, ...draftPolicy }, items: review.items.map((item) => ({ ...item, method: draftPolicy?.overrides?.[item.id] || (draftPolicy?.auto_suggest ? item.suggested : draftPolicy?.method || review.policy.method) })) }
    : review;
  const info = review
    ? { valid: reviewCurrent && !reviewError && review.valid, count: review.period_count, items: review.item_count, frequency: review.frequency }
    : { valid: false, count: 0, items: 0 };
  return { review, displayReview, reviewCurrent, reviewUpdating, info, detectedFrequency, handlingLocked };
};

/** What a confirmed source says about its data: periods, products, the last period and how far the drivers are planned. */
export const sourceAnalysis = (source: Pick<ForecastSource, 'drivers'>, { review, reviewCurrent, info }: Pick<DerivedReview, 'review' | 'reviewCurrent' | 'info'>): SourceAnalysis => ({
  ...info,
  lastDate: (review?.records || []).reduce((last, row) => (row.ds > last ? row.ds : last), ''),
  plannedPeriods: reviewCurrent && review?.drivers && source.drivers?.columns?.length
    ? { most: review.drivers.planned_periods, fewest: review.drivers.planned_periods_fewest ?? review.drivers.planned_periods }
    : null,
  ...(reviewCurrent && review?.structure ? { structure: review.structure } : {}),
});

/** An operating calendar needs daily data: a change to another frequency switches it off. */
export const frequencyChangeDisablesCalendar = (patch: Partial<Preparation>): boolean => (
  Object.prototype.hasOwnProperty.call(patch, 'frequency') && !patch.operating_calendar && !['daily', 'business_daily'].includes(patch.frequency as string)
);
/** The preparation after a change. It asks for a new confirmation, unless the change is the confirmation. */
export const changedPreparation = (current: Preparation | null | undefined, reviewPolicy: Preparation | null | undefined, patch: Partial<Preparation>): Preparation => {
  const preparation: Preparation = {
    ...reviewPolicy, ...current,
    calendar_conflicts_seen: reviewPolicy?.calendar_conflicts_seen || current?.calendar_conflicts_seen || {},
    frequency: current?.frequency ?? null, frequency_confirmed: false, ...patch,
  };
  // A frequency change must not leave an incompatible calendar active.
  // Auto detection also needs the original intervals, without calendar expansion.
  if (frequencyChangeDisablesCalendar(patch) && preparation.operating_calendar) {
    preparation.operating_calendar = { ...preparation.operating_calendar, enabled: false };
    preparation.calendar_sales_resolutions = {};
  }
  return preparation;
};
