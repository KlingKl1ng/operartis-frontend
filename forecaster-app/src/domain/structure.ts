// Groups, sums and ratios: which columns can group the lines of a file, what is asked of the server,
// and the order in which the board shows what it calculated.
//
// The page adds nothing up itself. The server calculates every total, so the page, the Excel report and
// the API show the same figures; only the history shown before a run is put together here.
import { resultsOf, statementConfig } from './statement';
import type {
  CalculatedLine, CalculatedResult, Cell, ErrorFigures, ForecastResult, ForecastSource, SourceRatio, SourceStructure, StructureNode, StructurePlan, SubtotalSuggestion,
} from './types';

/** Groups cover one run, so a file with groups has at most this many lines. */
export const MAX_GROUPED_LINES = 100;
export const MAX_GROUP_LEVELS = 3;
export const MAX_RATIOS = 20;

type GroupedSource = Partial<Pick<ForecastSource, 'headers' | 'rows' | 'rawRows' | 'format' | 'mapping' | 'drivers' | 'structure'>>;

/** A column that says the same about a line in every row, and not something else about every line. */
export interface GroupColumn {
  header: string;
  /** What stands in it, in the order of the file. */
  values: string[];
  /** Line → value. */
  of: ReadonlyMap<string, string>;
}

const said = (cell: Cell, raw: Cell): string => String((typeof raw === 'number' && !/^\d{4}-\d{2}-\d{2}/.test(String(cell)) ? raw : cell) ?? '').trim();

/** The positions the lines, their dates and their values take, and those of the drivers. */
const takenColumns = (source: GroupedSource): Set<number> => {
  const headers = source.headers || [];
  const at = (header: string | undefined) => (header ? headers.indexOf(header) : -1);
  const { sku, date, value, start, end } = source.mapping || { sku: '' };
  const taken = new Set<number>([at(sku)]);
  if (source.format === 'vertical') {
    taken.add(at(date));
    taken.add(at(value));
    for (const driver of source.drivers?.columns || []) taken.add(at(driver.header));
  } else if (at(start) >= 0) for (let index = at(start); index <= at(end); index += 1) taken.add(index);
  return taken;
};

/** The columns that can group the lines. The server says no to a line that is in two groups, so such a column is not offered. */
export const groupColumns = (source: GroupedSource | null | undefined): GroupColumn[] => {
  const headers = source?.headers || [];
  const line = headers.indexOf(source?.mapping?.sku as string);
  if (!source || line < 0) return [];
  const taken = takenColumns(source);
  const names = headers.map((header) => String(header ?? '').trim());
  const ids = (source.rows || []).map((row) => String(row[line] ?? '').trim());
  const lines = new Set(ids.filter(Boolean)).size;
  return names.flatMap((header, column): GroupColumn[] => {
    if (!header || taken.has(column) || names.indexOf(header) !== names.lastIndexOf(header)) return [];
    const of = new Map<string, string>();
    for (const [index, row] of (source.rows || []).entries()) {
      const value = ids[index] ? said(row[column], source.rawRows?.[index]?.[column]) : '';
      if (!value) continue;
      const known = of.get(ids[index]);
      if (known != null && known !== value) return [];
      of.set(ids[index], value);
    }
    const values = [...new Set(of.values())];
    return values.length && values.length < Math.max(2, lines) ? [{ header, values, of }] : [];
  });
};

// Names of a column that says what is measured, in the languages of the site.
const MEASURE_COLUMN = /^(measure|metric|kpi|figure|key figure|what is measured|kind|unit|unit of measure|uom|kennzahl|messgröße|größe|merkmal|einheit|was wird gemessen|chỉ số|chỉ tiêu|đại lượng|đơn vị|đo gì)$/i;
/** The column whose values tell what may be added to what, where one is named so. */
export const suggestedMeasure = (columns: ReadonlyArray<GroupColumn>, groups: ReadonlyArray<string>): string | null => (
  columns.find((column) => !groups.includes(column.header) && column.values.length > 1 && MEASURE_COLUMN.test(column.header.normalize('NFC')))?.header ?? null
);

