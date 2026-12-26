// What a forecast is for: sales, production, finance or anything else.
//
// A type is a set of starting values and words. It never switches to another engine,
// and every setting it starts from can be changed for a run.
import { readStored, writeStored } from './jobs';
import type { DetectedFrequency, ForecastType, ForecastResult, ModelChoice, SourceStructure, TemplateId, ValueDomain } from './types';

export interface ForecastTypeSettings {
  /** The values the forecast may reach at first. */
  valueDomain: ValueDomain;
  /** Models for lines with many periods without a sale: only a product has those. */
  slowMovers: boolean;
  /** What becomes the forecast at first: the best model, or all of them together. */
  modelChoice: ModelChoice;
  /** How many periods ahead at first; 6 where nothing is said. */
  horizons: Partial<Record<DetectedFrequency, number>>;
  /** The sample files; the first one opens first. */
  templates: Array<{ id: TemplateId; file: string; structure?: SourceStructure }>;
  /** All lines count in one unit that adds up over the whole file. */
  addsUp: boolean;
  /** The errors of all lines are in one unit, so an average over them says something. */
  oneUnit: boolean;
  /** What stands for the coming periods of a line: their sum, or their average where a sum may mean nothing. */
  sums: boolean;
  /** Rates found in the file are held to 100 % at first. */
  limitsRates: boolean;
  /** Empty cells often mean that nothing was booked, so this is asked once for all lines. */
  emptyIsNothing: boolean;
}

export const FORECAST_TYPE_SETTINGS: Record<ForecastType, ForecastTypeSettings> = {
  sales: {
    valueDomain: 'nonnegative', slowMovers: true, modelChoice: 'best', horizons: {}, addsUp: true, oneUnit: true, sums: true, limitsRates: false, emptyIsNothing: false,
    templates: [
      { id: 'vertical', file: 'Template-Vertical-Format.xlsx' }, { id: 'drivers', file: 'Template-Vertical-Drivers.xlsx' }, { id: 'horizontal', file: 'Template-Horizontal-Format.xlsx' },
      { id: 'groups', file: 'Template-Sales-Groups.xlsx', structure: { groups: ['Category', 'Product group'], measure: null, add_up: true, apart: [], ratios: [], subtotals: {} } },
    ],
  },
  production: {
    valueDomain: 'nonnegative', slowMovers: false, modelChoice: 'best', horizons: {}, addsUp: false, oneUnit: false, sums: false, limitsRates: true, emptyIsNothing: false,
    templates: [
      { id: 'horizontal', file: 'Template-Production-Horizontal.xlsx' }, { id: 'vertical', file: 'Template-Production-Vertical.xlsx' }, { id: 'drivers', file: 'Template-Production-Drivers.xlsx' },
      {
        id: 'groups', file: 'Template-Production-Groups.xlsx',
        structure: { groups: ['Plant', 'Machine'], measure: 'What is measured', add_up: true, apart: [], ratios: [{ name: 'Yield', top: 'Good output', bottom: 'Input', percent: true }], subtotals: {} },
      },
    ],
  },
  finance: {
    valueDomain: 'signed', slowMovers: false, modelChoice: 'combined', horizons: { monthly: 12, quarterly: 4 }, addsUp: false, oneUnit: true, sums: true, limitsRates: false, emptyIsNothing: true,
    templates: [
      { id: 'statement', file: 'Template-Finance-PnL.xlsx' }, { id: 'horizontal', file: 'Template-Finance-Horizontal.xlsx' }, { id: 'vertical', file: 'Template-Finance-Vertical.xlsx' }, { id: 'drivers', file: 'Template-Finance-Drivers.xlsx' },
    ],
  },
  other: {
    valueDomain: 'auto', slowMovers: false, modelChoice: 'best', horizons: {}, addsUp: false, oneUnit: false, sums: false, limitsRates: false, emptyIsNothing: false,
    templates: [
      { id: 'horizontal', file: 'Template-Other-Horizontal.xlsx' }, { id: 'vertical', file: 'Template-Other-Vertical.xlsx' },
    ],
  },
};
/** All models together were tested against the best one on monthly and quarterly figures; other files start with the best model. */
const COMBINED_TESTED_ON: ReadonlySet<DetectedFrequency> = new Set(['monthly', 'quarterly']);
export const startingChoiceOf = (type: ForecastType, frequency: DetectedFrequency): ModelChoice => (
  COMBINED_TESTED_ON.has(frequency) ? FORECAST_TYPE_SETTINGS[type].modelChoice : 'best'
);
export const FORECAST_TYPES = Object.keys(FORECAST_TYPE_SETTINGS) as ForecastType[];
export const DEFAULT_FORECAST_TYPE: ForecastType = 'sales';

