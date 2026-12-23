import { useEffect, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { Tabs, useWindow } from '../../../../app-shared/look/ui';
import { downloadTemplate, listTemplates } from '../../api/routing';
import type { Routing } from '../../data/useRouting';
import type { ScenarioTemplate } from '../../domain/types';
import type { Translator } from '../../i18n';
import { Library } from './Library';

export type DataView = 'own' | 'saved' | 'sample';

const SHEETS = ['Scenario', 'Depots', 'Customers', 'Vehicle Types', 'Vehicles', 'Objective & Solver'];
const MOST_BYTES = 10 * 1024 * 1024;

/** The window for the data: an own file, a saved scenario or an example. */
export function DataWindow({ t, f, view: startView, file: startFile, onClose }: { t: Translator; f: Routing; view: DataView; file: File | null; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useWindow(box, onClose);
  const [view, setView] = useState<DataView>(startView);
  const [error, setError] = useState('');
  const [limit, setLimit] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);

  const read = async (file: File) => {
    setView('own');
    setError('');
    try {
      const check = { allowedExtensions: ['.xlsx', '.json'], maxBytes: MOST_BYTES };
      window.OperartisSecurity?.validateUploadFile(file, check);
      if (await f.useFile(file)) onClose();
    } catch (problem) { setError(`${t('notice.read_error')}. ${f.explain(problem)}`); }
  };
  // A file chosen or dropped on the page before the window was open.
  const started = useRef(false);
  useEffect(() => { if (startFile && !started.current) { started.current = true; void read(startFile); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const drop = {
    onDragOver: (event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); const file = event.dataTransfer.files[0]; if (file && !f.opening) void read(file); },
  };
  const foot = view === 'saved' ? (limit === null ? '' : t('data.note_saved', { count: t.number(limit) })) : t(view === 'sample' ? 'data.note_sample' : 'data.note_file');
  return createPortal(
    <div className="layer is-full">
      <div ref={box} className={`data ${dropping ? 'is-dropping' : ''}`} role="dialog" aria-modal="true" aria-label={t('data.title')} {...drop}>
        <header className="data-head">
          <h2 className="big">{t('data.title')}</h2>
          <Tabs<DataView> label={t('data.title')} prefix="data" value={view} onChange={setView} options={[{ value: 'own', label: t('data.own') }, { value: 'saved', label: t('data.saved') }, { value: 'sample', label: t('data.sample') }]} />
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <input ref={field} type="file" accept=".xlsx,.json" hidden aria-label={t('data.choose_file')} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void read(picked); }} />
        <div className="data-body" role="tabpanel" id={`data-panel-${view}`} aria-labelledby={`data-tab-${view}`}>
          {view === 'saved' && <Library t={t} f={f} onOpened={onClose} onLimit={setLimit} />}
          {view === 'sample' && <Examples t={t} f={f} onOpened={onClose} />}
          {view === 'own' && (
            <div className="data-cols is-single">
              <div className="steps">
                <button type="button" className="dropzone" data-first disabled={f.opening} onClick={() => field.current?.click()}><strong className="big">{t(dropping ? 'page.drop_here' : 'data.prompt')}</strong><span>{t('data.formats')}</span></button>
                {f.opening && <p className="note" role="status">{t('data.loading')}</p>}
                {error && <p className="note is-wrong" role="alert">{error}</p>}
                <p className="note layout-note">{t('data.layout', { sheets: SHEETS.join(', ') })} <button type="button" className="plain" onClick={() => setView('sample')}>{t('data.sample')}</button></p>
              </div>
            </div>
          )}
        </div>
        <footer className="data-foot"><p role="status">{foot}</p><button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button></footer>
      </div>
    </div>, document.body);
}

/** Example scenarios, to look around with or to fill in with one's own data. */
function Examples({ t, f, onOpened }: { t: Translator; f: Routing; onOpened: () => void }) {
  const [all, setAll] = useState<ScenarioTemplate[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    listTemplates().then((found) => { if (live) setAll(found); }, (problem) => { if (live) setError(`${t('data.samples_error')}. ${f.explain(problem)}`); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async (template: ScenarioTemplate) => {
    setError('');
    try { if (await f.useTemplate(template)) onOpened(); } catch (problem) { setError(`${t('notice.open_error')}. ${f.explain(problem)}`); }
  };
  const download = async (template: ScenarioTemplate) => {
    setLoading(template.id);
    setError('');
    try { await downloadTemplate(template); } catch (problem) { setError(`${t('notice.download_error')}. ${f.explain(problem)}`); } finally { setLoading(null); }
  };
  return (
    <section className="library examples" aria-label={t('data.sample')}>
      {error && <p className="note is-wrong" role="alert">{error}</p>}
      {!all?.length && !error && <p className="none" role="status">{t(all ? 'data.samples_none' : 'data.samples_loading')}</p>}
      <ul>
        {all?.map((template) => (
          <li key={template.id}>
            <h3 className="big">{template.name}</h3>
            <p>{template.location} · {t.count('depot', template.counts.depots)} · {t.count('customer', template.counts.customers)} · {t.count('vehicle', template.counts.vehicles)}</p>
            <p className="note">{template.vehicle_types.join(', ')} · {template.currency}</p>
            <div className="acts">
              <button type="button" className="btn dark" disabled={f.opening} aria-busy={f.opening} onClick={() => { void open(template); }}>{t('data.sample_open')}</button>
              <button type="button" className="btn line" disabled={loading !== null} aria-busy={loading === template.id} onClick={() => { void download(template); }}><Download size={18} aria-hidden="true" />{t('data.sample_download')}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