export const NO_STRUCTURE: SourceStructure = { groups: [], measure: null, add_up: false, apart: [], ratios: [], subtotals: {} };
export const ratioComplete = (ratio: SourceRatio, others: ReadonlyArray<SourceRatio> = []): boolean => (
  !!ratio.name.trim() && !!ratio.top && !!ratio.bottom && ratio.top !== ratio.bottom && !others.some((other) => other !== ratio && other.name.trim() === ratio.name.trim())
);

/** The names in the column of the lines. */
export const linesOfSource = (source: GroupedSource | null | undefined): Set<string> => {
  const at = (source?.headers || []).indexOf(source?.mapping?.sku as string);
  return new Set(at < 0 ? [] : (source!.rows || []).map((row) => String(row[at] ?? '').trim()).filter(Boolean));
};
/** The rows that are calculated and not forecast: the subtotals of the file, or the results of its P&L. */
export const calculatedNames = (structure: SourceStructure | null | undefined): Set<string> => (
  new Set([...Object.keys(structure?.subtotals || {}), ...resultsOf(structure?.statement?.rows || [])])
);

/** What the server is asked to group, add up and divide; null when that is nothing. */
export const structureConfig = (source: GroupedSource | null | undefined): SourceStructure | null => {
  const structure = source?.structure;
  if (!source || !structure) return null;
  const statement = structure.statement ? statementConfig(structure.statement, linesOfSource(source)) : null;
  if (statement) {
    const names = new Set(statement.rows.map((row) => row.line));
    const ratios = structure.ratios.filter((ratio) => ratioComplete(ratio, structure.ratios) && names.has(ratio.top) && names.has(ratio.bottom) && !names.has(ratio.name.trim()));
    return { ...NO_STRUCTURE, ratios: ratios.map((ratio) => ({ ...ratio, name: ratio.name.trim() })), statement };
  }
  if (structure.statement) return null;
  const taken = takenColumns(source);
  const names = (source.headers || []).map((header) => String(header ?? '').trim());
  const free = (header: string) => names.includes(header) && !taken.has(names.indexOf(header));
  const groups = structure.groups.filter(free);
  const measure = structure.measure && free(structure.measure) && !groups.includes(structure.measure) ? structure.measure : null;
  // Without the column that said what belongs together, nothing may be added up any more.
  const lost = !!structure.measure && !measure;
  const ratios = lost ? [] : structure.ratios.filter((ratio) => ratioComplete(ratio, structure.ratios)).map((ratio) => ({ ...ratio, name: ratio.name.trim() }));
  const config: SourceStructure = { groups, measure, add_up: structure.add_up && !lost, apart: lost ? [] : structure.apart, ratios, subtotals: structure.subtotals };
  return groups.length || measure || config.add_up || ratios.length || Object.keys(config.subtotals).length ? config : null;
};

/** The rows of the file that are sums already: the ones the server found, and those already taken as such. */
export const knownSubtotals = (found: ReadonlyArray<SubtotalSuggestion> | null | undefined, structure: SourceStructure | null | undefined): SubtotalSuggestion[] => {
  const lines = new Map(Object.entries(structure?.subtotals || {}));
  const names = new Set((found || []).map((item) => item.line));
  return [...(found || []), ...[...lines].filter(([line]) => !names.has(line)).map(([line, parts]) => ({ line, lines: parts }))];
};

/** Whether everything a run forecasts is added up in one total. */
export const addsEverythingUp = (structure: SourceStructure | null | undefined): boolean => !!structure && structure.add_up && !structure.measure && !structure.apart.length;

// --- What was calculated ---

export const linesOfCalculated = (item: Pick<CalculatedLine, 'role' | 'lines' | 'top' | 'bottom'>): string[] => (
  item.role !== 'ratio' ? item.lines || [] : [...new Set([...(item.top || []), ...(item.bottom || [])])]
);
/** The sum or ratio a result is; null for a line that was forecast. */
export const calculatedOf = (data: ForecastResult): CalculatedResult | null => ((data as Partial<CalculatedResult>).role ? data as CalculatedResult : null);
/** What stands behind the values of a result. */
export const unitOf = (data: ForecastResult): string => (calculatedOf(data)?.percent ? '%' : '');