/** Sales when nothing is said: every file and run was that before there were types. */
export const normalizeForecastType = (value: unknown): ForecastType => (
  FORECAST_TYPES.includes(value as ForecastType) ? value as ForecastType : DEFAULT_FORECAST_TYPE
);

// The choice of the last visit.
export const FORECAST_TYPE_KEY = 'fc-forecast-type-v1';
export const readForecastType = (): ForecastType => normalizeForecastType(readStored(FORECAST_TYPE_KEY));
export const writeForecastType = (type: ForecastType): void => writeStored(FORECAST_TYPE_KEY, type);

/** The sample file of a type in a layout; the type's first one where it has none in that layout. */
export const templateOf = (type: ForecastType, id?: TemplateId | null) => {
  const { templates } = FORECAST_TYPE_SETTINGS[type];
  return templates.find((template) => template.id === id) ?? templates[0];
};

/** How many periods the first forecast of a file goes ahead: never more than half of its history. */
export const firstHorizonOf = (type: ForecastType, frequency: DetectedFrequency, count: number, most = Infinity): number => (
  Math.min(FORECAST_TYPE_SETTINGS[type].horizons[frequency] ?? 6, Math.floor(count / 2), most)
);

// --- Values below zero ---

type Values = ReadonlyArray<{ value: number | null }>;

/** How many values below zero the history of the lines to forecast has, and in how many lines. */
export const belowZero = (histories: ReadonlyMap<string, Values>, ids: ReadonlyArray<string>): { values: number; lines: number } => {
  let values = 0;
  let lines = 0;
  for (const id of ids) {
    const found = (histories.get(id) || []).filter((point) => point.value != null && point.value < 0).length;
    values += found;
    if (found) lines += 1;
  }
  return { values, lines };
};

// --- Rates ---

// Words for a share of a whole, in the languages of the site. English and Vietnamese ones count as whole words
// only ("separate" is no rate); German ones also end a longer word (Ausschussquote). A margin or a share is not
// among them: in a P&L both are amounts of money, unless a % stands beside them.
const RATE_WORDS = /%|(?:^|[^\p{L}])(?:rate|ratio|percent|percentage|yield|oee|utili[sz]ation|efficiency|availability|tỷ lệ|tỉ lệ|tỷ suất|hiệu suất)(?!\p{L})|(?:quote|anteil|ausbeute|auslastung|verfügbarkeit|wirkungsgrad|nutzungsgrad)(?!\p{L})/iu;

/**
 * The value a line cannot exceed because it is a share of a whole: 1 for 0.97, 100 for 97 percent.
 * Null for any other line. A share is known by its values alone only when they lie between 0 and 1.
 */
export const rateLimitOf = (name: string, history: Values): number | null => {
  const values = history.map((point) => point.value).filter((value): value is number => value != null && Number.isFinite(value));
  if (!values.length || values.some((value) => value < 0)) return null;
  const most = Math.max(...values);
  const broken = values.some((value) => !Number.isInteger(value));
  const named = RATE_WORDS.test(name.normalize('NFC'));
  if (most <= 1 && broken) return named || most >= 0.5 ? 1 : null;
  return named && most <= 100 && most > 1 ? 100 : null;
};
/** The rates of a file with the limit of each. */
export const rateLimitsOf = (histories: ReadonlyMap<string, Values>): Map<string, number> => {
  const limits = new Map<string, number>();
  for (const [id, history] of histories) {
    const limit = rateLimitOf(id, history);
    if (limit != null) limits.set(id, limit);
  }
  return limits;
};

/** Whether the coming periods of a line stand as their average: always in some types, and for a rate in all but sales. */
export const showsAverage = (type: ForecastType, result: Pick<ForecastResult, 'sku' | 'forecast_data'>): boolean => {
  if (!FORECAST_TYPE_SETTINGS[type].sums) return true;
  if (type === 'sales') return false;
  return rateLimitOf(String(result.sku), (result.forecast_data || []).map((point) => ({ value: point.actual_history ?? point.prepared_actual ?? null }))) != null;
};

/** What a run says about its type. The limits go only with the lines of the run that are held to them. */
export const typeFields = (
  type: ForecastType, lines: ReadonlyArray<string>, rates: ReadonlyMap<string, number>, held: ReadonlySet<string>,
): Array<[string, string]> => {
  const limits = lines.filter((line) => held.has(line) && rates.has(line)).map((line) => [line, rates.get(line)]);
  return [['forecast_type', type], ...(limits.length ? [['upper_limits', JSON.stringify(Object.fromEntries(limits))] as [string, string]] : [])];
};
