// The library of saved plans: the "My plans" tab of the input popup and the save popup.
import { useEffect, useState, type FormEvent } from 'react';
import { Check, FolderOpen, LoaderCircle, PencilLine, Plus, Save, Trash2, X } from 'lucide-react';
import { deleteSaved, listSaved, openVersion, renameSaved } from './api';
import { Dialog } from './Dialogs';
import type { Translator } from './i18n';
import type { OpenedVersion, SavedPlan, SavedVersion } from './types';

/** The saved plan whose version is on screen. */
export interface OpenSaved { id: string; name: string; versionId: string; versionNumber: number }

const when = (value: string, t: Translator) =>
  new Date(value).toLocaleString({ en: 'en-GB', vi: 'vi-VN', de: 'de-DE' }[t.lang], { dateStyle: 'medium', timeStyle: 'short' });

const message = (problem: unknown, t: Translator) => {
  const text = problem instanceof Error ? problem.message : '';
  return !text || /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('libraryFailed') : text;
};

export function LibraryPane({ current, onOpened, onRenamed, onDeleted, onTemplates, t }: {
  current: OpenSaved | null;
  onOpened: (opened: OpenedVersion) => void;
  onRenamed: (id: string, name: string) => void;
  onDeleted: (id: string) => void;
  onTemplates: () => void;
  t: Translator;
}) {
  const [plans, setPlans] = useState<SavedPlan[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(current?.id ?? null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => listSaved().then(setPlans).catch((problem) => { setPlans([]); setError(message(problem, t)); });
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try { await action(); } catch (problem) { setError(message(problem, t)); } finally { setBusy(null); }
  };
  const rename = (event: FormEvent, plan: SavedPlan) => {
    event.preventDefault();
    const next = name.trim();
    if (!next || next === plan.name) { setRenaming(null); return; }
    void run(`rename-${plan.id}`, async () => {
      const renamed = await renameSaved(plan.id, next);
      onRenamed(renamed.id, renamed.name);
      setRenaming(null);
      await load();
    });
  };
  const remove = (plan: SavedPlan) => void run(`delete-${plan.id}`, async () => {
    await deleteSaved(plan.id);
    onDeleted(plan.id);
    setDeleting(null);
    await load();
  });
  const open = (plan: SavedPlan, version: SavedVersion) => void run(`open-${version.id}`, async () => onOpened(await openVersion(plan.id, version.id)));

  if (plans === null) return <p className="cnt-library-status" role="status"><LoaderCircle size={16} className="cnt-spin" />{t('libraryLoading')}</p>;
  if (!plans.length) {
    return (
      <div className="cnt-manual">
        <FolderOpen size={26} />
        <strong>{t('libraryEmptyTitle')}</strong>
        <p>{t('libraryEmptyText')}</p>
        {error && <p className="cnt-trouble" role="alert">{error}</p>}
        <button type="button" className="cnt-button" onClick={onTemplates}>{t('browseTemplates')}</button>
      </div>
    );
  }
  const selected = plans.find((plan) => plan.id === chosen) ?? plans[0];
  return (
    <div className="cnt-library">
      <ul className="cnt-library-list" aria-label={t('tabLibrary')}>
        {plans.map((plan) => (
          <li key={plan.id} className={plan.id === selected.id ? 'is-selected' : ''}>
            {renaming === plan.id ? (
              <form className="cnt-library-rename" onSubmit={(event) => rename(event, plan)}>
                <input className="ops-input" autoFocus value={name} maxLength={120} aria-label={t('planName')} onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setRenaming(null); } }} />
                <button type="submit" className="cnt-row-button" aria-label={t('save')} disabled={busy !== null}><Check size={14} /></button>
                <button type="button" className="cnt-row-button" aria-label={t('cancel')} onClick={() => setRenaming(null)}><X size={14} /></button>
              </form>
            ) : (
              <>
                <button type="button" className="cnt-library-pick" aria-pressed={plan.id === selected.id} onClick={() => { setChosen(plan.id); setDeleting(null); }}>
                  <strong>{plan.name}{current?.id === plan.id && <span className="ops-pill is-gold">{t('isOpen')}</span>}</strong>
                  <small>{plan.source_filename || t('createdInApp')}</small>
                  <small>{t('versionN', plan.latest_version?.version_number ?? 0)} · {when(plan.updated_at, t)}</small>
                </button>
                <span className="cnt-library-actions">
                  {deleting === plan.id ? (
                    <>
                      <button type="button" className="cnt-button is-danger" disabled={busy !== null} onClick={() => remove(plan)}>{busy === `delete-${plan.id}` ? <LoaderCircle size={13} className="cnt-spin" /> : t('delete')}</button>
                      <button type="button" className="cnt-row-button" aria-label={t('keep')} title={t('keep')} onClick={() => setDeleting(null)}><X size={14} /></button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="cnt-row-button is-plain" title={t('rename')} aria-label={`${t('rename')}: ${plan.name}`} onClick={() => { setRenaming(plan.id); setName(plan.name); }}><PencilLine size={14} /></button>
                      <button type="button" className="cnt-row-button" title={t('delete')} aria-label={`${t('delete')}: ${plan.name}`} onClick={() => setDeleting(plan.id)}><Trash2 size={14} /></button>
                    </>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <section className="cnt-library-versions" aria-label={t('versions')}>
        <h3>{t('versions')}</h3>
        {selected.versions.map((version) => {
          const goods = version.summary;
          const result = version.latest_result?.summary;
          const isOpen = current?.versionId === version.id;
          return (
            <article key={version.id} className={isOpen ? 'is-open' : ''}>
              <div>
                <strong>{t('versionN', version.version_number)}{isOpen && <span className="ops-pill is-gold">{t('isOpen')}</span>}</strong>
                <small>{when(version.created_at, t)}</small>
                <small>{t('versionGoods', t.n(goods.lines_selected), t.n(goods.units), t.n(goods.weight_kg / 1000, 1), goods.container_name)}</small>
                {result
                  ? <span className="cnt-library-result"><Check size={12} />{t('versionResult', t.n(result.containers), t.n(result.units_loaded), t.n(result.units_total))}</span>
                  : <span className="cnt-library-result is-empty">{t('noResult')}</span>}
              </div>
              <button type="button" className="cnt-button is-primary" disabled={busy !== null} onClick={() => open(selected, version)}>
                {busy === `open-${version.id}` ? <LoaderCircle size={15} className="cnt-spin" /> : <FolderOpen size={15} />}{t('open')}
              </button>
            </article>
          );
        })}
      </section>
      {error && <p className="cnt-trouble cnt-library-error" role="alert">{error}</p>}
    </div>
  );
}

export function SaveDialog({ current, changed, defaultName, saving, error, onSaveVersion, onSaveNew, onClose, t }: {
  current: OpenSaved | null; changed: boolean; defaultName: string; saving: boolean; error: string | null;
  onSaveVersion: () => void; onSaveNew: (name: string) => void; onClose: () => void; t: Translator;
}) {
  const [name, setName] = useState(current ? t('copyName', current.name) : defaultName);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && !saving) onSaveNew(name.trim());
  };
  return (
    <Dialog icon={<Save size={19} />} title={t('saveTitle')} subtitle={t('saveSubtitle')} onClose={onClose} t={t}>
      {current && (
        <div className="cnt-save-current">
          <span>
            <strong>{current.name}</strong>
            <small>{t(changed ? 'unsavedVersion' : 'savedVersion', current.versionNumber)}</small>
          </span>
          <button type="button" className="cnt-button is-primary" disabled={!changed || saving} onClick={onSaveVersion}>
            {saving ? <LoaderCircle size={15} className="cnt-spin" /> : <Save size={15} />}{t('saveAsVersion', current.versionNumber + 1)}
          </button>
        </div>
      )}
      <form className="cnt-save-new" onSubmit={submit}>
        <label className="ops-field"><span>{t(current ? 'saveAsNew' : 'planName')}</span>
          <input className="ops-input" value={name} maxLength={120} autoFocus={!current} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="submit" className={`cnt-button ${current ? '' : 'is-primary'}`} disabled={!name.trim() || saving}>
          {saving && !current ? <LoaderCircle size={15} className="cnt-spin" /> : current ? <Plus size={15} /> : <Save size={15} />}{t(current ? 'saveAsNew' : 'saveToLibrary')}
        </button>
      </form>
      {error && <p className="cnt-trouble" role="alert">{error}</p>}
    </Dialog>
  );
}
