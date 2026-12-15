// The library of saved inputs: the "My inputs" tab of the input popup and the save popup.
import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, FolderOpen, LoaderCircle, PencilLine, Plus, Save, Trash2, X } from 'lucide-react';
import { deleteSaved, listSaved, openVersion, renameSaved } from './api';
import { Dialog } from './Dialogs';
import type { Translator } from './i18n';
import type { OpenedVersion, SavedInput, SavedRoster, SavedVersion } from './types';

/** The saved input whose version is on screen. */
export interface OpenSaved { id: string; name: string; versionId: string; versionNumber: number }

const when = (value: string, t: Translator) =>
  new Date(value).toLocaleString({ en: 'en-GB', vi: 'vi-VN', de: 'de-DE' }[t.lang], { dateStyle: 'medium', timeStyle: 'short' });

const message = (problem: unknown, t: Translator) => {
  const text = problem instanceof Error ? problem.message : '';
  return !text || /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('libraryFailed') : text;
};

function RosterLine({ roster, t }: { roster: SavedRoster | null; t: Translator }) {
  if (!roster) return <span className="wfs-library-roster is-empty">{t('noSavedRoster')}</span>;
  const { summary } = roster;
  const notes = [
    summary.repaired && t('rosterRepaired'),
    summary.edited && t('rosterEdited'),
    summary.wards !== null && t('rosterWards', t.n(summary.wards)),
  ].filter(Boolean).join(' · ');
  const tone = !summary.legal ? 'is-bad' : summary.missing_staff ? 'is-warn' : '';
  return (
    <span className={`wfs-library-roster ${tone}`}>
      {summary.legal ? <Check size={12} /> : <AlertTriangle size={12} />}
      {t('savedRosterLine', t.n(summary.cover_percent, Number.isInteger(summary.cover_percent) ? 0 : 1), t.n(summary.breaches))}
      {notes && <em>{notes}</em>}
    </span>
  );
}

