import { useEffect, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileSpreadsheet, X } from 'lucide-react';
import { Tabs, useWindow } from '../../../../app-shared/look/ui';
import { downloadTemplate, listTemplates, type TemplateInfo } from '../../api/inventory';
import type { Optimizer } from '../../data/useOptimizer';
import type { LockState, Mapping } from '../../domain/types';
import type { Translator } from '../../i18n';
import { autoMapping, mappingComplete } from '../../parsing/mapping';
import type { FilePreview } from '../../parsing/preview';
import { Columns } from './Columns';
import { Library } from './Library';
import { Preview } from './Preview';
import { Runs } from './Runs';

export type DataView = 'own' | 'run' | 'saved' | 'sample';

interface OwnFile { file: File; data: ArrayBuffer; headers: string[]; preview: FilePreview & { hidden: number }; mapping: Mapping; locks: LockState }

/** The window for the data: an own file, a forecast run, a saved input or the sample. */
export function DataWindow({ t, f, view: startView, file: startFile, onClose }: { t: Translator; f: Optimizer; view: DataView; file: File | null; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useWindow(box, onClose);
  const [view, setView] = useState<DataView>(startView);
  const [own, setOwn] = useState<OwnFile | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [limit, setLimit] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);
  const latest = useRef(0);

  const read = async (file: File) => {
    const turn = ++latest.current;
    setView('own');
    setError('');
    setReading(true);
    try {
      window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.xls', '.csv'] });
      const data = await file.arrayBuffer();
      const [{ inspectFile }, { readPreview }] = await Promise.all([import('../../parsing/workbook'), import('../../parsing/preview')]);
      const { headers, metadata } = inspectFile(data);
      if (turn !== latest.current) return;
      if (!headers.length) { setOwn(null); setError(t('notice.no_headers')); return; }
      setOwn({ file, data, headers, preview: readPreview(data, metadata.headerRowIndex ?? 0), ...autoMapping(headers, metadata) });
    } catch (problem) {
      if (turn !== latest.current) return;
      setOwn(null);
      setError(`${t('notice.read_error')}. ${f.explain(problem)}`);
    } finally { if (turn === latest.current) setReading(false); }
  };
  // A file dropped on the page before the window was open.
  const started = useRef(false);
  useEffect(() => { if (startFile && !started.current) { started.current = true; void read(startFile); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { box.current?.querySelector('.data-body')?.scrollTo({ top: 0 }); }, [own?.file, view]);

  const drop = {
    onDragOver: (event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); const file = event.dataTransfer.files[0]; if (file) void read(file); },
  };
  const complete = own !== null && mappingComplete(own.mapping);
  const useOwn = async () => {
    if (!own || !complete) return;
    setError('');
    setReading(true);
    try {
      const { parseFile } = await import('../../parsing/workbook');
      const parsed = parseFile(own.data, own.mapping);
      if (!parsed.skus.length) { setError(t('notice.no_data')); return; }
      if (await f.useFile(own.file.name, parsed, own.locks)) onClose();
    } catch (problem) { setError(`${t('notice.read_error')}. ${f.explain(problem)}`); } finally { setReading(false); }
  };

  const foot = view === 'saved' ? (limit === null ? '' : t('data.note_saved', { count: t.number(limit) })) : view === 'run' ? t('data.note_run') : view === 'sample' ? t('data.note_sample') : own && !complete ? t('data.note_incomplete') : t('data.note_file');
  return createPortal(
    <div className="layer is-full">
      <div ref={box} className={`data ${dropping ? 'is-dropping' : ''}`} role="dialog" aria-modal="true" aria-label={t('data.title')} {...drop}>
        <header className="data-head">
          <h2 className="big">{t('data.title')}</h2>
          <Tabs<DataView> label={t('data.title')} prefix="data" value={view} onChange={setView} options={[{ value: 'own', label: t('data.own') }, { value: 'run', label: t('data.run') }, { value: 'saved', label: t('data.saved') }, { value: 'sample', label: t('data.sample') }]} />
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <input ref={field} type="file" accept=".xlsx,.xls,.csv" hidden aria-label={t('data.choose_file')} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void read(picked); }} />

        <div className="data-body" role="tabpanel" id={`data-panel-${view}`} aria-labelledby={`data-tab-${view}`}>
          {view === 'saved' && <Library t={t} f={f} onOpened={onClose} onLimit={setLimit} />}
          {view === 'run' && <section className="library"><Runs t={t} inUse={f.runInUse} explain={f.explain} onUse={async (runId) => { if (await f.useForecastRun(runId)) onClose(); }} /></section>}
          {view === 'sample' && <Sample t={t} f={f} onOpened={onClose} />}
          {view === 'own' && (
            <div className={`data-cols ${own ? '' : 'is-single'}`}>
              <div className="steps">
                {own ? (
                  <div className="data-file">
                    <FileSpreadsheet size={22} aria-hidden="true" />
                    <p><strong>{own.file.name}</strong></p>
                    <button type="button" className="plain" disabled={reading} onClick={() => field.current?.click()}>{t('data.other_file')}</button>
                    <button type="button" className="square" disabled={reading} aria-label={t('data.remove_file')} title={t('data.remove_file')} onClick={() => { latest.current++; setOwn(null); setError(''); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.dropzone')?.focus()); }}><X size={18} /></button>
                  </div>
                ) : <button type="button" className="dropzone" disabled={reading} onClick={() => field.current?.click()}><strong className="big">{t(dropping ? 'page.drop_here' : 'data.prompt')}</strong><span>{t('data.formats')}</span></button>}
                {reading && <p className="note" role="status">{t('data.loading')}</p>}
                {error && <p className="note is-wrong" role="alert">{error}</p>}
                {!own && !reading && <p className="note layout-note">{t('data.layout')} <button type="button" className="plain" onClick={() => setView('sample')}>{t('data.sample')}</button></p>}
                {own && <Columns key={`${own.file.name}-${own.file.size}-${own.file.lastModified}`} t={t} headers={own.headers} mapping={own.mapping} locks={own.locks} onChange={(mapping, locks) => setOwn({ ...own, mapping, locks })} />}
              </div>
              {own && <Preview t={t} file={own.preview} mapping={own.mapping} />}
            </div>
          )}
        </div>

        <footer className="data-foot">
          <p role="status" className={view === 'own' && own && !complete ? 'is-wrong' : undefined}>{foot}</p>
          <button type="button" className="btn line" onClick={onClose}>{t('data.cancel')}</button>
          {view === 'own' && <button type="button" className="btn dark" disabled={!complete || reading} onClick={() => { void useOwn(); }}>{t('data.use')}</button>}
        </footer>
      </div>
    </div>, document.body);
}

/** Example products, to look around with or to fill in with one's own. */
function Sample({ t, f, onOpened }: { t: Translator; f: Optimizer; onOpened: () => void }) {
  const [info, setInfo] = useState<TemplateInfo | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let live = true;
    listTemplates().then((answer) => { if (live) setInfo(answer.templates.find((template) => template.id === 'example') ?? null); }, (problem) => { if (live) setError(`${t('data.sample_error')} ${f.explain(problem)}`); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const download = async () => {
    setLoading(true);
    setError('');
    try { await downloadTemplate(); } catch (problem) { setError(f.explain(problem)); } finally { setLoading(false); }
  };
  return (
    <section className="library sample">
      <h3 className="big">{t('data.sample_name')}</h3>
      <p>{t('data.sample_text')}</p>
      {info && <p className="note">{t.products(info.products)} · {t(info.frequency === 'weekly' ? 'data.weeks' : 'data.periods', { count: t.number(info.periods) })}</p>}
      {error && <p className="note is-wrong" role="alert">{error}</p>}
      <div className="acts">
        <button type="button" className="btn dark" data-first disabled={f.opening} aria-busy={f.opening} onClick={async () => { if (await f.useSample()) onOpened(); }}>{t('data.sample_open')}</button>
        <button type="button" className="btn line" disabled={loading} aria-busy={loading} onClick={() => { void download(); }}><Download size={18} aria-hidden="true" />{t('data.sample_download')}</button>
      </div>
    </section>
  );
}
