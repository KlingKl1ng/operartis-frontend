import { useEffect, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { Tabs, useWindow } from '../../../../app-shared/look/ui';
import { downloadTemplate, ImportError, type RowProblem } from '../../api/loading';
import type { Loading } from '../../data/useLoading';
import { en } from '../../i18n/en';
import type { TextKey, Translator } from '../../i18n';
import { Library } from './Library';

export type DataView = 'own' | 'saved' | 'sample';

const MOST_BYTES = 10 * 1024 * 1024;
const ROWS_SHOWN = 12;

/** What is wrong with a file: a sentence, and the cells to correct. */
interface Trouble { text: string; rows: RowProblem[] }
export function troubleIn(t: Translator, f: Pick<Loading, 'explain'>, problem: unknown): Trouble {
  if (problem instanceof ImportError) return { text: problem.code in en.file ? t(`file.${problem.code}` as TextKey) : t.message(problem.message), rows: problem.rows };
  return { text: `${t('notice.read_error')}. ${f.explain(problem)}`, rows: [] };
}

/** The window for the data: an own file, a saved plan or the example. */
export function DataWindow({ t, f, view: startView, file: startFile, onOwn, onClose }: { t: Translator; f: Loading; view: DataView; file: File | null; onOwn: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useWindow(box, onClose);
  const [view, setView] = useState<DataView>(startView);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);
  const [loading, setLoading] = useState(false);

  const read = async (file: File) => {
    setView('own');
    setTrouble(null);
    try {
      window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.xlsm'], maxBytes: MOST_BYTES });
      if (await f.useFile(file)) onClose();
    } catch (problem) { setTrouble(troubleIn(t, f, problem)); }
  };
  // A file chosen or dropped on the page before the window was open.
  const started = useRef(false);
  useEffect(() => { if (startFile && !started.current) { started.current = true; void read(startFile); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openSample = async () => {
    setTrouble(null);
    try { if (await f.useSample()) onClose(); } catch (problem) { setTrouble({ text: `${t('notice.open_error')}. ${f.explain(problem)}`, rows: [] }); }
  };
  const download = async () => {
    setLoading(true);
    setTrouble(null);
    try { await downloadTemplate(t.lang); } catch (problem) { setTrouble({ text: `${t('notice.download_error')}. ${f.explain(problem)}`, rows: [] }); } finally { setLoading(false); }
  };

  const drop = {
    onDragOver: (event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); const file = event.dataTransfer.files[0]; if (file && !f.opening) void read(file); },
  };
  const foot = view === 'saved' ? (limit === null ? '' : t('data.note_saved', { count: t.number(limit) })) : t(view === 'sample' ? 'data.note_sample' : 'data.note_file');
  const said = trouble && (
    <div className="callout is-wrong" role="alert">
      <p><strong>{trouble.text}</strong></p>
      {trouble.rows.length > 0 && (
        <ul className="found">
          {trouble.rows.slice(0, ROWS_SHOWN).map((row, index) => <li key={index}>{row.code === 'column_missing' ? t('file.column_missing', { field: row.field, sheet: row.sheet }) : t('file.value_invalid', { row: row.row === null ? '' : t.number(row.row), field: row.field })}</li>)}
          {trouble.rows.length > ROWS_SHOWN && <li>{t('file.more', { count: t.number(trouble.rows.length - ROWS_SHOWN) })}</li>}
        </ul>
      )}
    </div>
  );
  return createPortal(
    <div className="layer is-full">
      <div ref={box} className={`data ${dropping ? 'is-dropping' : ''}`} role="dialog" aria-modal="true" aria-label={t('data.title')} {...drop}>
        <header className="data-head">
          <h2 className="big">{t('data.title')}</h2>
          <Tabs<DataView> label={t('data.title')} prefix="data" value={view} onChange={(next) => { setView(next); setTrouble(null); }} options={[{ value: 'own', label: t('data.own') }, { value: 'saved', label: t('data.saved') }, { value: 'sample', label: t('data.sample') }]} />
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <input ref={field} type="file" accept=".xlsx,.xlsm" hidden aria-label={t('data.choose_file')} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void read(picked); }} />
        <div className="data-body" role="tabpanel" id={`data-panel-${view}`} aria-labelledby={`data-tab-${view}`}>
          {view === 'saved' && <Library t={t} f={f} onOpened={onClose} onLimit={setLimit} />}
          {view === 'sample' && (
            <section className="library examples" aria-label={t('data.sample')}>
              {said}
              <ul>
                <li>
                  <h3 className="big">{t('data.sample_name')}</h3>
                  <p>{t('data.sample_text')}</p>
                  <div className="acts">
                    <button type="button" className="btn dark" disabled={f.opening} aria-busy={f.opening} onClick={() => { void openSample(); }}>{t('data.sample_open')}</button>
                    <button type="button" className="btn line" disabled={loading} aria-busy={loading} onClick={() => { void download(); }}><Download size={18} aria-hidden="true" />{t('data.sample_download')}</button>
                  </div>
                </li>
              </ul>
            </section>
          )}
          {view === 'own' && (
            <div className="data-cols is-single">
              <div className="steps">
                {said}
                <button type="button" className="dropzone" data-first disabled={f.opening} onClick={() => field.current?.click()}><strong className="big">{t(dropping ? 'page.drop_here' : 'data.prompt')}</strong><span>{t('data.formats')}</span></button>
                {f.opening && <p className="note" role="status">{t('data.loading')}</p>}
                <p className="note layout-note">{t('data.layout')} <button type="button" className="plain" disabled={loading} aria-busy={loading} onClick={() => { void download(); }}>{t('data.layout_link')}</button></p>
                <p className="note"><button type="button" className="plain" disabled={f.opening} onClick={onOwn}>{t('data.manual')}</button></p>
              </div>
            </div>
          )}
        </div>
        <footer className="data-foot"><p role="status">{foot}</p><button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button></footer>
      </div>
    </div>, document.body);
}
