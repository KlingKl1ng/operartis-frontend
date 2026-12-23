import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Drawer } from '../../../app-shared/look/ui';
import { addRow, ID_PATTERN, listOf, nextId, type Draft, type NewRow } from '../domain/tables';
import type { DataKind, TimeWindow } from '../domain/types';
import { clock, readClock, readNumber, readPlace, writeNumber } from '../domain/values';
import type { TextKey, Translator } from '../i18n';

const PREFIX: Record<DataKind, string> = { customers: 'C', depots: 'DEPOT', vehicles: 'VEH', vehicleTypes: 'TYPE' };
type Values = Record<string, string>;

/** A new row with an ID that goes on from the last one, and values that fit the rows already there. */
export function firstValues(t: Translator, draft: Draft, kind: DataKind): Values {
  const { scenario } = draft;
  const minutes = (seconds: number) => writeNumber(seconds / 60, t.numberLocale);
  const span = ({ start, end }: TimeWindow) => ({ from: clock(start), until: clock(end) });
  const depot = scenario.depots.find((item) => draft.open.includes(item.id)) ?? scenario.depots[0];
  const id = nextId(listOf(scenario, kind).map((entity) => entity.id), PREFIX[kind]);
  switch (kind) {
    case 'customers': return { id, name: '', place: '', demand: '', service: '10', from: '08:00', until: '17:00', depot: '' };
    case 'depots': return { id, name: '', place: '', reload: minutes(scenario.depots[0]?.reload_duration_seconds ?? 1200), ...span(scenario.depots[0]?.operating_window ?? { start: 21600, end: 72000 }) };
    case 'vehicles': return { id, name: '', type: scenario.vehicle_types[0]?.id ?? '', depot: depot?.id ?? '', ...span(depot?.operating_window ?? { start: 21600, end: 72000 }) };
    case 'vehicleTypes': return { id, name: '', capacity: '', fixed: '', per_km: '', per_hour: '', like: scenario.vehicle_types[0]?.id ?? '' };
  }
}

/** The row a form stands for, or what is wrong in which field. */
export function readRow(t: Translator, draft: Draft, kind: DataKind, values: Values): { row: NewRow } | { wrong: Record<string, TextKey> } {
  const wrong: Record<string, TextKey> = {};
  const id = values.id.trim();
  if (!ID_PATTERN.test(id) || id.length > 80) wrong.id = 'tables.bad_id';
  else if (listOf(draft.scenario, kind).some((entity) => entity.id === id)) wrong.id = 'tables.used_id';
  const name = values.name.trim();
  if (!name) wrong.name = 'tables.needed';
  const number = (key: string, most: number, above = false) => {
    const value = readNumber(values[key], t.lang);
    if (value === null || value < 0 || value > most || (above && value === 0)) { wrong[key] = !values[key].trim() ? 'tables.needed' : above ? 'tables.bad_amount' : 'tables.bad_number'; return 0; }
    return value;
  };
  const place = () => { const at = readPlace(values.place); if (!at) wrong.place = 'tables.bad_place'; return at ?? [0, 0] as [number, number]; };
  const window_ = () => {
    const [start, end] = [readClock(values.from), readClock(values.until)];
    if (start === null || end === null) wrong.until = 'tables.needed'; else if (end <= start) wrong.until = 'tables.bad_window';
    return { start: start ?? 0, end: end ?? 0 };
  };
  const seconds = (key: string) => Math.round(number(key, 720) * 60);
  const row: NewRow = kind === 'customers' ? { kind, id, name, coordinates: place(), demand: number('demand', 1e9, true), time_window: window_(), service_duration_seconds: seconds('service'), depots: values.depot ? [values.depot] : null }
    : kind === 'depots' ? { kind, id, name, coordinates: place(), operating_window: window_(), reload_duration_seconds: seconds('reload') }
      : kind === 'vehicles' ? { kind, id, name, vehicle_type_id: values.type, home_depot_id: values.depot, shift_window: window_() }
        : { kind, id, name, capacity: number('capacity', 1e9, true), fixed_activation_cost: number('fixed', 1e9), distance_cost_per_km: number('per_km', 1e6), working_time_cost_per_hour: number('per_hour', 1e6), like: values.like };
  return Object.keys(wrong).length ? { wrong } : { row };
}

