// The input popup: My inputs, an Operartis template, or an own Excel or JSON file.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Download, FileSpreadsheet, FolderOpen, Hospital, Upload, X } from 'lucide-react';
import { listSaved, listTemplates } from './api';
import type { TextKey, Translator } from './i18n';
import type { TemplateInfo } from './types';
import type { LangCode } from '../../app-shared/hooks';

export function Dialog({ icon, title, subtitle, onClose, footer, children, t }: {
  icon: ReactNode; title: string; subtitle: string; onClose: () => void; footer?: ReactNode; children: ReactNode; t: Translator;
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
      <div className="ops-modal wfs-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <header className="wfs-dialog-header">
          <span className="wfs-dialog-icon">{icon}</span>
          <span><h2>{title}</h2><small>{subtitle}</small></span>
          <button className="ops-icon-button" type="button" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
        </header>
        <div className="wfs-dialog-body ops-scroller">{children}</div>
        {footer && <footer className="ops-modal-footer wfs-dialog-footer">{footer}</footer>}
      </div>
    </div>
  );
}

export function InputDialog({ busy, trouble, library, onTemplate, onDownload, onFile, onClose, t, lang }: {
  busy: string | null;
  trouble: string | null;
  /** The "My inputs" tab; it gets a way to switch to the templates. */
  library: (showTemplates: () => void) => ReactNode;
  onTemplate: (template: TemplateInfo) => void;
  onDownload: (template: TemplateInfo) => void;
  onFile: (file: File) => void;
  onClose: () => void;
  t: Translator;
  lang: LangCode;
}) {
  const [tab, setTab] = useState<'library' | 'template' | 'upload'>(trouble ? 'upload' : 'template');
  const touched = useRef(false);
  const choose = (next: typeof tab) => { touched.current = true; setTab(next); };
  // Start in "My inputs" once something is saved there; until then the templates are the useful first step.
  useEffect(() => { if (!trouble) listSaved().then((inputs) => { if (inputs.length && !touched.current) setTab('library'); }).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [templates, setTemplates] = useState<TemplateInfo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { listTemplates(lang).then(setTemplates).catch(() => setFailed(true)); }, [lang]);
  const tabs: Array<[typeof tab, TextKey, ReactNode]> = [
    ['library', 'tabLibrary', <FolderOpen size={15} />], ['template', 'tabTemplate', <FileSpreadsheet size={15} />], ['upload', 'tabUpload', <Upload size={15} />],
  ];

  return (
    <Dialog icon={<Hospital size={19} />} title={t('inputTitle')} subtitle={t('inputSubtitle')} onClose={onClose} t={t}>
      <div className="wfs-dialog-tabs" role="tablist">
        {tabs.map(([id, text, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => choose(id)}>{icon}{t(text)}</button>
        ))}
      </div>
      {tab === 'library' && library(() => choose('template'))}
      {tab === 'template' && (
        <>
          <p className="wfs-dialog-hint">{t('templateHint')}</p>
          {!templates && <p className="wfs-none">{t(failed ? 'connectionFailed' : 'templatesLoading')}</p>}
          <div className="wfs-templates">
            {templates?.map((template) => (
              <div key={template.id} className="wfs-template">
                <span className="wfs-template-flag">{template.rule_set}</span>
                <span>
                  {/* The server names the example in the page language, the same name the data card shows once loaded. */}
                  <strong>{template.name}</strong>
                  <small>{t.maybe(`template_${template.id}_text`, template.description || '')}</small>
                  <small className="wfs-template-meta">{t('templateMeta', t.n(template.counts.staff), t.n(template.counts.wards), t.n(template.days), t.day(template.start_date))}</small>
                </span>
                <button type="button" className="ops-icon-button" onClick={() => onDownload(template)} title={t('downloadTemplate')} aria-label={t('downloadTemplate')}><Download size={16} /></button>
                <button type="button" className="wfs-button is-primary" disabled={Boolean(busy)} onClick={() => onTemplate(template)}>
                  <Check size={15} />{busy === template.id ? t('reading') : t('useTemplate')}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {tab === 'upload' && (
        <>
          <button
            type="button" className={`wfs-drop ${over ? 'is-over' : ''}`} disabled={Boolean(busy)} onClick={() => picker.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(event) => { event.preventDefault(); setOver(false); const file = event.dataTransfer.files[0]; if (file && !busy) onFile(file); }}
          >
            <Upload size={26} /><strong>{t(busy === 'file' ? 'reading' : 'dropFile')}</strong><small>{t('orChoose')}</small>
          </button>
          <input ref={picker} type="file" hidden accept=".xlsx,.xlsm,.json" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onFile(file); }} />
          {trouble && <div className="wfs-trouble" role="alert"><strong>{t('importFailed')}</strong><p>{trouble}</p></div>}
          <p className="wfs-dialog-hint">{t('uploadHint')}</p>
          {templates?.[0] && (
            <p className="wfs-dialog-hint"><button type="button" className="wfs-link" onClick={() => onDownload(templates[0])}><Download size={13} />{t('downloadTemplate')}</button></p>
          )}
        </>
      )}
    </Dialog>
  );
}
