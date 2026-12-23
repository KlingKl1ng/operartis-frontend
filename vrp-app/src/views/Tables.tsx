import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Plus, Search, Undo2, X } from 'lucide-react';
import { Ask, Tabs, Tick, useWindow } from '../../../app-shared/look/ui';
import { Field } from '../components/Field';
import type { Routing } from '../data/useRouting';
import { COLUMNS, fleetOf, nextSort, shownRows, type ColumnKey, type Sort } from '../domain/columns';
import { allowDepots, draftChanged, isAdded, isTicked, KINDS, LIMITS, listOf, patchRow, problems, rowChanged, startDraft, tick, ticked, undoRow, windowOf, type Draft, type Entities } from '../domain/tables';
import type { Customer, DataKind, Depot, ServerIssue, TimeWindow, Vehicle, VehicleType } from '../domain/types';
import { clock, readClock, readNumber, readPlace, writeNumber, writePlace } from '../domain/values';
import type { TextKey, Translator } from '../i18n';
import { AddForm } from './AddForm';

const ANY = '';
const KIND_OF: Record<string, DataKind> = { customer: 'customers', depot: 'depots', vehicle: 'vehicles', vehicle_type: 'vehicleTypes' };
type Edit = (change: (draft: Draft) => Draft) => void;

/** The data behind the plan as tables that can be changed. The page takes them over only after the server has checked them. */
export function Tables({ t, f, kind: startKind, row: startRow, onClose }: { t: Translator; f: Routing; kind: DataKind; row?: string; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  const [first] = useState(() => startDraft(f.scenario!, f.choice));
  const [draft, setDraft] = useState(first);
  const [kind, setKind] = useState(startKind);
  const [marked, setMarked] = useState(startRow ?? null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort | null>(null);
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [refused, setRefused] = useState<ServerIssue[]>([]);
  const [failure, setFailure] = useState('');
  const [lastOne, setLastOne] = useState(false);
  const changed = useMemo(() => draftChanged(draft, first), [draft, first]);
  const wrong = useMemo(() => problems(draft), [draft]);
  const leave = () => { if (checking) return; if (changed) setLeaving(true); else onClose(); };
  useWindow(box, leave);

  const now = useRef(draft);
  now.current = draft;
  const edit = useRef<Edit>((change) => { setLastOne(false); setRefused([]); setFailure(''); setDraft(change); }).current;
  const put = (ids: string[], on: boolean) => {
    const next = tick(now.current, kind, ids, on);
    if (next) edit(() => next); else setLastOne(true);
  };
  const putRow = useRef(put);
  putRow.current = put;
  const tickRow = useRef((id: string, on: boolean) => putRow.current([id], on)).current;

  // The order and the search look at the rows as they were when they were asked for: a row does not jump away while it is being changed.
  const rows = useMemo(() => shownRows(now.current, kind, listOf(now.current.scenario, kind) as Array<Entities[DataKind]>, query, sort), [kind, query, sort, draft.added]); // eslint-disable-line react-hooks/exhaustive-deps
  const entities = new Map((listOf(draft.scenario, kind) as Array<Entities[DataKind]>).map((entity) => [entity.id, entity]));
  const shown = rows.filter((id) => entities.has(id));
  const inPlan = ticked(draft, kind);
  const tickedShown = shown.filter((id) => isTicked(draft, kind, id)).length;
  const full = entities.size >= LIMITS[kind];

  const goTo = (to: DataKind, id: string | null) => { setKind(to); setQuery(''); setMarked(id); };
  useEffect(() => { if (marked) box.current?.querySelector(`tr[data-id="${CSS.escape(marked)}"]`)?.scrollIntoView({ block: 'center' }); }, [marked, kind]);

  const apply = async () => {
    // A field still being typed in is taken over when it loses the focus, before this runs.
    setChecking(true);
    setFailure('');
    try {
      const errors = await f.applyTables(now.current);
      if (errors.length) { setRefused(errors); box.current?.querySelector('.data-body')?.scrollTo({ top: 0 }); } else onClose();
    } catch (error) { setFailure(`${t('notice.check_error')}. ${f.explain(error)}`); } finally { setChecking(false); }
  };

  // What the depots and types are called, for the lists in the rows.
  const depots = draft.scenario.depots;
  const openDepots = useMemo(() => depots.filter((depot) => draft.open.includes(depot.id)), [depots, draft.open]);
  const allowedLists = useMemo(() => [...new Set(Object.values(draft.allowed).flatMap((list) => (list && list.length > 1 ? [list.join(',')] : [])))], [draft.allowed]);
  const types = draft.scenario.vehicle_types;
  const status = checking ? { text: t('tables.checking'), tone: '' } : failure ? { text: failure, tone: 'is-wrong' } : lastOne ? { text: t('tables.last_one'), tone: 'is-wrong' } : wrong.length ? { text: t('tables.wrong'), tone: 'is-wrong' } : { text: t(changed ? 'tables.changed' : 'tables.unchanged'), tone: changed ? 'is-goldt' : '' };

  return createPortal(
    <div className="layer is-full">
      <section ref={box} className="data is-tables" role="dialog" aria-modal="true" aria-label={t('tables.title')}>
        <header className="data-head">
          <h2 className="big">{t('tables.title')}</h2>
          <Tabs<DataKind> label={t('tables.title')} prefix="tables" value={kind} onChange={(to) => { goTo(to, null); setSort(null); }} options={KINDS.map((value) => ({ value, label: `${t(`tables.${value}` as TextKey)} ${t.number(listOf(draft.scenario, value).length)}` }))} />
          <button type="button" className="square" aria-label={t('page.close')} title={t('page.close')} onClick={leave}><X size={22} /></button>
        </header>
        <div className="data-body" role="tabpanel" id={`tables-panel-${kind}`} aria-labelledby={`tables-tab-${kind}`}>
          <div className="tables-bar">
            {refused.length > 0 && (
              <div className="callout is-wrong" role="alert">
                <p><strong>{t('tables.refused')}</strong></p>
                <ul className="found">{refused.map((issue, index) => { const to = issue.entity_type ? KIND_OF[issue.entity_type] : undefined; return <li key={index}><span>{t.message(issue.message)}</span>{to && issue.entity_id && <button type="button" className="plain" onClick={() => goTo(to, issue.entity_id!)}>{t('callout.correct')}</button>}</li>; })}</ul>
              </div>
            )}
            <p className="note">{t(`tables.${kind}_hint` as TextKey)}</p>
            <div className="acts">
              <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setMarked(null); }} placeholder={t('tables.find')} aria-label={t('tables.find')} />{query && <button type="button" onClick={() => setQuery('')} aria-label={t('list.clear')}><X size={16} /></button>}</label>
              <button type="button" className="btn line small" disabled={full || checking} title={full ? t('tables.full', { count: t.number(LIMITS[kind]) }) : undefined} onClick={() => setAdding(true)}><Plus size={17} aria-hidden="true" />{t(`tables.add_${kind}` as TextKey)}</button>
              {kind !== 'vehicleTypes' && <p className="note">{t('tables.in_plan', { count: t.number(inPlan), total: t.number(entities.size) })}</p>}
            </div>
          </div>
          <table className={`figures rows is-${kind}`}>
            <caption className="sr">{t(`tables.${kind}` as TextKey)}</caption>
            <thead>
              <tr>
                {kind !== 'vehicleTypes' && <th scope="col" className="pick"><Tick on={shown.length > 0 && tickedShown === shown.length} some={tickedShown > 0} disabled={checking || !shown.length} onChange={() => put(shown, tickedShown < shown.length)} label={t('tables.select_all')} /></th>}
                {COLUMNS[kind].map((column) => (
                  <th key={column.key} scope="col" className={`is-${column.key} ${column.numeric ? 'num' : ''}`} aria-sort={sort?.key === column.key ? (sort.ascending ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => setSort(nextSort(sort, column.key))}>{t(column.label)}{unitOf(t, column.key, draft) && <small>{unitOf(t, column.key, draft)}</small>}{sort?.key === column.key && (sort.ascending ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}</button>
                  </th>
                ))}
                <td />
              </tr>
            </thead>
            <tbody>
              {shown.map((id) => (
                <Row
                  key={`${kind}:${id}`}
                  t={t}
                  kind={kind}
                  entity={entities.get(id)!}
                  on={isTicked(draft, kind, id)}
                  allowed={kind === 'customers' ? draft.allowed[id] ?? null : null}
                  depots={kind === 'customers' ? openDepots : depots}
                  lists={allowedLists}
                  types={types}
                  fleet={kind === 'depots' || kind === 'vehicleTypes' ? fleetOf(draft, kind, id) : 0}
                  added={isAdded(draft, kind, id)}
                  changed={rowChanged(draft, first, kind, id)}
                  marked={marked === id}
                  disabled={checking}
                  first={first}
                  onEdit={edit}
                  onTick={tickRow}
                />
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="none tables-none">{t('tables.no_match', { query: query.trim() })}</p>}
        </div>
        <footer className="data-foot">
          <p role="status" className={status.tone}>{status.text}</p>
          <button type="button" className="btn line" disabled={checking} onClick={leave}>{t('page.cancel')}</button>
          <button type="button" className="btn dark" disabled={checking || !changed || wrong.length > 0 || f.busy} title={f.busy ? t('tables.busy') : undefined} aria-busy={checking} onClick={() => { void apply(); }}>{t('tables.apply')}</button>
        </footer>
      </section>
      {adding && <AddForm t={t} draft={draft} kind={kind} onAdd={(change, id) => { edit(change); setQuery(''); setMarked(id); setAdding(false); }} onClose={() => setAdding(false)} />}
      {leaving && <Ask title={t('page.discard_title')} text={t('page.discard_text')} yes={t('page.discard_yes')} no={t('page.go_back')} onYes={onClose} onClose={() => setLeaving(false)} />}
    </div>, document.body);
}

/** What the figures of a column are counted in. */
function unitOf(t: Translator, key: ColumnKey, { scenario }: Draft): string {
  if (key === 'service' || key === 'reload') return t('tables.minutes');
  if (key === 'demand' || key === 'capacity') return t.unit(scenario.demand_unit);
  return key === 'fixed' || key === 'per_km' || key === 'per_hour' ? scenario.currency : '';
}

const HALF_DAY = 43200;
const inside = (value: number | null, least: number, most: number, aboveOnly = false) => (value === null || value > most || value < least || (aboveOnly && value === least) ? null : value);

const Row = memo(function Row({ t, kind, entity, on, allowed, depots, lists, types, fleet, added, changed, marked, disabled, first, onEdit, onTick }: {
  t: Translator; kind: DataKind; entity: Entities[DataKind]; on: boolean; allowed: string[] | null; depots: Depot[]; lists: string[]; types: VehicleType[]; fleet: number;
  added: boolean; changed: boolean; marked: boolean; disabled: boolean; first: Draft; onEdit: Edit; onTick: (id: string, on: boolean) => void;
}) {
  const { id } = entity;
  const name = entity.name || id;
  const patch = (values: Partial<Customer & Depot & Vehicle & VehicleType>) => onEdit((draft) => patchRow(draft, kind, id, values as Partial<Entities[typeof kind]>));
  const label = (key: TextKey, more = '') => `${name}: ${t(key)}${more}`;
  const number = (key: TextKey, value: number, take: (value: number) => Partial<Customer & Depot & Vehicle & VehicleType>, least = 0, most = 1e9, aboveOnly = false) => (
    <Field label={label(key)} numeric value={value} write={(shown) => writeNumber(shown, t.numberLocale)} read={(text) => inside(readNumber(text, t.lang), least, most, aboveOnly)} onCommit={(typed) => patch(take(typed))} />
  );
  const minutes = (key: TextKey, seconds: number, take: (seconds: number) => Partial<Customer & Depot>) => number(key, seconds / 60, (value) => take(Math.round(value * 60)), 0, HALF_DAY / 60);
  const window_ = (key: TextKey, span: TimeWindow, take: (span: TimeWindow) => Partial<Customer & Depot & Vehicle>) => {
    const bad = span.end < span.start;
    return (
      <span className="span-cell" title={bad ? t('tables.bad_window') : undefined}>
        <Field label={label(key, `, ${t('tables.from')}`)} numeric wrong={bad} value={span.start} write={clock} read={readClock} onCommit={(start) => patch(take({ ...span, start }))} />
        <i aria-hidden="true">–</i>
        <Field label={label(key, `, ${t('tables.until')}`)} numeric wrong={bad} value={span.end} write={clock} read={readClock} onCommit={(end) => patch(take({ ...span, end }))} />
      </span>
    );
  };
  const choice = (key: TextKey, value: string, options: Array<{ value: string; text: string }>, onPick: (value: string) => void, missing?: TextKey) => {
    const known = options.some((option) => option.value === value);
    return (
      <select aria-label={label(key)} aria-invalid={!known || undefined} title={known ? undefined : missing && t(missing)} value={value} disabled={disabled} onChange={(event) => onPick(event.target.value)}>
        {!known && <option value={value}>{value}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.text}</option>)}
      </select>
    );
  };
  const depotName = (depot: string) => depots.find((item) => item.id === depot)?.name ?? depot;

  const cell = (key: ColumnKey): ReactNode => {
    switch (key) {
      case 'id': return id;
      case 'name': return <Field label={label(kind === 'vehicles' ? 'tables.plate' : 'tables.name')} value={entity.name ?? ''} write={(text) => text} read={(text) => text.trim().slice(0, 255) || null} onCommit={(name_) => patch({ name: name_ })} />;
      case 'place': return <Field label={label('tables.place')} value={(entity as Customer).coordinates} write={writePlace} read={readPlace} onCommit={(coordinates) => patch({ coordinates })} />;
      case 'window': { const span = windowOf(kind, entity)!; return kind === 'customers' ? window_('tables.window', span, (time_window) => ({ time_window })) : kind === 'depots' ? window_('tables.open_hours', span, (operating_window) => ({ operating_window })) : window_('tables.shift', span, (shift_window) => ({ shift_window })); }
      case 'demand': return number('tables.demand', (entity as Customer).demand, (demand) => ({ demand }), 0, 1e9, true);
      case 'service': return minutes('tables.service', (entity as Customer).service_duration_seconds, (service_duration_seconds) => ({ service_duration_seconds }));
      case 'reload': return minutes('tables.reload', (entity as Depot).reload_duration_seconds, (reload_duration_seconds) => ({ reload_duration_seconds }));
      case 'allowed': {
        const options = [{ value: ANY, text: t('tables.any_depot') }, ...depots.map((depot) => ({ value: depot.id, text: depot.name })), ...lists.map((list) => ({ value: list, text: list.split(',').map(depotName).join(', ') }))];
        return choice('tables.allowed', allowed?.join(',') ?? ANY, options, (value) => onEdit((draft) => allowDepots(draft, id, value === ANY ? null : value.split(','))));
      }
      case 'type': return choice('tables.type', (entity as Vehicle).vehicle_type_id, types.map((type) => ({ value: type.id, text: type.name })), (vehicle_type_id) => patch({ vehicle_type_id }), 'tables.bad_type');
      case 'home': return choice('tables.home', (entity as Vehicle).home_depot_id, depots.map((depot) => ({ value: depot.id, text: depot.name })), (home_depot_id) => patch({ home_depot_id }), 'tables.bad_depot');
      case 'capacity': return number('tables.capacity', (entity as VehicleType).capacity, (capacity) => ({ capacity }), 0, 1e9, true);
      case 'fixed': return number('tables.fixed', (entity as VehicleType).fixed_activation_cost, (fixed_activation_cost) => ({ fixed_activation_cost }));
      case 'per_km': return number('tables.per_km', (entity as VehicleType).distance_cost_per_km, (distance_cost_per_km) => ({ distance_cost_per_km }), 0, 1e6);
      case 'per_hour': return number('tables.per_hour', (entity as VehicleType).working_time_cost_per_hour, (working_time_cost_per_hour) => ({ working_time_cost_per_hour }), 0, 1e6);
      case 'fleet': return t.number(fleet);
      case 'profile': return (entity as VehicleType).routing_profile;
    }
  };
  return (
    <tr data-id={id} className={`${on ? '' : 'is-off'} ${marked ? 'is-marked' : ''}`}>
      {kind !== 'vehicleTypes' && <td className="pick"><Tick on={on} disabled={disabled} onChange={() => onTick(id, !on)} label={t('tables.select', { name })} /></td>}
      {COLUMNS[kind].map((column) => (column.key === 'id' ? <th key="id" scope="row" className="is-id">{id}</th> : <td key={column.key} className={`is-${column.key} ${column.numeric ? 'num' : ''}`}>{cell(column.key)}</td>))}
      <td className="is-undo">{changed && <button type="button" className="square" disabled={disabled} aria-label={`${name}: ${t(added ? 'tables.remove' : 'tables.undo')}`} title={t(added ? 'tables.remove' : 'tables.undo')} onClick={() => onEdit((draft) => undoRow(draft, first, kind, id))}>{added ? <X size={17} /> : <Undo2 size={17} />}</button>}</td>
    </tr>
  );
});
