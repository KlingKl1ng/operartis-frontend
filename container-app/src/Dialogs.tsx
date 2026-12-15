// The popups: choose the input data, edit the goods, choose the container.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Boxes, Check, Container as ContainerIcon, Download, FileSpreadsheet, FolderOpen, PencilLine, Plus, Snowflake, Trash2, Upload, X } from 'lucide-react';
import { VehicleArt } from './FlatViews';
import { listSaved, type RowProblem } from './api';
import { vehicleName, type TextKey, type Translator } from './i18n';
import { emptyItem, wrongFields } from './model';
import { HAZARD_CLASSES, TEMPERATURES, type Container, type Item, type Rotation, type Temperature } from './types';

export function Dialog({ icon, title, subtitle, wide, onClose, footer, children, t }: {
  icon: ReactNode; title: string; subtitle: string; wide?: boolean; onClose: () => void; footer?: ReactNode; children: ReactNode; t: Translator;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="ops-modal-layer" role="presentation">
      <button className="ops-modal-backdrop" type="button" onClick={onClose} aria-label={t('close')} tabIndex={-1} />
      <div className={`ops-modal cnt-dialog ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="cnt-dialog-header">
          <span className="cnt-dialog-icon">{icon}</span>
          <span><h2>{title}</h2><small>{subtitle}</small></span>
          <button className="ops-icon-button" type="button" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
        </header>
        <div className="cnt-dialog-body ops-scroller">{children}</div>
        {footer && <footer className="ops-modal-footer cnt-dialog-footer">{footer}</footer>}
      </div>
    </div>
  );
}

export interface ImportTrouble { code: string; message: string; rows: RowProblem[] }
const KNOWN = new Set(['empty_file', 'file_too_large', 'wrong_type', 'unreadable', 'rows_invalid', 'container_invalid', 'no_items', 'too_many_lines']);

export function InputDialog({ busy, trouble, templateContainer, library, onTemplate, onDownload, onFile, onEmpty, onClose, t }: {
  busy: boolean; trouble: ImportTrouble | null; templateContainer: Container | null;
  /** The "My plans" tab; it gets a way to switch to the templates. */
  library: (showTemplates: () => void) => ReactNode;
  onTemplate: () => void; onDownload: () => void; onFile: (file: File) => void; onEmpty: () => void; onClose: () => void; t: Translator;
}) {
  const [tab, setTab] = useState<'library' | 'template' | 'upload' | 'manual'>('template');
  const touched = useRef(false);
  const choose = (next: typeof tab) => { touched.current = true; setTab(next); };
  // Start in "My plans" once something is saved there; until then the templates are the useful first step.
  useEffect(() => { listSaved().then((plans) => { if (plans.length && !touched.current) setTab('library'); }).catch(() => undefined); }, []);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const tabs: Array<[typeof tab, TextKey, ReactNode]> = [
    ['library', 'tabLibrary', <FolderOpen size={15} />], ['template', 'tabTemplate', <FileSpreadsheet size={15} />], ['upload', 'tabUpload', <Upload size={15} />], ['manual', 'tabManual', <PencilLine size={15} />],
  ];
  return (
    <Dialog icon={<Boxes size={19} />} title={t('inputTitle')} subtitle={t('inputSubtitle')} onClose={onClose} t={t}>
      <div className="cnt-dialog-tabs" role="tablist">
        {tabs.map(([id, text, icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => choose(id)}>{icon}{t(text)}</button>)}
      </div>
      {tab === 'library' && library(() => choose('template'))}
      {tab === 'template' && (
        <>
          <p className="cnt-dialog-hint">{t('templateHint')}</p>
          <div className="cnt-template">
            {templateContainer && <VehicleArt container={templateContainer} />}
            <span><strong>{t('templateName')}</strong><small>{t('templateText')}</small></span>
            <button type="button" className="ops-icon-button" onClick={onDownload} title={t('downloadTemplate')} aria-label={t('downloadTemplate')}><Download size={16} /></button>
            <button type="button" className="cnt-button is-primary" disabled={busy} onClick={onTemplate}><Check size={15} />{t('useTemplate')}</button>
          </div>
        </>
      )}
      {tab === 'upload' && (
        <>
          <button
            type="button" className={`cnt-drop ${over ? 'is-over' : ''}`} disabled={busy} onClick={() => picker.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(event) => { event.preventDefault(); setOver(false); const file = event.dataTransfer.files[0]; if (file && !busy) onFile(file); }}
          >
            <Upload size={26} /><strong>{t(busy ? 'reading' : 'dropFile')}</strong><small>{t('orChoose')}</small>
          </button>
          <input ref={picker} type="file" hidden accept=".xlsx,.xlsm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onFile(file); }} />
          {trouble && (
            <div className="cnt-trouble" role="alert">
              <strong>{KNOWN.has(trouble.code) ? t(trouble.code as TextKey) : trouble.message}</strong>
              {trouble.rows.length > 0 && (
                <ul>{trouble.rows.slice(0, 12).map((row, n) => <li key={n}>{row.code === 'column_missing' ? t('columnMissing', row.field, row.sheet) : t('valueInvalid', row.row ?? '', row.field)}</li>)}</ul>
              )}
            </div>
          )}
          <p className="cnt-dialog-hint"><button type="button" className="cnt-link" onClick={onDownload}><Download size={13} />{t('downloadTemplate')}</button></p>
        </>
      )}
      {tab === 'manual' && (
        <div className="cnt-manual"><PencilLine size={26} /><p>{t('manualHint')}</p><button type="button" className="cnt-button is-primary" onClick={onEmpty}><Plus size={15} />{t('startEmpty')}</button></div>
      )}
    </Dialog>
  );
}

/** A number field that may be empty while typing. */
function NumberCell({ value, wrong, label, placeholder, onChange }: { value: number | null; wrong: boolean; label: string; placeholder?: string; onChange: (value: number | null) => void }) {
  const [text, setText] = useState(value === null || value === 0 && !placeholder ? '' : String(value));
  return (
    <input
      className="ops-input" inputMode="decimal" value={text} placeholder={placeholder} aria-label={label} aria-invalid={wrong}
      onChange={(event) => {
        setText(event.target.value);
        const clean = event.target.value.trim().replace(',', '.');
        onChange(clean === '' ? null : Number(clean));
      }}
    />
  );
}

const ROTATION_TEXT: Record<Rotation, TextKey> = { all: 'rotationAll', upright: 'rotationUpright', none: 'rotationNone' };

export function GoodsDialog({ items, onApply, onClose, t }: { items: Item[]; onApply: (items: Item[]) => void; onClose: () => void; t: Translator }) {
  const next = useRef(Math.max(0, ...items.map((item) => Number(item.id.replace(/\D/g, '')) || 0)) + 1);
  const [rows, setRows] = useState<Item[]>(() => (items.length ? items : [emptyItem(next.current++)]));
  const [checked, setChecked] = useState(false);
  const change = (id: string, part: Partial<Item>) => setRows((now) => now.map((row) => (row.id === id ? { ...row, ...part } : row)));
  const units = rows.reduce((sum, row) => sum + (row.enabled ? row.quantity || 0 : 0), 0);
  const faults = rows.map(wrongFields);
  const apply = () => {
    setChecked(true);
    if (rows.length && units <= 3000 && faults.every((fault) => !fault.size)) onApply(rows);
  };
  const columns: TextKey[] = ['sku', 'name', 'length', 'width', 'height', 'weight', 'quantity', 'rotation', 'onTop', 'stopShort', 'customer', 'order', 'priority', 'temperature', 'hazardClass', 'unNumber'];
  return (
    <Dialog
      wide icon={<PencilLine size={19} />} title={t('editGoods')} subtitle={t('goodsHint')} onClose={onClose} t={t}
      footer={(
        <>
          <span className={`cnt-dialog-note ${checked ? 'is-bad' : ''}`}>{units > 3000 ? t('tooManyUnits') : checked && faults.some((fault) => fault.size) ? t('fixLines') : t('linesAndUnits', t.n(rows.length), t.n(units))}</span>
          <button type="button" className="cnt-button" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="cnt-button is-primary" disabled={!rows.length} onClick={apply}><Check size={15} />{t('apply')}</button>
        </>
      )}
    >
      <div className="cnt-goods ops-scroller">
        <table>
          <thead><tr>{columns.map((key) => <th key={key}>{t(key)}</th>)}<th aria-label={t('removeLine')} /></tr></thead>
          <tbody>
            {rows.map((row, n) => {
              const wrong = (field: keyof Item) => checked && faults[n].has(field);
              const number = (field: 'length_cm' | 'width_cm' | 'height_cm' | 'weight_kg' | 'quantity' | 'stop', key: TextKey) => (
                <td className="is-number"><NumberCell value={row[field]} wrong={wrong(field)} label={t(key)} placeholder={field === 'weight_kg' ? '0' : undefined} onChange={(value) => change(row.id, { [field]: value ?? 0 })} /></td>
              );
              const text = (field: 'sku' | 'name' | 'customer' | 'order', key: TextKey) => (
                <td className={field === 'name' || field === 'customer' ? 'is-wide' : ''}><input className="ops-input" value={row[field]} maxLength={120} aria-label={t(key)} aria-invalid={wrong(field)} onChange={(event) => change(row.id, { [field]: event.target.value })} /></td>
              );
              return (
                <tr key={row.id}>
                  {text('sku', 'sku')}{text('name', 'name')}
                  {number('length_cm', 'length')}{number('width_cm', 'width')}{number('height_cm', 'height')}{number('weight_kg', 'weight')}{number('quantity', 'quantity')}
                  <td><select className="ops-select" value={row.rotation} aria-label={t('rotation')} onChange={(event) => change(row.id, { rotation: event.target.value as Rotation })}>{(Object.keys(ROTATION_TEXT) as Rotation[]).map((key) => <option key={key} value={key}>{t(ROTATION_TEXT[key])}</option>)}</select></td>
                  <td className="is-number"><NumberCell value={row.max_top_kg} wrong={wrong('max_top_kg')} label={t('onTop')} placeholder="∞" onChange={(value) => change(row.id, { max_top_kg: value })} /></td>
                  {number('stop', 'stopShort')}{text('customer', 'customer')}{text('order', 'order')}
                  <td className="is-check"><input type="checkbox" checked={row.priority} aria-label={t('priority')} onChange={(event) => change(row.id, { priority: event.target.checked })} /></td>
                  <td><select className="ops-select" value={row.temperature ?? 'ambient'} aria-label={t('temperature')} onChange={(event) => change(row.id, { temperature: event.target.value as Temperature })}>{TEMPERATURES.map((key) => <option key={key} value={key}>{t(`temp_${key}`)}</option>)}</select></td>
                  <td><select className="ops-select" value={row.dg_class ?? ''} aria-label={t('hazardClass')} onChange={(event) => change(row.id, { dg_class: event.target.value })}><option value="">–</option>{HAZARD_CLASSES.map((key) => <option key={key} value={key}>{key}</option>)}</select></td>
                  <td><input className="ops-input cnt-un" value={row.un_number ?? ''} maxLength={7} placeholder="UN…" aria-label={t('unNumber')} aria-invalid={wrong('un_number')} onChange={(event) => change(row.id, { un_number: event.target.value })} /></td>
                  <td><button type="button" className="cnt-row-button" aria-label={`${t('removeLine')}: ${row.sku}`} title={t('removeLine')} onClick={() => setRows((now) => now.filter((other) => other.id !== row.id))}><Trash2 size={14} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="cnt-button cnt-add" disabled={rows.length >= 500} onClick={() => setRows((now) => [...now, emptyItem(next.current++)])}><Plus size={15} />{t('addLine')}</button>
    </Dialog>
  );
}

export function ContainerDialog({ standards, value, onApply, onClose, t }: { standards: Container[]; value: Container; onApply: (container: Container) => void; onClose: () => void; t: Translator }) {
  const [chosen, setChosen] = useState<Container>(value);
  const own = !standards.some((standard) => standard.id === value.id && standard.name === value.name) ? [value] : [];
  const fields: Array<['length_cm' | 'width_cm' | 'height_cm' | 'payload_kg', TextKey]> = [['length_cm', 'length'], ['width_cm', 'width'], ['height_cm', 'height'], ['payload_kg', 'payloadKg']];
  const axles = chosen.axles;
  const valid = fields.every(([field]) => chosen[field] > 0 && chosen[field] <= (field === 'payload_kg' ? 200000 : 2000)) && (!axles || axles.groups.every((axle) => axle.tare_kg >= 0 && axle.limit_kg > 0));
  const setAxle = (index: number, part: { tare_kg?: number; limit_kg?: number }) => setChosen((now) => ({ ...now, axles: now.axles && { ...now.axles, groups: now.axles.groups.map((axle, n) => (n === index ? { ...axle, ...part } : axle)) } }));
  return (
    <Dialog
      icon={<ContainerIcon size={19} />} title={t('changeContainer')} subtitle={t('containerSubtitle')} onClose={onClose} t={t}
      footer={(
        <>
          <span className="cnt-dialog-note" />
          <button type="button" className="cnt-button" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="cnt-button is-primary" disabled={!valid} onClick={() => onApply(chosen)}><Check size={15} />{t('apply')}</button>
        </>
      )}
    >
      <div className="cnt-vehicles" role="radiogroup" aria-label={t('container')}>
        {[...own, ...standards].map((container) => {
          const active = chosen.id === container.id;
          const shown = active ? chosen : container;
          return (
            <button key={container.id} type="button" role="radio" aria-checked={active} className={active ? 'is-active' : ''} onClick={() => setChosen(container)}>
              <span><strong>{vehicleName(container, t)}{shown.reefer && <Snowflake size={12} aria-label={t('reefer')} />}</strong><small>{[shown.length_cm, shown.width_cm, shown.height_cm].map((side) => t.n(side / 100, 2)).join(' × ')} m</small><small>{t('payload')} {t.n(shown.payload_kg)} kg</small></span>
              <VehicleArt container={container} />
            </button>
          );
        })}
      </div>
      <section className="cnt-own" key={chosen.id}>
        <h3>{t('ownValues')}</h3>
        <div className="cnt-own-grid">
          {fields.map(([field, text]) => (
            <label key={field} className="ops-field"><span>{t(text)}{field !== 'payload_kg' && ' (cm)'}</span><NumberCell value={chosen[field]} wrong={!(chosen[field] > 0)} label={t(text)} onChange={(number) => setChosen((now) => ({ ...now, [field]: number ?? 0 }))} /></label>
          ))}
        </div>
        <label className="cnt-reefer"><input type="checkbox" checked={Boolean(chosen.reefer)} onChange={(event) => setChosen((now) => ({ ...now, reefer: event.target.checked }))} /><Snowflake size={14} /><span><strong>{t('reefer')}</strong><small>{t('reeferHint')}</small></span></label>
        {axles && (
          <>
            <p className="ops-field-label">{t('axleData')}</p>
            <div className="cnt-own-grid is-axles">
              {axles.groups.map((axle, index) => (
                <div key={axle.key}>
                  <span>{t(`axle_${axle.key}`)}</span>
                  <NumberCell value={axle.tare_kg} wrong={!(axle.tare_kg >= 0)} label={t('axleData')} placeholder="0" onChange={(number) => setAxle(index, { tare_kg: number ?? 0 })} />
                  <NumberCell value={axle.limit_kg} wrong={!(axle.limit_kg > 0)} label={t('axleData')} onChange={(number) => setAxle(index, { limit_kg: number ?? 0 })} />
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </Dialog>
  );
}
