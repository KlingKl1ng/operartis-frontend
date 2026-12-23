import { useEffect, useRef, useState } from 'react';
import { saveBlob } from '../../../../app-shared/api';
import { datasets, type Dataset, type DatasetDetail, type Version } from '../../data/api';
import type { Translator } from '../../i18n';

/** The saved files with their versions: each version is one choice of columns. */
export function Library({ t, onOpen, onRemoved }: { t: Translator; onOpen: (dataset: Dataset, version: Version) => Promise<void>; onRemoved: (id: string) => void }) {
  const [all, setAll] = useState<Dataset[] | null>(null);
  const [detail, setDetail] = useState<DatasetDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [editing, setEditing] = useState<{ id: string; what: 'rename' | 'delete'; name: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const explain = (problem: unknown) => setError(problem instanceof Error && problem.message ? t.message(problem.message) : t('library.error'));

  useEffect(() => {
    let live = true;
    (async () => {
      const found = await datasets.list();
      if (!live) return;
      setAll(found);
      const first = found.length ? await datasets.open(found[0].id) : null;
      if (live) setDetail(first);
    })().catch((problem) => { if (live) explain(problem); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) { explain(problem); } finally { setBusy(false); }
  };
  const back = (id: string) => { setEditing(null); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)?.focus()); };
  const select = (item: Dataset) => act(async () => { setDetail(await datasets.open(item.id)); setEditing(null); });
  const rename = (item: Dataset, name: string) => act(async () => {
    await datasets.rename(item.id, name);
    setDetail((current) => (current?.id === item.id ? { ...current, name } : current));
    setAll(await datasets.list());
    back(item.id);
  });
  const remove = (item: Dataset) => act(async () => {
    await datasets.remove(item.id);
    onRemoved(item.id);
    setDetail((current) => (current?.id === item.id ? null : current));
    setEditing(null);
    setAll(await datasets.list());
  });
  const stamp = (value: string) => window.OperartisFormat?.forLanguage(t.lang).dateTime(value) ?? value;

  return (
    <section className="library" aria-label={t('data.saved')}>
      {error && <p role="alert" className="note is-wrong">{error}</p>}
      <div className="library-cols">
        <ul ref={list} className="library-list">
          {!all?.length && !(error && !all) && <li className="none">{t(all ? 'library.empty' : 'library.loading')}</li>}
          {all?.map((item) => (
            <li key={item.id} data-id={item.id} className={detail?.id === item.id ? 'is-open' : undefined}>
              <button type="button" className="library-pick" disabled={busy} aria-pressed={detail?.id === item.id} onClick={() => select(item)}><strong>{item.name}</strong><small>{item.filename}</small></button>
              {editing?.id === item.id && editing.what === 'rename' ? (
                <form className="library-edit" onSubmit={(event) => { event.preventDefault(); if (!busy && editing.name.trim()) void rename(item, editing.name.trim()); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); back(item.id); } }}>
                  <label className="field"><span>{t('data.save_name')}</span><input autoFocus value={editing.name} maxLength={120} disabled={busy} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
                  <button type="submit" className="btn dark small" disabled={busy || !editing.name.trim()}>{t('library.save_name')}</button>
                  <button type="button" className="plain" disabled={busy} onClick={() => back(item.id)}>{t('data.cancel')}</button>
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
          {!detail && !busy && <p className="none">{t(all?.length ? 'library.versions_pick' : 'library.versions_empty')}</p>}
          {detail?.versions.map((version, index) => (
            <article key={version.id} className="version">
              <h4>{t('library.version', { number: detail.versions.length - index })}</h4>
              <p>{stamp(version.created_at)} · {t('library.version_facts', { items: t.items(version.items), periods: t.periods(version.periods) })}</p>
              <p className="note">{t('library.version_columns', { sku: version.sku_col, cost: version.cost_col, first: version.first_period, last: version.last_period })}</p>
              {!!version.runs?.length && <p className="note">{version.runs.length === 1 ? t('library.runs_one') : t('library.runs_many', { count: t.number(version.runs.length) })}</p>}
              <div className="acts">
                <button type="button" className="btn dark small" disabled={busy} onClick={() => act(() => onOpen(detail, version))}>{t('library.open')}</button>
                <button type="button" className="plain" disabled={busy} onClick={() => act(async () => saveBlob(await datasets.original(detail.id), detail.filename))}>{t('library.original')}</button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
