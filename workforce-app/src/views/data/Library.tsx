import { useEffect, useRef, useState } from 'react';
import { deleteSaved, listSaved, renameSaved } from '../../api/roster';
import type { RosterState } from '../../data/useRoster';
import { coverShown } from '../../domain/roster';
import type { SavedInput, SavedVersion } from '../../domain/types';
import type { Translator } from '../../i18n';

/** What the roster kept with a version says, in one line. */
export function rosterLine(t: Translator, version: SavedVersion): { text: string; wrong: boolean } {
  const summary = version.latest_roster?.summary;
  if (!summary) return { text: t('library.no_roster'), wrong: false };
  const text = [
    t('library.roster', { cover: t.percent(coverShown(summary.cover_percent, summary.missing_staff), 1) }),
    t(summary.breaches === 1 ? 'library.broken_one' : 'library.broken_many', { count: t.number(summary.breaches) }),
    summary.repaired && t('library.repaired'), summary.edited && t('library.edited'), summary.wards !== null && t('library.only', { wards: t.count('ward', summary.wards) }),
  ].filter(Boolean).join(' · ');
  return { text, wrong: !summary.legal };
}

/** The saved inputs, each with its versions and the roster kept with them. */
export function Library({ t, f, onOpened, onSamples }: { t: Translator; f: RosterState; onOpened: () => void; onSamples: () => void }) {
  const [all, setAll] = useState<SavedInput[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [editing, setEditing] = useState<{ id: string; what: 'rename' | 'delete'; name: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const detail = all?.find((item) => item.id === chosen) ?? null;

  useEffect(() => {
    let live = true;
    listSaved().then((found) => {
      if (!live) return;
      setAll(found);
      // The open one first, so its other versions are at hand.
      setChosen((found.find((item) => item.id === f.saved?.id) ?? found[0])?.id ?? null);
    }).catch((problem) => { if (live) setError(`${t('library.error')} ${f.explain(problem)}`); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) { setError(f.explain(problem)); } finally { setBusy(false); }
  };
  const back = (id: string) => { setEditing(null); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)?.focus()); };
  const rename = (item: SavedInput, name: string) => act(async () => {
    if (name !== item.name) { const answer = await renameSaved(item.id, name); f.renamed(answer.id, answer.name); setAll(await listSaved()); }
    back(item.id);
  });
  const remove = (item: SavedInput) => act(async () => {
    await deleteSaved(item.id);
    f.deleted(item.id);
    setEditing(null);
    const left = await listSaved();
    setAll(left);
    setChosen((now) => (now === item.id ? left[0]?.id ?? null : now));
  });

  return (
    <section className="library" aria-label={t('data.saved')}>
      {error && <p role="alert" className="note is-wrong">{error}</p>}
      {all && !all.length && !error ? (
        <div className="none"><p>{t('library.empty')}</p><button type="button" className="plain" onClick={onSamples}>{t('library.see_samples')}</button></div>
      ) : (
        <div className="library-cols">
          <ul ref={list} className="library-list">
            {!all && !error && <li className="none" role="status">{t('library.loading')}</li>}
            {all?.map((item) => (
              <li key={item.id} data-id={item.id} className={chosen === item.id ? 'is-open' : undefined}>
                <button type="button" className="library-pick" disabled={busy} aria-pressed={chosen === item.id} onClick={() => { setChosen(item.id); setEditing(null); }}>
                  <strong>{item.name}{f.saved?.id === item.id && <small className="is-goldt"> · {t('library.open_now')}</small>}</strong>
                  <small>{[item.source_filename || t('library.from_sample'), t('library.version', { number: t.number(item.latest_version?.version_number ?? item.version_count) }), t.dateTime(item.updated_at)].join(' · ')}</small>
                </button>
                {editing?.id === item.id && editing.what === 'rename' ? (
                  <form className="library-edit" onSubmit={(event) => { event.preventDefault(); if (!busy && editing.name.trim()) void rename(item, editing.name.trim()); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); back(item.id); } }}>
                    <label className="field"><span>{t('page.save_name')}</span><input autoFocus value={editing.name} maxLength={120} disabled={busy} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
                    <button type="submit" className="btn dark small" disabled={busy || !editing.name.trim()}>{t('library.save_name')}</button>
                    <button type="button" className="plain" disabled={busy} onClick={() => back(item.id)}>{t('page.cancel')}</button>
                  </form>
                ) : editing?.id === item.id ? (
                  <div className="library-edit" role="alert">
                    <p><strong>{t('library.delete_question', { name: item.name })}</strong> {t('library.delete_text')}</p>
                    <button type="button" className="btn red small" disabled={busy} onClick={() => remove(item)}>{t('library.delete_yes')}</button>
                    <button type="button" className="plain" disabled={busy} onClick={() => back(item.id)}>{t('library.keep')}</button>
                  </div>
                ) : (
                  <p className="library-acts">
                    <button type="button" className="plain" disabled={busy} aria-label={`${t('library.rename')}: ${item.name}`} onClick={() => setEditing({ id: item.id, what: 'rename', name: item.name })}>{t('library.rename')}</button>
                    <button type="button" className="plain" disabled={busy} aria-label={`${t('library.delete')}: ${item.name}`} onClick={() => setEditing({ id: item.id, what: 'delete', name: item.name })}>{t('library.delete')}</button>
                  </p>
                )}
              </li>
            ))}
          </ul>
          {detail && <div role="region" aria-label={t('library.versions')}>
            <h3>{detail.name}</h3>
            {detail.versions.map((version) => {
              const isOpen = f.saved?.versionId === version.id;
              const { summary } = version;
              const kept = rosterLine(t, version);
              return (
                <article key={version.id} className="version">
                  <h4>{t('library.version', { number: t.number(version.version_number) })}{isOpen && <small className="is-goldt"> · {t('library.open_now')}</small>}</h4>
                  <p>{[t.dateTime(version.created_at), t.count('person', summary.staff), t.count('ward', summary.wards), t('data.days_from', { days: t.count('day', summary.days), date: t.day(summary.start_date, 'full') })].join(' · ')}</p>
                  <p className={`note ${kept.wrong ? 'is-wrong' : ''}`}>{kept.text}</p>
                  <div className="acts"><button type="button" className="btn dark small" disabled={busy || f.busy || f.opening || (isOpen && !f.dirty && !f.rosterUnsaved)} onClick={() => act(async () => { if (await f.openSaved(detail.id, version.id)) onOpened(); })}>{t('library.open')}</button></div>
                </article>
              );
            })}
          </div>}
        </div>
      )}
    </section>
  );
}