export function LibraryPane({ current, onOpened, onRenamed, onDeleted, onTemplates, t }: {
  current: OpenSaved | null;
  onOpened: (opened: OpenedVersion) => void;
  onRenamed: (id: string, name: string) => void;
  onDeleted: (id: string) => void;
  onTemplates: () => void;
  t: Translator;
}) {
  const [inputs, setInputs] = useState<SavedInput[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(current?.id ?? null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => listSaved().then(setInputs).catch((problem) => { setInputs([]); setError(message(problem, t)); });
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try { await action(); } catch (problem) { setError(message(problem, t)); } finally { setBusy(null); }
  };
  const rename = (event: FormEvent, input: SavedInput) => {
    event.preventDefault();
    const next = name.trim();
    if (!next || next === input.name) { setRenaming(null); return; }
    void run(`rename-${input.id}`, async () => {
      const renamed = await renameSaved(input.id, next);
      onRenamed(renamed.id, renamed.name);
      setRenaming(null);
      await load();
    });
  };
  const remove = (input: SavedInput) => void run(`delete-${input.id}`, async () => {
    await deleteSaved(input.id);
    onDeleted(input.id);
    setDeleting(null);
    await load();
  });
  const open = (input: SavedInput, version: SavedVersion) => void run(`open-${version.id}`, async () => onOpened(await openVersion(input.id, version.id)));

  if (inputs === null) return <p className="wfs-none" role="status"><LoaderCircle size={16} className="wfs-spin" />{t('libraryLoading')}</p>;
  if (!inputs.length) {
    return (
      <div className="wfs-library-empty">
        <FolderOpen size={26} />
        <strong>{t('libraryEmptyTitle')}</strong>
        <p>{t('libraryEmptyText')}</p>
        {error && <p className="wfs-trouble" role="alert">{error}</p>}
        <button type="button" className="wfs-button" onClick={onTemplates}>{t('browseTemplates')}</button>
      </div>
    );
  }
  const selected = inputs.find((input) => input.id === chosen) ?? inputs[0];
  return (
    <div className="wfs-library">
      <ul className="wfs-library-list" aria-label={t('tabLibrary')}>
        {inputs.map((input) => (
          <li key={input.id} className={input.id === selected.id ? 'is-selected' : ''}>
            {renaming === input.id ? (
              <form className="wfs-library-rename" onSubmit={(event) => rename(event, input)}>
                <input className="ops-input" autoFocus value={name} maxLength={120} aria-label={t('inputName')} onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setRenaming(null); } }} />
                <button type="submit" className="wfs-row-button" aria-label={t('save')} disabled={busy !== null}><Check size={14} /></button>
                <button type="button" className="wfs-row-button" aria-label={t('cancel')} onClick={() => setRenaming(null)}><X size={14} /></button>
              </form>
            ) : (
              <>
                <button type="button" className="wfs-library-pick" aria-pressed={input.id === selected.id} onClick={() => { setChosen(input.id); setDeleting(null); }}>
                  <strong>{input.name}{current?.id === input.id && <span className="ops-pill is-gold">{t('isOpen')}</span>}</strong>
                  <small>{input.source_filename || t('createdInApp')}</small>
                  <small>{t('versionN', input.latest_version?.version_number ?? 0)} · {when(input.updated_at, t)}</small>
                </button>
                <span className="wfs-library-actions">
                  {deleting === input.id ? (
                    <>
                      <button type="button" className="wfs-button is-danger" disabled={busy !== null} onClick={() => remove(input)}>{busy === `delete-${input.id}` ? <LoaderCircle size={13} className="wfs-spin" /> : t('delete')}</button>
                      <button type="button" className="wfs-row-button is-plain" aria-label={t('keep')} title={t('keep')} onClick={() => setDeleting(null)}><X size={14} /></button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="wfs-row-button is-plain" title={t('rename')} aria-label={`${t('rename')}: ${input.name}`} onClick={() => { setRenaming(input.id); setName(input.name); }}><PencilLine size={14} /></button>
                      <button type="button" className="wfs-row-button" title={t('delete')} aria-label={`${t('delete')}: ${input.name}`} onClick={() => setDeleting(input.id)}><Trash2 size={14} /></button>
                    </>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <section className="wfs-library-versions" aria-label={t('versions')}>
        <h3>{t('versions')}</h3>
        {selected.versions.map((version) => {
          const input = version.summary;
          const isOpen = current?.versionId === version.id;
          return (
            <article key={version.id} className={isOpen ? 'is-open' : ''}>
              <div>
                <strong>{t('versionN', version.version_number)}{isOpen && <span className="ops-pill is-gold">{t('isOpen')}</span>}</strong>
                <small>{when(version.created_at, t)}</small>
                <small>{t('versionInput', t.n(input.staff), t.n(input.wards), t.n(input.days), t.day(input.start_date))}</small>
                <RosterLine roster={version.latest_roster} t={t} />
              </div>
              <button type="button" className="wfs-button is-primary" disabled={busy !== null} onClick={() => open(selected, version)}>
                {busy === `open-${version.id}` ? <LoaderCircle size={15} className="wfs-spin" /> : <FolderOpen size={15} />}{t('open')}
              </button>
            </article>
          );
        })}
      </section>
      {error && <p className="wfs-trouble wfs-library-error" role="alert">{error}</p>}
      <p className="wfs-dialog-hint wfs-library-privacy">{t('libraryPrivacy')}</p>
    </div>
  );
}

export function SaveDialog({ current, changed, defaultName, saving, error, withRoster, onSaveVersion, onSaveNew, onClose, t }: {
  current: OpenSaved | null; changed: boolean; defaultName: string; saving: boolean; error: string | null;
  /** A roster made from exactly this input is on screen and is kept with it. */
  withRoster: boolean;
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
        <div className="wfs-save-current">
          <span>
            <strong>{current.name}</strong>
            <small>{t(changed ? 'unsavedVersion' : 'savedVersion', current.versionNumber)}</small>
          </span>
          <button type="button" className="wfs-button is-primary" disabled={(!changed && !withRoster) || saving} onClick={onSaveVersion}>
            {saving ? <LoaderCircle size={15} className="wfs-spin" /> : <Save size={15} />}{changed ? t('saveAsVersion', current.versionNumber + 1) : t('saveRosterOnly')}
          </button>
        </div>
      )}
      <form className="wfs-save-new" onSubmit={submit}>
        <label className="ops-field"><span>{t(current ? 'saveAsNew' : 'inputName')}</span>
          <input className="ops-input" value={name} maxLength={120} autoFocus={!current} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="submit" className={`wfs-button ${current ? '' : 'is-primary'}`} disabled={!name.trim() || saving}>
          {saving && !current ? <LoaderCircle size={15} className="wfs-spin" /> : current ? <Plus size={15} /> : <Save size={15} />}{t(current ? 'saveAsNew' : 'saveToLibrary')}
        </button>
      </form>
      <p className="wfs-dialog-hint">{t(withRoster ? 'saveWithRoster' : 'saveWithoutRoster')}</p>
      {error && <p className="wfs-trouble" role="alert">{error}</p>}
    </Dialog>
  );
}
