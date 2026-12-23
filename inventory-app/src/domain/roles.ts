// What each column of an uploaded file is used for, as the preview marks it.
import { PARAM_COLUMN_KEYS, type Mapping, type ParamColumnKey } from './types';

export type ColumnRole = 'sku' | 'date' | 'demand' | 'upper' | 'error' | 'parameter' | 'none';

export function columnRoles(mapping: Mapping): (name: string) => ColumnRole {
  const roles = new Map<string, ColumnRole>();
  const mark = (name: string | undefined, role: ColumnRole) => { if (name) roles.set(name, role); };
  PARAM_COLUMN_KEYS.forEach((key) => mark(mapping[key], 'parameter'));
  mark(mapping.start_date, 'date');
  mark(mapping.date, 'date');
  mark(mapping.p50, 'demand');
  mark(mapping.p90, 'upper');
  mark(mapping.resid_std, 'error');
  // A report has its sales history before the forecast: only the forecast is used.
  (mapping.format === 'operartis_residual' ? mapping.forecast_columns : mapping.date_columns)?.forEach((name) => mark(name, 'demand'));
  mapping.p50_columns?.forEach((name) => mark(name, 'demand'));
  mapping.p90_columns?.forEach((name) => mark(name, 'upper'));
  mark(mapping.sku_id, 'sku');
  return (name) => roles.get(name) ?? 'none';
}

/** Choosing a column for a parameter also locks it; taking the column away unlocks it. */
export const withParameter = (mapping: Mapping, locks: Partial<Record<ParamColumnKey, boolean>>, key: ParamColumnKey, column: string) => ({ mapping: { ...mapping, [key]: column }, locks: { ...locks, [key]: Boolean(column) } });
