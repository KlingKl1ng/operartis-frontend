import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, CloudUpload, Download, FileSpreadsheet, FolderOpen, PencilLine, Save, Sparkles, Trash2, TrendingUp, Upload, X } from 'lucide-react';
import { Modal } from '../../../app-shared/ui';
import { deleteSavedInput, getSavedInput, listSavedInputs, listTemplates, renameSavedInput, type TemplateInfo } from '../api/inventory';
import type { ForecastRun } from '../domain/forecastRun';
import type { SavedInputInfo, VersionInfo } from '../domain/library';
import type { TextKey, Translator } from '../i18n';
import { ForecastRunList } from './ForecastRunDialog';
import { label as upper } from './Label';

/** The page's own wording for the Operartis templates it knows; others keep the server's text. */
const TEMPLATE_TEXT: Record<string, { name: TextKey; description: TextKey }> = {
  example: { name: 'templateExampleName', description: 'templateExampleDescription' },
};

const SOURCE_NAME: Record<string, TextKey> = { template: 'sourceTemplate', upload: 'sourceUpload', forecast_run: 'sourceForecastRun' };

/** The four tabs of the input data popup: what was saved before, and the three ways to start a new input. */
type LibraryTab = 'saved' | 'template' | 'upload' | 'run';
const TABS: Array<{ id: LibraryTab; label: TextKey; icon: ReactNode }> = [
  { id: 'saved', label: 'tabMyInputs', icon: <FolderOpen size={15} /> },
  { id: 'template', label: 'wayTemplate', icon: <FileSpreadsheet size={15} /> },
  { id: 'upload', label: 'wayUpload', icon: <Upload size={15} /> },
  { id: 'run', label: 'wayForecastRun', icon: <TrendingUp size={15} /> },
];

/** What a version holds and what its last optimization gave, in one line each. */
function versionLines(version: VersionInfo, t: Translator): { content: string; missing: number; result: string | null } {
  const summary = version.summary;
  const products = summary.counts?.products ?? 0;
  const source = summary.source?.kind ? t(SOURCE_NAME[summary.source.kind] || 'sourceUpload') : '';
  const content = [`${t.format.number(products, 0, 0)} ${t('products')}`, source].filter(Boolean).join(' · ');
  const result = version.latest_result?.summary;
  return {
    content,
    missing: summary.missing?.initial_stock ?? 0,
    result: result && result.avg_alpha != null
      ? t('savedResultLine', t.format.number(result.successful, 0, 0), t.format.fixed(result.avg_alpha * 100, 1), t.format.fixed((result.avg_beta ?? 0) * 100, 1))
      : null,
  };
}

interface InputLibraryProps {
  t: Translator;
  /** Something else is going on (a run, a file being read): starting something new waits. */
  busy: boolean;
  /** The saved input and version that are open on the page, if any. */
  current: { inputId: string; versionId: string } | null;
  /** Asked before something replaces what is on the page; false keeps it. */
  mayReplace: () => boolean;
  onTemplate: () => void;
  onDownloadTemplate: () => void;
  /** A file was dropped or chosen: it goes on to the column mapping. */
  onFile: (file: File) => void;
  onForecastRun: (run: ForecastRun) => void;
  onOpen: (inputId: string, versionId: string) => void;
  /** The open saved input was renamed or deleted here. */
  onRenamed: (inputId: string, name: string) => void;
  onDeleted: (inputId: string) => void;
  onClose: () => void;
}

/**
 * The input data popup, behind the sidebar's data button, built like the
 * routing module's Scenarios popup: the inputs saved before with their version
 * history, and the three ways to start a new one (the Operartis example, an
 * own file, a forecast run).
 */
