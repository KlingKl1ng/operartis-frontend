// The tools a person can open from here, and how much they use them.
import type { Statistics } from '../api/types';
import { timeOf } from './time';

export const TOOL_IDS = ['forecaster', 'mlforecaster', 'inventory', 'abcxyz', 'vrp', 'container', 'workforce', 'surgery'] as const;
export type ToolId = (typeof TOOL_IDS)[number];
/** The three kinds of work the website speaks of. */
export type Field = 'demand' | 'movement' | 'schedules';

export interface Tool {
  id: ToolId;
  field: Field;
  href: string;
  /** Its drawing in /assets/, the one beside its sign-in form. */
  drawing: string;
  /** A tool that can be switched off on a server is offered once this address answers. */
  health?: string;
}

export const TOOLS: Tool[] = [
  { id: 'forecaster', field: 'demand', href: '/forecaster', drawing: 'forecast' },
  { id: 'mlforecaster', field: 'demand', href: '/mlforecaster', drawing: 'forecast' },
  { id: 'abcxyz', field: 'demand', href: '/abcxyz', drawing: 'classes' },
  { id: 'inventory', field: 'demand', href: '/inventory/', drawing: 'stock' },
  { id: 'vrp', field: 'movement', href: '/vrp/', drawing: 'route' },
  { id: 'container', field: 'movement', href: '/container/', drawing: 'load' },
  { id: 'workforce', field: 'schedules', href: '/workforce/', drawing: 'roster', health: '/workforce/health' },
  { id: 'surgery', field: 'schedules', href: '/surgery/', drawing: 'theatres', health: '/surgery/health' },
];
export const FIELDS: Field[] = ['demand', 'movement', 'schedules'];

/** The names the server uses for the tools. */
const BY_MODULE: Record<string, ToolId> = {
  sales_forecaster: 'forecaster', ml_forecaster: 'mlforecaster', inventory_optimizer: 'inventory', inventory: 'inventory',
  abcxyz: 'abcxyz', vrp: 'vrp', container: 'container', workforce: 'workforce', surgery: 'surgery',
};
export const toolOf = (module: string | null | undefined): ToolId | null => BY_MODULE[module ?? ''] ?? null;

export interface Use { runs: number; last: number }
export interface Usage { by: Map<ToolId, Use>; last: ToolId | null; most: Set<ToolId> }
export function usageOf(statistics: Statistics | null | undefined): Usage {
  const by = new Map<ToolId, Use>();
  for (const { module, total, last_run_at } of statistics?.modules ?? []) {
    const tool = toolOf(module);
    if (!tool) continue;
    const before = by.get(tool) ?? { runs: 0, last: 0 };
    by.set(tool, { runs: before.runs + Number(total || 0), last: Math.max(before.last, timeOf(last_run_at) ?? 0) });
  }
  const top = Math.max(0, ...[...by.values()].map((use) => use.runs));
  const latest = [...by].filter(([, use]) => use.last > 0).sort(([, one], [, other]) => other.last - one.last)[0];
  return { by, last: latest?.[0] ?? null, most: new Set([...by].filter(([, use]) => top > 0 && use.runs === top).map(([tool]) => tool)) };
}

/** The tool used last comes first, then the others by how often they are used, then by name. */
export const byUse = (tools: Tool[], usage: Usage, name: (tool: ToolId) => string, lang: string): Tool[] => [...tools].sort((one, other) => (
  Number(other.id === usage.last) - Number(one.id === usage.last)
  || (usage.by.get(other.id)?.runs ?? 0) - (usage.by.get(one.id)?.runs ?? 0)
  || name(one.id).localeCompare(name(other.id), lang, { sensitivity: 'base' })
));
