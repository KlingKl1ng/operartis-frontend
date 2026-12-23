import { useEffect, useRef, useState } from 'react';
import { deleteSavedInput, getSavedInput, listSavedInputs, renameSavedInput } from '../../api/inventory';
import type { Optimizer } from '../../data/useOptimizer';
import type { SavedInputInfo, VersionInfo } from '../../domain/library';
import type { TextKey, Translator } from '../../i18n';

const KINDS: Record<string, TextKey> = { template: 'data.kind_template', upload: 'data.kind_upload', forecast_run: 'data.kind_forecast_run' };

/** The saved inputs, each with its versions and their last result. */
export function Library({ t, f, onOpened, onLimit }: { t: Translator; f: Optimizer; onOpened: () => void; onLimit: (count: number) => void }) {
  const [all, setAll] = useState<SavedInputInfo[] | null>(null);
  const [detail, setDetail] = useState<SavedInputInfo | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [editing, setEditing] = useState<{ id: string; what: 'rename' | 'delete'; name: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const load = async () => { const answer = await listSavedInputs(); onLimit(answer.limits.saved_inputs); return answer.saved_inputs; };

  useEffect(() => {
    let live = true;
    (async () => {
      const found = await load();
      if (!live) return;
      setAll(found);
      // The open one first, so its other versions are at hand.
      const first = found.find((item) => item.id === f.saved?.inputId) ?? found[0];
      if (first) { const opened = await getSavedInput(first.id); if (live) setDetail(opened); }
    })().catch((problem) => { if (live) setError(`${t('library.error')}. ${f.explain(problem)}`); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) { setError(f.explain(problem)); } finally { setBusy(false); }
  };
  const back = (id: string) => { setEditing(null); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)?.focus()); };
  const select = (item: SavedInputInfo) => act(async () => { setDetail(await getSavedInput(item.id)); setEditing(null); });
  const rename = (item: SavedInputInfo, name: string) => act(async () => {
    await renameSavedInput(item.id, name);
    f.renamed(item.id, name);
    setDetail((current) => (current?.id === item.id ? { ...current, name } : current));
    setAll(await load());
    back(item.id);
  });
  const remove = (item: SavedInputInfo) => act(async () => {
    await deleteSavedInput(item.id);
    f.deleted(item.id);
    setDetail((current) => (current?.id === item.id ? null : current));
    setEditing(null);
    setAll(await load());
  });
  const kindOf = (version: VersionInfo | null) => t(KINDS[version?.summary.source?.kind ?? 'upload'] ?? 'data.kind_upload');
  const resultOf = (version: VersionInfo) => {
    const result = version.latest_result?.summary;
    return result && result.avg_alpha != null ? t('library.result', { products: t.products(result.successful), alpha: t.percent(result.avg_alpha, 1, 1), beta: t.percent(result.avg_beta ?? 0, 1, 1) }).replace('_', '') : t('library.no_result');
  };

  return (
    <section className="library" aria-label={t('data.saved')}>
      {error && <p role="alert" className="note is-wrong">{error}</p>}
      <div className="library-cols">
        <ul ref={list} className="library-list">
          {!all?.length && !(error && !all) && <li className="none">{t(all ? 'library.empty' : 'library.loading')}</li>}
          {all?.map((item) => (
            <li key={item.id} data-id={item.id} className={detail?.id === item.id ? 'is-open' : undefined}>
              <button type="button" className="library-pick" disabled={busy} aria-pressed={detail?.id === item.id} onClick={() => select(item)}>
                <strong>{item.name}{f.saved?.inputId === item.id && <small className="is-goldt"> · {t('library.open_now')}</small>}</strong>
                <small>{item.source_filename || kindOf(item.latest_version)} · {t('library.version_short', { number: t.number(item.latest_version?.version_number ?? 0) })} · {t.dateTime(item.updated_at)}</small>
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
        <div role="region" aria-label={t('library.versions')}>
          <h3>{detail ? detail.name : t('library.versions')}</h3>
          {!detail && !busy && !!all?.length && <p className="none">{t('library.versions_pick')}</p>}
          {detail?.versions?.map((version) => {
            const missing = version.summary.missing?.initial_stock ?? 0;
            const isOpen = f.saved?.versionId === version.id;
            return (
              <article key={version.id} className="version">
                <h4>{t('library.version', { number: t.number(version.version_number) })}{isOpen && <small className="is-goldt"> · {t('library.open_now')}</small>}</h4>
                <p>{t.dateTime(version.created_at)} · {t.products(version.summary.counts?.products ?? 0)} · {kindOf(version)}</p>
                {missing > 0 && <p className="note is-gold">{t('library.no_stock', { count: t.number(missing) })}</p>}
                <p className="note">{resultOf(version)}</p>
                <div className="acts"><button type="button" className="btn dark small" disabled={busy || isOpen || f.opening} onClick={() => act(async () => { if (await f.openSaved(detail.id, version.id)) onOpened(); })}>{t('library.open')}</button></div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
