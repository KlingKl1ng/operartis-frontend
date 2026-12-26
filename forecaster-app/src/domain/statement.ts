// A P&L: which rows make up which result, with what sign, and how its table is shown.
//
// The server reads a P&L from the figures of a file and calculates everything (backend/forecasting/statement.py).
// Here the rows are changed by the user, read from a sheet "Structure", and put into words.
import { utils, type WorkBook } from 'xlsx';
import type { OverTime, SourceRatio, SourceStatement, StatementColumn, StatementRow, StatementSuggestion, StatementTable, StatementTableRow, StatementView } from './types';

type Rows = ReadonlyArray<StatementRow>;

export const lineRow = (line: string): StatementRow => ({ line, in: null, sign: 1, total: false, over_time: 'sum' });
export const resultsOf = (rows: Rows): string[] => rows.filter((row) => row.total).map((row) => row.line);
export const partsOf = (rows: Rows, result: string): StatementRow[] => rows.filter((row) => row.in === result);

/** Every row below a result, through the results in it. */
export const rowsBelow = (rows: Rows, result: string, above: ReadonlyArray<string> = []): string[] => (
  above.includes(result) ? [] : partsOf(rows, result).flatMap((row) => [row.line, ...(row.total ? rowsBelow(rows, row.line, [...above, result]) : [])])
);

/** The lines a row rests on, each with the sign it has in it. */
export const linesWithSigns = (rows: Rows, name: string, above: ReadonlyArray<string> = []): Map<string, 1 | -1> => {
  if (!rows.some((row) => row.line === name && row.total) || above.includes(name)) return new Map([[name, 1]]);
  return new Map(partsOf(rows, name).flatMap((row) => [...linesWithSigns(rows, row.line, [...above, name])].map(([line, sign]): [string, 1 | -1] => [line, (sign * row.sign) as 1 | -1])));
};

/** The result everything runs into: the last one that belongs to no other. */
export const mainResult = (rows: Rows): string | null => rows.filter((row) => row.total && row.in == null).at(-1)?.line ?? null;

/** A result the file does not have stands below the last row it is made of. The rows of the file keep their order. */
export const arranged = (rows: Rows, inFile: ReadonlySet<string>): StatementRow[] => {
  const order = [...rows];
  const depth = (row: StatementRow, seen = 0): number => { const up = seen > rows.length ? null : rows.find((other) => other.line === row.in); return up ? 1 + depth(up, seen + 1) : 0; };
  // The innermost first: a result stands below the results in it.
  for (const result of rows.filter((row) => row.total && !inFile.has(row.line)).sort((a, b) => depth(b) - depth(a))) {
    order.splice(order.indexOf(result), 1);
    order.splice(order.reduce((last, row, at) => (row.in === result.line ? at + 1 : last), 0) || order.length, 0, result);
  }
  return order;
};

/** What the server takes: only rows of the file and results that have rows. Null when nothing is calculated. */
export const statementConfig = (statement: SourceStatement | null | undefined, inFile: ReadonlySet<string>): SourceStatement | null => {
  if (!statement) return null;
  let rows = statement.rows.filter((row) => row.total || inFile.has(row.line));
  // A result without rows is left out, and with it perhaps the one above it.
  for (let before = -1; before !== rows.length;) {
    before = rows.length;
    rows = rows.filter((row) => !row.total || rows.some((other) => other.in === row.line));
  }
  const results = new Set(resultsOf(rows));
  // A result of the file that lost its rows is forecast like any other line.
  const lost = statement.rows.filter((row) => row.total && !results.has(row.line) && inFile.has(row.line)).map((row) => row.line);
  const kept = [...rows, ...lost.map(lineRow)].map((row) => (row.in != null && !results.has(row.in) ? { ...row, in: null } : row));
  return results.size ? { rows: arranged(kept, inFile), year_start: statement.year_start } : null;
};

/** Whether a row may belong to a result: a result is never part of itself. */
export const canBelong = (rows: Rows, line: string, result: string): boolean => line !== result && !rowsBelow(rows, line).includes(result);
export const changedRow = (rows: Rows, line: string, patch: Partial<StatementRow>): StatementRow[] => rows.map((row) => (row.line === line ? { ...row, ...patch } : row));
/** Without a result its rows go to the one above. A row of the file stays as a line. */
export const withoutResult = (rows: Rows, name: string, inFile: ReadonlySet<string>): StatementRow[] => {
  const gone = rows.find((row) => row.line === name);
  if (!gone) return [...rows];
  return rows.flatMap((row): StatementRow[] => (
    row.line === name ? (inFile.has(name) ? [{ ...lineRow(name) }] : [])
      : row.in === name ? [{ ...row, in: gone.in, sign: (row.sign * gone.sign) as 1 | -1 }] : [row]
  ));
};