/** The form for a new customer, depot, vehicle or vehicle type. */
export function AddForm({ t, draft, kind, onAdd, onClose }: { t: Translator; draft: Draft; kind: DataKind; onAdd: (change: (draft: Draft) => Draft, id: string) => void; onClose: () => void }) {
  const [values, setValues] = useState(() => firstValues(t, draft, kind));
  const [tried, setTried] = useState(false);
  const read = useMemo(() => readRow(t, draft, kind, values), [t, draft, kind, values]);
  const wrong = tried && 'wrong' in read ? read.wrong : {};
  const { scenario } = draft;
  const set = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const field = (key: string, label: TextKey, unit = '', first = false) => (
    <label className="field">
      <span>{t(label)}{unit && ` (${unit})`}</span>
      <input data-first={first || undefined} value={values[key]} autoComplete="off" aria-invalid={wrong[key] ? true : undefined} aria-describedby={wrong[key] ? `add-${key}` : undefined} onChange={(event) => set(key, event.target.value)} />
      {wrong[key] && <small id={`add-${key}`} className="is-wrong">{t(wrong[key])}</small>}
    </label>
  );
  const list = (key: string, label: TextKey, options: Array<{ id: string; name: string }>, any?: TextKey) => (
    <label className="field"><span>{t(label)}</span><select value={values[key]} onChange={(event) => set(key, event.target.value)}>{any && <option value="">{t(any)}</option>}{options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
  );
  const span = (label: TextKey) => (
    <fieldset className="field is-wide">
      <legend>{t(label)}</legend>
      <span className="span-cell">
        <input value={values.from} aria-label={`${t(label)}, ${t('tables.from')}`} aria-invalid={wrong.until ? true : undefined} onChange={(event) => set('from', event.target.value)} />
        <i aria-hidden="true">–</i>
        <input value={values.until} aria-label={`${t(label)}, ${t('tables.until')}`} aria-invalid={wrong.until ? true : undefined} onChange={(event) => set('until', event.target.value)} />
      </span>
      {wrong.until && <small className="is-wrong">{t(wrong.until)}</small>}
    </fieldset>
  );
  const open = scenario.depots.filter((depot) => draft.open.includes(depot.id));
  const unit = t.unit(scenario.demand_unit);
  const fields: Record<DataKind, ReactNode> = {
    customers: <>{field('id', 'tables.id')}{field('name', 'tables.name', '', true)}{field('place', 'tables.place')}{field('demand', 'tables.demand', unit)}{span('tables.window')}{field('service', 'tables.service', t('tables.minutes'))}{list('depot', 'tables.allowed', open, 'tables.any_depot')}</>,
    depots: <>{field('id', 'tables.id')}{field('name', 'tables.name', '', true)}{field('place', 'tables.place')}{field('reload', 'tables.reload', t('tables.minutes'))}{span('tables.open_hours')}</>,
    vehicles: <>{field('id', 'tables.id')}{field('name', 'tables.plate', '', true)}{list('type', 'tables.type', scenario.vehicle_types)}{list('depot', 'tables.home', scenario.depots)}{span('tables.shift')}</>,
    vehicleTypes: <>{field('id', 'tables.id')}{field('name', 'tables.name', '', true)}{field('capacity', 'tables.capacity', unit)}{field('fixed', 'tables.fixed', scenario.currency)}{field('per_km', 'tables.per_km', scenario.currency)}{field('per_hour', 'tables.per_hour', scenario.currency)}<div className="is-wide">{list('like', 'tables.like', scenario.vehicle_types)}</div></>,
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if ('row' in read) onAdd((current) => addRow(current, read.row), read.row.id);
  };
  return (
    <Drawer title={t(`tables.add_${kind}` as TextKey)} closeLabel={t('page.close')} onClose={onClose}>
      <form className="add-form" onSubmit={submit} noValidate>
        <div className="fields">{fields[kind]}</div>
        <div className="acts"><button type="submit" className="btn dark">{t('tables.add')}</button><button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button></div>
      </form>
    </Drawer>
  );
}