const FIELDS = ['actual_history', 'final_fit', 'future_forecast', 'actual_train', 'actual_test', 'fitted', 'val_forecast', 'prepared_actual', 'set_aside_actual', 'actual', 'forecast', 'spread', 'bias', 'mae', 'rmse', 'value', 'before'];
const times100 = <Row extends object>(row: Row): Row => {
  const next = { ...row } as Record<string, unknown>;
  for (const name of FIELDS) if (typeof next[name] === 'number') next[name] = (next[name] as number) * 100;
  if (Array.isArray(next.quantiles)) next.quantiles = (next.quantiles as number[]).map((value) => value * 100);
  return next as Row;
};
const squared = <Row extends ErrorFigures>(row: Row): Row => ({ ...times100(row), ...(row.mse != null ? { mse: row.mse * 10000 } : {}) });
/** A result as the page shows it. A ratio in percent comes as 0.96 and is shown as 96. */
export const shownCalculated = (result: CalculatedResult): CalculatedResult => {
  if (!result.percent) return result;
  const summary = result.validation_summary;
  const backtest = result.error_backtest;
  const hundred = (value: number | null | undefined) => (value == null ? value : value * 100);
  return {
    ...result,
    value_decimals: 1,
    ...(result.upper_limit == null ? {} : { upper_limit: result.upper_limit * 100 }),
    mae_validation: hundred(result.mae_validation), rmse_validation: hundred(result.rmse_validation), resid_std: hundred(result.resid_std),
    mse_validation: result.mse_validation == null ? result.mse_validation : result.mse_validation * 10000,
    forecast_data: result.forecast_data?.map(times100),
    validation_data: result.validation_data?.map(times100),
    validation_forecasts: result.validation_forecasts?.map(times100),
    ...(summary ? { validation_summary: { ...summary, metrics_by_lead: summary.metrics_by_lead?.map(squared), ...(summary.all_forecasts ? { all_forecasts: summary.all_forecasts.map(times100) } : {}) } } : {}),
    ...(backtest ? { error_backtest: { ...times100(backtest), by_lead: backtest.by_lead?.map(times100) } } : {}),
    outlook: times100(result.outlook),
  };
};

type Histories = ReadonlyMap<string, ReadonlyArray<{ date: string; value: number | null }>>;
/** The history of every sum and ratio, for the board before a run. A period one of the lines does not know stays open. */
export const historiesOfPlan = (plan: StructurePlan | null | undefined, histories: Histories): Map<string, Array<{ date: string; value: number | null }>> => {
  const byDate = new Map([...histories].map(([line, list]) => [line, new Map(list.map((point) => [point.date, point.value]))]));
  const made = new Map<string, Array<{ date: string; value: number | null }>>();
  for (const item of plan?.calculated || []) {
    const sum = (lines: string[] | undefined, minus: string[] | undefined, date: string) => (lines || []).reduce<number | null>((all, line) => {
      const value = byDate.get(line)?.get(date);
      return all == null || value == null ? null : all + (minus?.includes(line) ? -value : value);
    }, 0);
    const dates = [...new Set(linesOfCalculated(item).flatMap((line) => (histories.get(line) || []).map((point) => point.date)))].sort();
    made.set(item.sku, dates.map((date) => {
      if (item.role !== 'ratio') return { date, value: sum(item.lines, item.minus, date) };
      const [top, bottom] = [sum(item.top, item.top_minus, date), sum(item.bottom, item.bottom_minus, date)];
      return { date, value: top == null || !bottom ? null : (top / bottom) * (item.percent ? 100 : 1) };
    }));
  }
  return made;
};

// --- The order of the board ---

/** One row of the tree: a line, something calculated, or the heading of a group that has no total or several. */
export interface TreeRow<Entry> {
  depth: number;
  /** The name inside its group: "Cold" rather than "Drinks / Cold". */
  label: string;
  /** The row of a line or of something calculated; missing for a heading. */
  entry?: Entry;
  calculated?: CalculatedLine;
  /** The group this row opens and closes. */
  group?: { key: string; name: string; open: boolean; lines: string[] };
}
export const groupKey = (node: StructureNode): string => JSON.stringify([node.path, node.name]);
export const groupKeys = (node: StructureNode | null | undefined): string[] => (
  (node?.items || []).flatMap((item) => (typeof item === 'string' ? [] : [groupKey(item), ...groupKeys(item)]))
);