// --- How the file writes its costs ---

/** The costs as a P&L subtracts them: a line, or a sum of nothing but costs. */
const outermostCosts = (rows: Rows, costs: ReadonlySet<string>): StatementRow[] => {
  const isCost = (row: StatementRow): boolean => (row.total ? partsOf(rows, row.line).length > 0 && partsOf(rows, row.line).every(isCost) : costs.has(row.line));
  return rows.filter((row) => row.in != null && isCost(row) && !rows.some((up) => up.line === row.in && isCost(up)));
};
/** Whether the costs are subtracted (they are positive numbers in the file) or added (negative ones); null where it differs. */
export const costsAre = (rows: Rows, costs: ReadonlyArray<string>): 'positive' | 'negative' | null => {
  const signs = new Set(outermostCosts(rows, new Set(costs)).map((row) => row.sign));
  return signs.size !== 1 ? null : signs.has(-1) ? 'positive' : 'negative';
};
export const withCosts = (rows: Rows, costs: ReadonlyArray<string>, are: 'positive' | 'negative'): StatementRow[] => {
  const outer = new Set(outermostCosts(rows, new Set(costs)));
  return rows.map((row) => (outer.has(row) ? { ...row, sign: are === 'positive' ? -1 : 1 } : row));
};

/** The suggestion of the server, its new results with a name in the language of the page. */
export const namedSuggestion = (found: StatementSuggestion, names: Record<'gross_profit' | 'operating_result', string>): StatementRow[] => {
  const taken = new Set(found.rows.map((row) => row.line));
  const called = new Map(Object.entries(found.new).map(([line, kind]) => {
    let name = names[kind];
    while (taken.has(name) && name !== line) name += ' *';
    return [line, name];
  }));
  return found.rows.map((row) => ({ ...row, line: called.get(row.line) ?? row.line, in: row.in == null ? null : called.get(row.in) ?? row.in }));
};

type Histories = ReadonlyMap<string, ReadonlyArray<{ date: string; value: number | null }>>;
/** A result over the last periods of the history, so that a wrong sign is seen before the run. Null where a value is missing. */
export const resultOver = (rows: Rows, name: string, histories: Histories, periods: number): number | null => {
  let sum = 0;
  for (const [line, sign] of linesWithSigns(rows, name)) {
    const last = (histories.get(line) || []).slice(-periods);
    if (last.length < periods || last.some((point) => point.value == null)) return null;
    sum += sign * last.reduce((all, point) => all + point.value!, 0);
  }
  return sum;
};
/** What stands for a row over the last periods: a headcount has its last value, not a sum. */
export const rowOver = (rows: Rows, row: StatementRow, histories: Histories, periods: number): number | null => {
  const sum = resultOver(rows, row.line, histories, periods);
  if (row.total || row.over_time === 'sum' || sum == null) return sum;
  return row.over_time === 'average' ? sum / periods : histories.get(row.line)!.at(-1)!.value;
};
/** The decimals the rows below a result are kept with, so that it is shown with as many. */
export const decimalsOf = (rows: Rows, name: string, histories: Histories): number => (
  Math.max(0, ...[...linesWithSigns(rows, name).keys()].flatMap((line) => (histories.get(line) || []).slice(-24).map((point) => Math.min(4, (/\.(\d+)$/.exec(String(point.value ?? '')) || ['', ''])[1].length))))
);
/** The periods of a year, or all of them in a shorter file. */
export const periodsOfYear = (frequency: string | null | undefined, count: number): number => (
  Math.min(count, ({ monthly: 12, quarterly: 4, yearly: 1, weekly: 52, business_daily: 260, daily: 365 } as Record<string, number>)[frequency || ''] ?? count)
);

