import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, X } from 'lucide-react';
import { Tick, useWindow } from '../../../app-shared/look/ui';
import { NumberField } from '../components/NumberField';
import type { Loading } from '../data/useLoading';
import { emptyItem, MOST_LINES, MOST_UNITS, nextNumber, sums, wrongFields } from '../domain/goods';
import { HAZARD_CLASSES, TEMPERATURES, type Item, type Rotation, type Temperature } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

const ROTATIONS: Rotation[] = ['all', 'upright', 'none'];
type Column = { key: TextKey; numeric?: boolean };
const COLUMNS: Column[] = [
  { key: 'table.name' }, { key: 'table.length', numeric: true }, { key: 'table.width', numeric: true }, { key: 'table.height', numeric: true }, { key: 'table.weight', numeric: true }, { key: 'table.quantity', numeric: true },
  { key: 'table.rotation' }, { key: 'table.on_top', numeric: true }, { key: 'table.stop', numeric: true }, { key: 'table.customer' }, { key: 'table.order' }, { key: 'table.priority' }, { key: 'table.temperature' }, { key: 'table.hazard' }, { key: 'table.un' },
];

/** All goods on a page of their own. Nothing changes until they are used; `own` begins with an empty list. */
export function GoodsTable({ t, f, own, onClose }: { t: Translator; f: Loading; own: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useWindow(box, onClose);
  const before = own ? [] : f.plan?.items ?? [];
  const next = useRef(nextNumber(before));
  const [rows, setRows] = useState<Item[]>(() => (before.length ? before : [emptyItem(next.current++)]));
  // Fields are marked only once someone tries to use the goods.
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const added = useRef(false);
  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    const last = body.current?.querySelector<HTMLElement>('tbody tr:last-child input:not(.tickbox)');
    last?.focus();
    last?.scrollIntoView({ block: 'nearest' });
  }, [rows.length]);

  const change = (id: string, part: Partial<Item>) => setRows((now) => now.map((row) => (row.id === id ? { ...row, ...part } : row)));
  const total = sums(rows);
  const faults = rows.map(wrongFields);
  const wrong = faults.some((fault) => fault.size);
  const tooMany = total.units > MOST_UNITS;
  const apply = async () => {
    setTried(true);
    setError('');
    if (!rows.length || tooMany) return;
    if (wrong) { requestAnimationFrame(() => body.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return; }
    try { if (await (own ? f.useOwn(rows) : f.change({ items: rows }))) onClose(); } catch (problem) { setError(f.explain(problem)); }
  };
  const note = error || (tooMany ? t('table.too_many', { count: t.number(MOST_UNITS) }) : tried && wrong ? t('table.fix') : '');

  return createPortal(
    <div className="layer is-full">
      <div ref={box} className="data is-tables" role="dialog" aria-modal="true" aria-label={t('table.title')}>
        <header className="data-head">
          <h2 className="big">{t('table.title')}</h2>
          <p className="note">{t('table.hint')}</p>
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <div ref={body} className="data-body">
          <table className="figures rows goods-rows">
            <thead><tr>
              <td className="pick" />
              <th scope="col" className="is-id">{t('table.sku')}</th>
              {COLUMNS.map((column) => <th key={column.key} scope="col" className={column.numeric ? 'num' : undefined}>{t(column.key)}</th>)}
              <td className="is-undo" />
            </tr></thead>
            <tbody>
              {rows.map((row, index) => {
                const name = row.sku.trim() || t('table.line', { number: t.number(index + 1) });
                const bad = (field: keyof Item) => tried && faults[index].has(field);
                const label = (key: TextKey) => `${t(key)}: ${name}`;
                const number = (field: 'length_cm' | 'width_cm' | 'height_cm' | 'weight_kg' | 'quantity' | 'stop', key: TextKey) => (
                  <td className="num"><NumberField t={t} value={row[field]} wrong={bad(field)} label={label(key)} placeholder={field === 'weight_kg' ? '0' : undefined} onChange={(value) => change(row.id, { [field]: value ?? 0 })} /></td>
                );
                const text = (field: 'name' | 'customer' | 'order', key: TextKey) => (
                  <td className={`is-${field}`}><input value={row[field]} maxLength={120} aria-label={label(key)} onChange={(event) => change(row.id, { [field]: event.target.value })} /></td>
                );
                return (
                  <tr key={row.id} className={row.enabled ? undefined : 'is-off'}>
                    <td className="pick"><Tick on={row.enabled} label={t('goods.tick', { name })} onChange={() => change(row.id, { enabled: !row.enabled })} /></td>
                    <td className="is-id"><input data-first={index === 0 || undefined} value={row.sku} maxLength={120} aria-label={label('table.sku')} aria-invalid={bad('sku') || undefined} onChange={(event) => change(row.id, { sku: event.target.value })} /></td>
                    {text('name', 'table.name')}
                    {number('length_cm', 'table.length')}{number('width_cm', 'table.width')}{number('height_cm', 'table.height')}{number('weight_kg', 'table.weight')}{number('quantity', 'table.quantity')}
                    <td><select value={row.rotation} aria-label={label('table.rotation')} onChange={(event) => change(row.id, { rotation: event.target.value as Rotation })}>{ROTATIONS.map((way) => <option key={way} value={way}>{t(`table.rotation_${way}` as TextKey)}</option>)}</select></td>
                    <td className="num"><NumberField t={t} value={row.max_top_kg} wrong={bad('max_top_kg')} label={label('table.on_top')} placeholder="∞" showZero onChange={(value) => change(row.id, { max_top_kg: value })} /></td>
                    {number('stop', 'table.stop')}{text('customer', 'table.customer')}{text('order', 'table.order')}
                    <td className="is-check"><Tick on={row.priority} label={label('table.priority')} onChange={() => change(row.id, { priority: !row.priority })} /></td>
                    <td><select value={row.temperature ?? 'ambient'} aria-label={label('table.temperature')} onChange={(event) => change(row.id, { temperature: event.target.value as Temperature })}>{TEMPERATURES.map((kind) => <option key={kind} value={kind}>{t(`table.temp_${kind}` as TextKey)}</option>)}</select></td>
                    <td className="is-hazard"><select value={row.dg_class ?? ''} aria-label={label('table.hazard')} onChange={(event) => change(row.id, { dg_class: event.target.value })}><option value="">–</option>{HAZARD_CLASSES.map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></td>
                    <td className="is-un"><input value={row.un_number ?? ''} maxLength={7} placeholder="UN…" aria-label={label('table.un')} aria-invalid={bad('un_number') || undefined} onChange={(event) => change(row.id, { un_number: event.target.value })} /></td>
                    <td className="is-undo"><button type="button" className="square" aria-label={t('table.remove', { name })} title={t('table.remove_line')} onClick={() => setRows((now) => now.filter((other) => other.id !== row.id))}><Trash2 size={18} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="goods-add">
            {rows.length < MOST_LINES
              ? <button type="button" className="btn line small" onClick={() => { added.current = true; setRows((now) => [...now, emptyItem(next.current++)]); }}><Plus size={18} aria-hidden="true" />{t('table.add')}</button>
              : <p className="note">{t('table.full', { count: t.number(MOST_LINES) })}</p>}
          </div>
        </div>
        <footer className="data-foot">
          <p role="status" className={note ? 'is-wrong' : undefined}>{note || `${t.count('item', total.lines)} · ${t.count('unit', Number.isFinite(total.units) ? total.units : 0)}`}</p>
          <button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button>
          <button type="button" className="btn dark" disabled={!rows.length || f.opening} aria-busy={f.opening} onClick={() => { void apply(); }}>{t('table.apply')}</button>
        </footer>
      </div>
    </div>, document.body);
}
