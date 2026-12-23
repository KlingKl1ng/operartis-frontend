import { useEffect, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { Tabs, useWindow } from '../../../../app-shared/look/ui';
import { downloadTemplate, listTemplates } from '../../api/roster';
import type { RosterState } from '../../data/useRoster';
import type { TemplateInfo } from '../../domain/types';
import type { TextKey, Translator } from '../../i18n';
import { Library } from './Library';

export type DataView = 'own' | 'saved' | 'sample';
export const ACCEPTED = ['.xlsx', '.json'];
const MOST_BYTES = 10 * 1024 * 1024;

/** The window for the data: an own file, a saved input or an example. */
export function DataWindow({ t, f, view: startView, file: startFile, onClose }: { t: Translator; f: RosterState; view: DataView; file: File | null; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useWindow(box, onClose);
  const [view, setView] = useState<DataView>(startView);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [samples, setSamples] = useState<TemplateInfo[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  // The examples come with their ward, role and shift names in the language of the page.
  useEffect(() => {
    let live = true;
    setUnreachable(false);
    listTemplates(t.lang).then((found) => { if (live) setSamples(found); }).catch(() => { if (live) setUnreachable(true); });
    return () => { live = false; };
  }, [t.lang]);

  const read = async (file: File) => {
    setView('own');
    setTrouble(null);
    try {
      window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ACCEPTED, maxBytes: MOST_BYTES });
      if (await f.useFile(file)) onClose();
    } catch (problem) { setTrouble(f.explain(problem)); }
  };
  // A file chosen or dropped on the page before the window was open.
  const started = useRef(false);
  useEffect(() => { if (startFile && !started.current) { started.current = true; void read(startFile); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const open = async (sample: TemplateInfo) => {
    setTrouble(null);
    try { if (await f.useTemplate(sample)) onClose(); } catch (problem) { setTrouble(f.explain(problem)); }
  };
  const download = async (sample: TemplateInfo) => {
    setLoading(sample.id);
    setTrouble(null);
    try { await downloadTemplate(sample, t.lang); } catch (problem) { setTrouble(f.explain(problem)); } finally { setLoading(null); }
  };

  const drop = {
    onDragOver: (event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); const file = event.dataTransfer.files[0]; if (file && !f.opening) void read(file); },
  };
  const said = trouble && <div className="callout is-wrong" role="alert"><p><strong>{t(view === 'own' ? 'data.unreadable' : 'data.not_opened')}</strong></p><p>{trouble}</p></div>;
  return createPortal(
    <div className="layer is-full">
      <div ref={box} className={`data ${dropping ? 'is-dropping' : ''}`} role="dialog" aria-modal="true" aria-label={t('data.title')} {...drop}>
        <header className="data-head">
          <h2 className="big">{t('data.title')}</h2>
          <Tabs<DataView> label={t('data.title')} prefix="data" value={view} onChange={(next) => { setView(next); setTrouble(null); }} options={[{ value: 'own', label: t('data.own') }, { value: 'saved', label: t('data.saved') }, { value: 'sample', label: t('data.sample') }]} />
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <input ref={field} type="file" accept={ACCEPTED.join(',')} hidden aria-label={t('data.choose_file')} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void read(picked); }} />
        <div className="data-body" role="tabpanel" id={`data-panel-${view}`} aria-labelledby={`data-tab-${view}`}>
          {view === 'saved' && <Library t={t} f={f} onOpened={onClose} onSamples={() => setView('sample')} />}
          {view === 'sample' && (
            <section className="library examples" aria-label={t('data.sample')}>
              {said}
              {!samples && <p className={`none ${unreachable ? 'is-wrong' : ''}`} role="status">{t(unreachable ? 'notice.connection' : 'data.samples_loading')}</p>}
              <ul>
                {samples?.map((sample) => (
                  <li key={sample.id}>
                    <h3 className="big">{sample.name}</h3>
                    <p>{t.maybe(`sample.${sample.id}`, sample.description ?? '')}</p>
                    <p className="note">{[t.count('person', sample.counts.staff), t.count('ward', sample.counts.wards), t('data.days_from', { days: t.count('day', sample.days), date: t.day(sample.start_date, 'full') }), t(`rules.set_${sample.rule_set}` as TextKey)].join(' · ')}</p>
                    <div className="acts">
                      <button type="button" className="btn dark" disabled={f.opening} aria-busy={f.opening} aria-label={`${t('data.sample_open')}: ${sample.name}`} onClick={() => { void open(sample); }}>{t('data.sample_open')}</button>
                      <button type="button" className="btn line" disabled={loading !== null} aria-busy={loading === sample.id} aria-label={`${t('data.sample_download')}: ${sample.name}`} onClick={() => { void download(sample); }}><Download size={18} aria-hidden="true" />{t('data.sample_download')}</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {view === 'own' && (
            <div className="data-cols is-single">
              <div className="steps">
                {said}
                <button type="button" className="dropzone" data-first disabled={f.opening} onClick={() => field.current?.click()}><strong className="big">{t(dropping ? 'page.drop_here' : 'data.prompt')}</strong><span>{t('data.formats')}</span></button>
                {f.opening && <p className="note" role="status">{t('data.loading')}</p>}
                <p className="note layout-note">{t('data.layout')} {samples?.[0] && <button type="button" className="plain" disabled={loading !== null} aria-busy={loading !== null} onClick={() => { void download(samples[0]); }}>{t('data.layout_link')}</button>}</p>
              </div>
            </div>
          )}
        </div>
        <footer className="data-foot"><p role="status">{t(`data.note_${view}` as TextKey)}</p><button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button></footer>
      </div>
    </div>, document.body);
}