/** A result with costs in it: lines that are subtracted, or added as negative numbers. */
const subtracts = (rows: Rows, name: string, histories: Histories, periods: number): boolean => (
  [...linesWithSigns(rows, name)].some(([line, sign]) => sign < 0 || (resultOver(rows, line, histories, periods) ?? 0) < 0)
);
/** What was sold: the row all margins are divided by. Null where no single row stands for it. */
const revenueOf = (rows: Rows, histories: Histories, periods: number): string | null => {
  const first = rows.find((row) => !row.total && row.in != null && linesWithSigns(rows, mainResult(rows) ?? '').get(row.line) === 1);
  let at: StatementRow | undefined = first;
  // A sum of nothing but income, such as the total revenue, stands for its rows.
  for (let steps = 0; at && steps < rows.length; steps += 1) {
    const up: StatementRow | undefined = rows.find((row) => row.line === at!.in);
    if (!up || [...linesWithSigns(rows, up.line)].some(([line, sign]) => sign * (resultOver(rows, line, histories, periods) ?? 0) < 0 || sign < 0)) break;
    at = up;
  }
  if (!at) return null;
  const income = partsOf(rows, at.in ?? '').filter((row) => row.sign > 0).map((row) => resultOver(rows, row.line, histories, periods));
  const own = resultOver(rows, at.line, histories, periods);
  // One of several products is not what was sold; next to it other income is small.
  return own != null && own > 0 && income.every((value) => value != null) && own >= 0.8 * income.reduce<number>((all, value) => all + Math.max(0, value!), 0) ? at.line : null;
};
/** The margins of a P&L: each result with costs in it, in percent of what was sold. */
export const suggestedRatios = (rows: Rows, histories: Histories, periods: number, nameOf: (result: string, revenue: string) => string): SourceRatio[] => {
  const revenue = revenueOf(rows, histories, periods);
  if (!revenue) return [];
  return resultsOf(rows).filter((name) => rowsBelow(rows, name).includes(revenue) && subtracts(rows, name, histories, periods)).slice(0, 3)
    .map((name) => ({ name: nameOf(name, revenue), top: name, bottom: revenue, percent: true }));
};

/** One more result, with a name no other row has. */
export const rowsWithNewResult = (rows: Rows, name: string): StatementRow[] => {
  const taken = new Set(rows.map((row) => row.line));
  let free = name;
  for (let number = 2; taken.has(free); number += 1) free = `${name} ${number}`;
  return [...rows, { ...lineRow(free), total: true }];
};
/** Another name for a result, wherever it is used: also at the start of the name of its margin. */
export const renamed = (rows: Rows, ratios: ReadonlyArray<SourceRatio>, from: string, to: string): { rows: StatementRow[]; ratios: SourceRatio[] } => {
  const named = (name: string) => (name === from ? to : name);
  return {
    rows: rows.map((row) => ({ ...row, line: named(row.line), in: row.in == null ? null : named(row.in) })),
    ratios: ratios.map((ratio) => ({ ...ratio, name: ratio.top === from && ratio.name.startsWith(`${from} `) ? to + ratio.name.slice(from.length) : ratio.name, top: named(ratio.top), bottom: named(ratio.bottom) })),
  };
};
/**
 * How far a row is set in. A result the next one goes on from (gross profit, then the costs down to the operating
 * result) stands on one level with it, only the details of other sums are set in: as in the table after a run.
 */
export const levelOf = (rows: Rows, line: string, histories: Histories, periods: number, steps = 0): number => {
  const above = rows.find((row) => row.line === line)?.in;
  const up = rows.find((row) => row.line === above);
  if (!up || steps > rows.length) return 0;
  const goesOn = up.in == null || (partsOf(rows, up.in)[0]?.line === up.line && subtracts(rows, up.line, histories, periods));
  return levelOf(rows, up.line, histories, periods, steps + 1) + (goesOn ? 0 : 1);
};

/** Revenue − Materials + Other income */
export const signedText = (parts: ReadonlyArray<{ line: string; sign: 1 | -1 }>): string => (
  parts.map((part, at) => `${part.sign < 0 ? '− ' : at ? '+ ' : ''}${part.line}`).join(' ')
);

// --- The sheet "Structure" of a file ---

const words = (value: unknown) => String(value ?? '').normalize('NFC').trim();
const plain = (value: unknown) => words(value).toLowerCase().replace(/[_\s]+/g, ' ');
const SHEET = /^(structure|p&l structure|struktur|guv-struktur|cấu trúc)$/;
const HEADERS = {
  line: /^(line|row|account|item|zeile|posten|konto|dòng|khoản mục|tài khoản|chỉ tiêu)$/,
  role: /^(role|rolle|vai trò)$/,
  above: /^(belongs to|part of|gehört zu|teil von|thuộc|thuộc về)$/,
  sign: /^(sign|vorzeichen|dấu)$/,
  over: /^(over time|quarters and years|quartale und jahre|quý và năm)$/,
};
const RESULT = /^(result|sum|difference|total|subtotal|ergebnis|summe|differenz|zwischensumme|kết quả|tổng|hiệu)$/;
const RATIO = /^(ratio|verhältnis|tỷ số|tỉ số)$/;
const OVER: Array<[OverTime, RegExp]> = [['last', /^(last|last value|letzter wert|giá trị cuối)$/], ['average', /^(average|mean|durchschnitt|mittelwert|trung bình)$/]];

export interface SheetStructure { statement: SourceStatement | null; ratios: SourceRatio[]; unknown: string[] }
/**
 * The P&L a workbook describes in a sheet "Structure" with the columns Line, Role, Belongs to and Sign.
 * A ratio names its parts under "Belongs to", as in "Gross profit / Revenue", and has the sign % when it is one in percent.
 */