/** What a sum or a ratio is called where its group stands above it. */
export const labelOf = (item: CalculatedLine, node: StructureNode): string => {
  if (node.name == null) return item.sku;
  if (item.role === 'ratio') return item.ratio || item.sku;
  if (item.measure) return item.measure;
  if (item.parts) return item.sku;
  return item.sku.replace(/( \(calculated\))+$/, '') === node.path.join(' / ') ? node.name : item.sku;
};

/**
 * The rows of the board from top to bottom, totals above their lines, and all lines found.
 * `order` sorts what stands side by side in a group. A search opens every group.
 */
export function treeRows<Entry>({ plan, entryOf, order, closed, query = '' }: {
  plan: StructurePlan; entryOf: (sku: string) => Entry | undefined; order: (siblings: Array<{ sku: string; entry?: Entry }>) => string[]; closed: ReadonlySet<string>; query?: string;
}): { rows: Array<TreeRow<Entry>>; lines: string[] } {
  const items = new Map(plan.calculated.map((item) => [item.sku, item]));
  const wanted = query.trim().toLowerCase();
  const matches = (name: string) => !wanted || name.toLowerCase().includes(wanted);
  const lines: string[] = [];

  const walk = (node: StructureNode, depth: number, all: boolean, hidden: boolean): Array<TreeRow<Entry>> => {
    const whole = all || (node.name != null && matches(node.name));
    // Siblings are sorted by a name of their own: a group goes by its first total.
    const children = new Map<string, string | StructureNode>();
    for (const item of node.items) children.set(typeof item === 'string' ? item : item.calculated[0] ?? groupKey(item), item);
    const sorted = order([...children.keys()].map((sku) => ({ sku, entry: entryOf(sku) }))).map((sku) => children.get(sku)!);
    const key = groupKey(node);
    const first = lines.length;
    const open = node.name == null || !!wanted || !closed.has(key);
    const calculated = node.calculated.map((sku) => items.get(sku)!).filter(Boolean);
    const [head] = calculated;
    // A total named like its group stands for it. So does a result of a P&L, whose ratios then stand in it.
    const single = node.name != null && !!head && head.role !== 'ratio' && (calculated.length === 1 || !!head.parts) && labelOf(head, node) === node.name;
    const inside = node.name == null ? depth : depth + 1;
    const below = sorted.flatMap((item) => {
      if (typeof item !== 'string') return walk(item, inside, whole, hidden || !open);
      if (!whole && !matches(item)) return [];
      lines.push(item);
      const entry = entryOf(item);
      return !open || hidden || !entry ? [] : [{ depth: inside, label: item, entry }];
    });
    const own = calculated.filter((item) => whole || below.length || matches(item.sku));
    if (hidden || (!whole && !own.length && !below.length)) return [];
    const group = node.name == null ? undefined : { key, name: node.name, open, lines: lines.slice(first) };
    const shown = (item: CalculatedLine, at: number, more = {}): Array<TreeRow<Entry>> => {
      const entry = entryOf(item.sku);
      return entry ? [{ depth: at, label: labelOf(item, node), entry, calculated: item, ...more }] : [];
    };
    if (single) return [...shown(head, depth, { group }), ...(open ? calculated.slice(1).flatMap((item) => (whole || below.length || matches(item.sku) ? shown(item, inside) : [])) : []), ...below];
    const totals = (node.name == null && wanted ? own.filter((item) => matches(item.sku)) : calculated).flatMap((item) => shown(item, inside));
    // A ratio of a P&L that belongs to no result, such as revenue per head, stands below the results.
    if (!group && calculated.length && calculated.every((item) => item.top_line)) return [...below, ...totals];
    return group ? [{ depth, label: node.name!, group }, ...totals, ...below] : [...totals, ...below];
  };
  return { rows: walk(plan.outline, 0, !wanted, false), lines };
}