export function InputLibrary({ t, busy, current, mayReplace, onTemplate, onDownloadTemplate, onFile, onForecastRun, onOpen, onRenamed, onDeleted, onClose }: InputLibraryProps) {
  const [tab, setTab] = useState<LibraryTab>('saved');
  // Until the user picks a tab, an empty library gives way to the template.
  const tabChosen = useRef(false);
  const [items, setItems] = useState<SavedInputInfo[] | null>(null);
  const [limit, setLimit] = useState(50);
  const [templates, setTemplates] = useState<TemplateInfo[] | null>(null);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(current?.inputId ?? null);
  const [versions, setVersions] = useState<Record<string, VersionInfo[]>>({});
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const message = (problem: unknown) => {
    const text = problem instanceof Error ? problem.message : String(problem);
    return /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('connectionFailed') : text;
  };

  const choose = (next: LibraryTab) => { tabChosen.current = true; setTab(next); setError(null); };

  const load = () => listSavedInputs()
    .then((answer) => {
      setItems(answer.saved_inputs);
      setLimit(answer.limits?.saved_inputs ?? 50);
      setError(null);
      if (answer.saved_inputs.length === 0 && !tabChosen.current) setTab('template');
    })
    .catch((problem) => { setItems((known) => known ?? []); setError(`${t('libraryLoadError')}: ${message(problem)}`); });

  useEffect(() => {
    void load();
    listTemplates()
      .then((answer) => setTemplates(answer.templates))
      .catch((problem) => { setTemplates([]); setTemplatesError(`${t('templatesLoadError')}: ${message(problem)}`); });
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // Loaded when the popup opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The version history shown is that of the selected saved input: the open one, else the first.
  const selected = items?.find((item) => item.id === selectedId) ?? items?.[0] ?? null;
  const selectedKey = selected?.id ?? null;
  useEffect(() => {
    if (!selectedKey || versions[selectedKey]) return;
    let live = true;
    getSavedInput(selectedKey)
      .then((full) => { if (live) setVersions((known) => ({ ...known, [selectedKey]: full.versions || [] })); })
      .catch((problem) => { if (live) setError(message(problem)); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  const act = async (key: string, action: () => Promise<void>) => {
    if (working) return;
    setWorking(key);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(message(problem));
    } finally {
      setWorking(null);
    }
  };

  const rename = (id: string, name: string) => act(`rename-${id}`, async () => {
    const trimmed = name.trim();
    setRenaming(null);
    if (!trimmed) return;
    await renameSavedInput(id, trimmed);
    onRenamed(id, trimmed);
    await load();
  });

  const remove = (id: string) => act(`delete-${id}`, async () => {
    setConfirmDelete(null);
    await deleteSavedInput(id);
    onDeleted(id);
    if (selectedId === id) setSelectedId(null);
    await load();
  });

  const takeFile = (file: File | undefined) => { if (file && !busy) onFile(file); };

  const savedTab = items === null ? (
    <p className="inv-dialog-hint" role="status">{t('libraryLoading')}</p>
  ) : items.length === 0 ? (
    <div className="inv-lib-empty">
      <FolderOpen size={30} />
      <strong>{t('noSavedInputs')}</strong>
      <span>{t('libraryEmpty')}</span>
      <button className="inv-dialog-button" type="button" onClick={() => choose('template')}>{t('browseTemplates')}</button>
    </div>
  ) : (
    <div className="inv-lib">
      <ul className="inv-lib-list" aria-label={t('tabMyInputs')}>
        {items.map((item) => {
          const isOpen = current?.inputId === item.id;
          return (
            <li key={item.id} className={`inv-lib-item ${selected?.id === item.id ? 'is-selected' : ''}`}>
              {renaming?.id === item.id ? (
                <form className="inv-lib-rename" onSubmit={(event) => { event.preventDefault(); void rename(item.id, renaming.name); }}>
                  <input
                    autoFocus
                    value={renaming.name}
                    maxLength={120}
                    aria-label={t('inputName')}
                    onChange={(event) => setRenaming({ id: item.id, name: event.target.value })}
                    onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setRenaming(null); } }}
                  />
                  <button type="submit" aria-label={t('save')} disabled={working !== null}><Check size={14} /></button>
                  <button type="button" aria-label={t('cancel')} onClick={() => setRenaming(null)}><X size={14} /></button>
                </form>
              ) : (
                <button type="button" className="inv-lib-select" aria-pressed={selected?.id === item.id} onClick={() => { setSelectedId(item.id); setConfirmDelete(null); }}>
                  <strong>{item.name}{isOpen && <span className="inv-lib-badge">{t('open')}</span>}</strong>
                  <small>{item.source_filename || t(SOURCE_NAME[item.latest_version?.summary.source?.kind || 'upload'])}</small>
                  <small>{t('versionShort', item.latest_version?.version_number ?? 0)} · {t.format.dateTime(item.updated_at)}</small>
                </button>
              )}
              {renaming?.id !== item.id && (
                <div className="inv-lib-actions">
                  {confirmDelete === item.id ? (
                    <>
                      <button type="button" className="is-danger" onClick={() => void remove(item.id)} disabled={working !== null}>{t('delete')}</button>
                      <button type="button" onClick={() => setConfirmDelete(null)} aria-label={t('cancel')}><X size={13} /></button>
                    </>
                  ) : (
                    <>
                      <button type="button" title={t('rename')} aria-label={`${t('rename')}: ${item.name}`} onClick={() => { setRenaming({ id: item.id, name: item.name }); setConfirmDelete(null); }}><PencilLine size={13} /></button>
                      <button type="button" title={t('delete')} aria-label={`${t('delete')}: ${item.name}`} onClick={() => setConfirmDelete(item.id)}><Trash2 size={13} /></button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="inv-lib-versions" aria-label={t('versionHistory')}>
        <span className="inv-eyebrow">{t('versionHistory')}</span>
        {selected && !versions[selected.id] && <p className="inv-dialog-status" role="status">{t('libraryLoading')}</p>}
        {selected && versions[selected.id]?.map((version) => {
          const detail = versionLines(version, t);
          const isOpen = current?.inputId === selected.id && current.versionId === version.id;
          return (
            <article key={version.id} className={`inv-version-card ${isOpen ? 'is-open' : ''}`}>
              <div>
                <strong>{t('versionNumber', version.version_number)}{isOpen && <span className="inv-lib-badge">{t('open')}</span>}</strong>
                <small>{t.format.dateTime(version.created_at)}</small>
                <small>{detail.content}</small>
                {detail.missing > 0 && <small className="is-warning">{t('stockMissingCount', t.format.number(detail.missing, 0, 0))}</small>}
                {detail.result
                  ? <span className="inv-version-result"><Sparkles size={12} /> {upper(detail.result)}</span>
                  : <span className="inv-version-result is-empty">{t('noSavedResult')}</span>}
              </div>
              <button className="inv-dialog-button is-primary" type="button" disabled={busy || working !== null || isOpen} onClick={() => onOpen(selected.id, version.id)}>
                <FolderOpen size={15} /> {t('open')}
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );

  const templateTab = (
    <>
      <p className="inv-dialog-hint">{t('templateHint')}</p>
      {templates === null && <p className="inv-dialog-status" role="status">{t('libraryLoading')}</p>}
      {templatesError && <p className="inv-runs-error inv-dialog-error" role="alert">{templatesError}</p>}
      <div className="inv-template-list">
        {templates?.map((template) => (
          <div key={template.id} className="inv-template-card is-selected">
            <div className="inv-template-select">
              <span className="inv-template-title"><strong>{TEMPLATE_TEXT[template.id] ? t(TEMPLATE_TEXT[template.id].name) : template.name}</strong></span>
              <span className="inv-template-counts">
                <span><b>{t.format.number(template.products, 0, 0)}</b> {t('products')}</span>
                <span><b>{t.format.number(template.periods, 0, 0)}</b> {t(template.frequency === 'weekly' ? 'weeksUnit' : 'periodsUnit')}</span>
              </span>
              <span className="inv-template-meta">{TEMPLATE_TEXT[template.id] ? t(TEMPLATE_TEXT[template.id].description) : template.description}</span>
            </div>
            <button type="button" className="inv-template-download" onClick={onDownloadTemplate} title={`${t('downloadTemplate')}: ${template.filename}`} aria-label={t('downloadTemplate')}><Download size={15} /></button>
          </div>
        ))}
      </div>
    </>
  );

  const uploadTab = (
    <>
      <label
        className={`inv-drop-zone ${dragging ? 'is-dragging' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); takeFile(event.dataTransfer.files?.[0]); }}
      >
        <input type="file" accept=".xlsx,.xls,.csv" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; takeFile(file); }} />
        <CloudUpload size={32} />
        <strong>{t('dropFile')}</strong>
        <span>{t('dropFileHint')}</span>
      </label>
      <p className="inv-dialog-hint">{t('wayUploadText')}</p>
      <p className="inv-dialog-hint">{t('uploadLayoutHint')} <button type="button" className="inv-text-link" onClick={() => choose('template')}>{t('wayTemplate')}</button>.</p>
    </>
  );

  return (
    <div className="ops-modal-layer" role="presentation">
      <button className="ops-modal-backdrop" type="button" onClick={onClose} aria-label={t('close')} tabIndex={-1} />
      <div className="ops-modal inv-dialog" role="dialog" aria-modal="true" aria-labelledby="inv-input-dialog-title">
        <header className="inv-dialog-header">
          <div>
            <span className="inv-dialog-icon"><FileSpreadsheet size={20} /></span>
            <span><h2 id="inv-input-dialog-title">{t('inputData')}</h2><small>{t('inputDataSubtitle')}</small></span>
          </div>
          <button className="ops-icon-button" type="button" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
        </header>

        <div className="inv-dialog-tabs" role="tablist" aria-label={t('inputData')}>
          {TABS.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => choose(item.id)}>
              {item.icon} {t(item.label)}
            </button>
          ))}
        </div>

        <div className="inv-dialog-body ops-scroller" role="tabpanel">
          {tab === 'saved' && savedTab}
          {tab === 'template' && templateTab}
          {tab === 'upload' && uploadTab}
          {tab === 'run' && (
            <>
              <p className="inv-dialog-hint">{t('wayForecastRunText')}</p>
              <div className="inv-dialog-runs"><ForecastRunList onLoaded={onForecastRun} mayOpen={mayReplace} runInUse={null} t={t} /></div>
            </>
          )}
          {error && <p className="inv-runs-error inv-dialog-error" role="alert">{error}</p>}
        </div>

        <footer className="ops-modal-footer inv-dialog-footer">
          <span className="inv-dialog-note">{tab === 'saved' ? t('libraryNotePrivate', t.format.number(limit, 0, 0)) : t('libraryNoteConfirm')}</span>
          <button className="inv-dialog-button" type="button" onClick={onClose}>{t(tab === 'saved' ? 'close' : 'cancel')}</button>
          {tab === 'template' && (
            <button className="inv-dialog-button is-primary" type="button" onClick={onTemplate} disabled={busy || !templates?.length}>
              <Check size={15} /> {t('useTemplate')}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

/** Ask for the name under which the input on the page is saved. */
export function SaveInputDialog({ suggested, saving, onSave, onClose, t }: {
  suggested: string;
  saving: boolean;
  onSave: (name: string) => void;
  onClose: () => void;
  t: Translator;
}) {
  const [name, setName] = useState(suggested);
  const usable = name.trim().length > 0 && !saving;
  return (
    <Modal
      title={t('saveInputTitle')}
      onClose={onClose}
      closeLabel={t('close')}
      width={440}
      footer={(
        <>
          <button className="inv-dialog-button" type="button" onClick={onClose}>{t('cancel')}</button>
          <button className="inv-dialog-button is-primary" type="button" disabled={!usable} onClick={() => onSave(name.trim())}>
            <Save size={15} aria-hidden="true" /> {t(saving ? 'saving' : 'save')}
          </button>
        </>
      )}
    >
      <label className="ops-field">
        <span>{t('inputName')}</span>
        <input
          className="ops-input"
          autoFocus
          value={name}
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter' && usable) onSave(name.trim()); }}
        />
      </label>
      <p className="inv-hint">{t('saveInputHint')}</p>
    </Modal>
  );
}