export const readStructureSheet = (workbook: WorkBook, inFile: ReadonlyArray<string>): SheetStructure | null => {
  const name = workbook.SheetNames.slice(1).find((sheet) => SHEET.test(plain(sheet)));
  if (!name) return null;
  const [head = [], ...body] = utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, raw: true, defval: '' });
  const at = (which: keyof typeof HEADERS) => head.findIndex((cell) => HEADERS[which].test(plain(cell)));
  const [line, role, above, sign, over] = (['line', 'role', 'above', 'sign', 'over'] as const).map(at);
  if (line < 0 || above < 0) return null;
  const lines = new Set(inFile);
  const given = body.map((cells) => ({
    line: words(cells[line]), role: plain(cells[role]), above: words(cells[above]), sign: words(cells[sign]), over: plain(cells[over]),
  })).filter((row, index, all) => row.line && all.findIndex((other) => other.line === row.line) === index);
  const parents = new Set(given.filter((row) => !RATIO.test(row.role)).map((row) => row.above).filter(Boolean));
  const isResult = (row: (typeof given)[number]) => RESULT.test(row.role) || (!row.role && parents.has(row.line));
  const known = new Set([...lines, ...given.filter(isResult).map((row) => row.line)]);
  const unknown: string[] = [];
  const rows: StatementRow[] = [];
  const ratios: SourceRatio[] = [];
  for (const row of given) {
    if (RATIO.test(row.role)) {
      // A name may hold a slash itself, so every place is tried where both sides are rows.
      const cut = [...row.above.matchAll(/[/÷]/g)].map((found) => [row.above.slice(0, found.index).trim(), row.above.slice(found.index + 1).trim()]).find(([top, bottom]) => known.has(top) && known.has(bottom));
      if (cut) ratios.push({ name: row.line, top: cut[0], bottom: cut[1], percent: row.sign.includes('%') }); else unknown.push(row.above || row.line);
    } else if (isResult(row) || lines.has(row.line)) {
      const total = isResult(row);
      if (row.above && !known.has(row.above)) unknown.push(row.above);
      rows.push({
        line: row.line, in: known.has(row.above) && row.above !== row.line ? row.above : null, sign: /^(-|−|–|-1|minus|âm|trừ)$/i.test(row.sign) ? -1 : 1, total,
        over_time: total ? 'sum' : OVER.find(([, pattern]) => pattern.test(row.over))?.[0] ?? 'sum',
      });
    } else unknown.push(row.line);
  }
  const named = new Set(rows.map((row) => row.line));
  rows.push(...[...lines].filter((one) => !named.has(one)).map(lineRow));
  // A row can only belong to a result.
  const results = new Set(resultsOf(rows));
  const kept = rows.map((row) => (row.in != null && !results.has(row.in) ? { ...row, in: null } : row));
  // Rows that belong to each other in a circle say nothing.
  const sound = kept.map((row) => (row.in != null && !canBelong(kept, row.line, row.in) ? { ...row, in: null } : row));
  return { statement: statementConfig({ rows: sound, year_start: 1 }, lines), ratios, unknown: [...new Set(unknown)] };
};

// --- The table ---

export const VIEWS: readonly StatementView[] = ['year', 'quarter', 'period'];
/** The views a table has: a quarter needs months, and days have none of both. */
export const viewsOf = (table: StatementTable): StatementView[] => {
  const some = VIEWS.filter((view) => table.views[view]?.length);
  return some.length > 1 ? some : [...some, 'all'];
};

/** The financial year of a period and its quarter in it. A year that does not begin in January has two numbers. */
export const financialYear = (date: string, yearStart: number): { year: string; quarter: number } => {
  const month = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - yearStart;
  const year = Math.floor(month / 12);
  return { year: yearStart === 1 ? String(year) : `${year}/${String((year + 1) % 100).padStart(2, '0')}`, quarter: Math.floor((month % 12) / 3) + 1 };
};

export interface StatementCell { value: number | null; before: number | null; range: [number, number] | null }
/** One figure of the table; a ratio in percent comes as 0.32 and is shown as 32. */
export const cellOf = (row: StatementTableRow, view: StatementView, at: number): StatementCell => {
  const times = row.percent ? 100 : 1;
  const of = (value: number | null | undefined) => (value == null ? null : value * times);
  const range = row.ranges[view]?.[at];
  return { value: of(row.values[view]?.[at]), before: of(row.before[view]?.[at]), range: range?.length === 5 ? [range[0] * times, range[4] * times] : null };
};
export const isWhole = (column: StatementColumn): boolean => column.periods >= column.of;
