import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FileSpreadsheet, X } from 'lucide-react';
import { Tabs, useWindow } from '../../../../app-shared/look/ui';
import { useSources } from '../../data/useSources';
import type { Source } from '../../domain/types';
import type { Translator } from '../../i18n';
import { Library } from './Library';
import { Preview } from './Preview';

export type DataView = 'custom' | 'saved' | 'template';

function Step({ title, state, tone, first, children }: { title: string; state: string; tone?: 'done' | 'open'; first?: boolean; children: ReactNode }) {
  return (
    <details className="step" data-tone={tone} open={first || undefined}>
      <summary><strong>{title}</strong><span>{state}</span></summary>
      <div className="step-body">{children}</div>
    </details>
  );
}

/** The window for the data: a file, a saved dataset or the sample, with what each column is. */
export function DataWindow({ t, initial, view: startView, file, onClose, onConfirm, onForget }: { t: Translator; initial: Source | null; view: DataView; file: File | null; onClose: () => void; onConfirm: (source: Source) => void; onForget: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useWindow(box, onClose);
  const [library, setLibrary] = useState(startView === 'saved');
  const s = useSources({ t, initial, startMode: startView === 'template' ? 'template' : 'custom', startFile: file });
  const { source, mode } = s;
  const view: DataView = library ? 'saved' : mode;
  const custom = mode === 'custom';
  const [dropping, setDropping] = useState(false);
  const take = (picked: File | undefined) => { if (picked) { setLibrary(false); void s.upload(picked); } };
  const drop = {
    onDragOver: (event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); take(event.dataTransfer.files[0]); },
  };
  // On a phone the steps and the table stand below each other; a new file starts at the top.
  useEffect(() => { box.current?.querySelector('.data-body')?.scrollTo({ top: 0 }); }, [source?.file, view]);

  const name = (index: number | null) => (index == null ? '' : source?.headers[index] ?? '');
  const periods = source?.mapping.data ?? [];
  const choice = (role: 'sku' | 'cost') => (
    <label className="field"><span>{t(role === 'sku' ? 'data.sku' : 'data.cost')}</span>
      <select value={source!.mapping[role] ?? ''} disabled={!custom} onChange={(event) => s.map({ [role]: event.target.value === '' ? null : Number(event.target.value) })}>
        <option value="">{t('data.select')}</option>
        {source!.headers.map((header, index) => <option key={index} value={index}>{header}</option>)}
      </select>
    </label>
  );
  const chosen = source && source.mapping.sku != null && source.mapping.cost != null && source.mapping.sku !== source.mapping.cost;
  return createPortal(
    <div className="layer is-full">
      <div ref={box} className={`data ${dropping ? 'is-dropping' : ''}`} role="dialog" aria-modal="true" aria-label={t('data.title')} {...drop}>
        <header className="data-head">
          <h2 className="big">{t('data.title')}</h2>
          <Tabs<DataView> label={t('data.title')} prefix="data" value={view} onChange={(next) => { setLibrary(next === 'saved'); if (next !== 'saved') s.setMode(next); }} options={[{ value: 'custom', label: t('data.own') }, { value: 'saved', label: t('data.saved') }, { value: 'template', label: t('data.sample') }]} />
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <input ref={field} type="file" accept=".xlsx,.csv" hidden aria-label={t('data.choose_file')} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; take(picked); }} />

        <div className="data-body" role="tabpanel" id={`data-panel-${view}`} aria-labelledby={`data-tab-${view}`}>
          {library ? <Library t={t} onOpen={async (dataset, version) => { await s.openVersion(dataset, version); setLibrary(false); }} onRemoved={(id) => { s.forget(id); onForget(id); }} /> : (
            <div className={`data-cols ${source ? '' : 'is-single'}`}>
              <div className="steps">
                {custom ? (
                  source || s.loading ? (
                    <div className="data-file">
                      <FileSpreadsheet size={22} aria-hidden="true" />
                      <p><strong>{source?.fileName || '…'}</strong>{source?.datasetId && <small>{t('data.from_library', { name: source.datasetName ?? '' })}{s.changed && <><br />{t('data.changed')}</>}</small>}</p>
                      <button type="button" className="plain" disabled={s.loading || s.saving} onClick={() => field.current?.click()}>{t('data.other_file')}</button>
                      <button type="button" className="square" disabled={s.loading || s.saving} aria-label={t('data.remove_file')} title={t('data.remove_file')} onClick={() => { s.removeFile(); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.dropzone')?.focus()); }}><X size={18} /></button>
                    </div>
                  ) : (
                    <button type="button" className="dropzone" onClick={() => field.current?.click()}><strong className="big">{t('data.prompt')}</strong><span>{t('data.formats')}</span></button>
                  )
                ) : source && (
                  <div className="sample">
                    <h3>{t('data.sample_name')}</h3>
                    <p>{t('data.sample_note')}</p>
                    <button type="button" className="plain" onClick={s.downloadTemplate}>{t('data.download')}</button>
                  </div>
                )}
                {s.loading && <p className="note" role="status">{t('data.loading')}</p>}
                {s.error && <p className="note is-wrong" role="alert">{s.error}</p>}
                {dropping && <p className="note is-gold" role="status">{t('page.drop_here')}</p>}

                {source && !s.loading && (
                  <div key={`${mode}-${source.fileName}-${source.file.size}`}>
                    <Step title={t('data.step_columns')} state={chosen ? `${name(source.mapping.sku)} · ${name(source.mapping.cost)}` : t('data.step_check')} tone={chosen ? 'done' : 'open'} first={custom}>
                      <div className="fields">{choice('sku')}{choice('cost')}</div>
                    </Step>
                    <Step title={t('data.step_periods')} state={periods.length ? t.periods(periods.length) : t('data.periods_none')} tone={periods.length ? 'done' : 'open'} first={custom}>
                      <p className="note">{t('data.periods_note')}</p>
                      <div className="period-list" role="group" aria-label={t('data.step_periods')}>
                        {source.headers.map((header, index) => (index === source.mapping.sku || index === source.mapping.cost ? null : (
                          <button key={index} type="button" aria-pressed={periods.includes(index)} disabled={!custom} onClick={() => s.map({ data: periods.includes(index) ? periods.filter((one) => one !== index) : [...periods, index] })}>{header}</button>
                        )))}
                      </div>
                      {custom && (
                        <div className="acts">
                          <button type="button" className="plain" onClick={s.chooseNumbers}>{t('data.all_numbers')}</button>
                          <button type="button" className="plain" disabled={!periods.length} onClick={() => s.map({ data: [] })}>{t('data.clear')}</button>
                        </div>
                      )}
                    </Step>
                    {custom && (
                      <Step title={t('data.step_save')} state={source.datasetId && !s.changed ? t('data.save_done') : t('data.save_state')} tone={source.datasetId && !s.changed ? 'done' : undefined}>
                        <label className="field"><span>{t('data.save_name')}</span><input value={s.name} maxLength={120} disabled={!!source.datasetId || s.saving} title={source.datasetId ? t('data.save_rename') : undefined} onChange={(event) => s.setName(event.target.value)} /></label>
                        <button type="button" className="btn line small" disabled={!s.complete || s.saving || (!!source.datasetId && !s.changed)} onClick={s.save}>{t(s.saving ? 'data.saving' : source.datasetId ? 'data.save_version' : 'data.save')}</button>
                        {s.saveMessage && <p className="note is-gold" role="status">{s.saveMessage}</p>}
                      </Step>
                    )}
                  </div>
                )}
              </div>
              {source && !s.loading && <Preview t={t} source={source} />}
            </div>
          )}
        </div>

        <footer className="data-foot">
          <p role="status" className={!library && source && !s.complete ? 'is-wrong' : undefined}>{library ? t('library.note') : source && !s.complete ? t('data.incomplete') : t('data.ready')}</p>
          <button type="button" className="btn line" onClick={onClose}>{t('data.cancel')}</button>
          <button type="button" className="btn dark" disabled={library || s.loading || !s.complete} onClick={() => { if (source) onConfirm(source); }}>{t('data.use')}</button>
        </footer>
      </div>
    </div>, document.body);
}
