import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dataset, DatasetDetail, DatasetVersion } from '../../data/useSources';
import { formatForecastDate } from '../../domain/format';
import { datasetRequest, PREPARATION_METHODS } from '../../domain/source';
import type { Preparation, PreparationMethod, PreparationRecord } from '../../domain/types';
import type { Translator } from '../../i18n';

interface History { changes: PreparationRecord[]; settings: { preparation: Preparation } }

/** The saved datasets with their versions. */
export function Library({ t, baseUrl, onOpen }: { t: Translator; baseUrl: string; onOpen: (dataset: Dataset, version: DatasetVersion) => Promise<void> }) {
  const say = t.dialog;
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [detail, setDetail] = useState<DatasetDetail | null>(null);
  const [history, setHistory] = useState<{ version: string; data: History } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ id: string; what: 'rename' | 'delete'; name: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const json = useCallback(async <T,>(path: string, options?: RequestInit): Promise<T> => (await datasetRequest(baseUrl, path, options)).json(), [baseUrl]);
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const { datasets: all } = await json<{ datasets: Dataset[] }>('/datasets', { signal: controller.signal });
        if (controller.signal.aborted) return;
        setDatasets(all);
        const first = all.length ? await json<DatasetDetail>(`/datasets/${all[0].id}/versions`, { signal: controller.signal }) : null;
        if (!controller.signal.aborted) setDetail(first);
      } catch (problem) { if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : ''); } finally {
        if (!controller.signal.aborted) { setBusy(false); setLoading(false); }
      }
    })();
    return () => controller.abort();
  }, [json]);

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) { setError(problem instanceof Error ? problem.message : ''); } finally { setBusy(false); }
  };
  const back = (id: string) => { setEditing(null); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)?.focus()); };
  const refresh = async () => setDatasets((await json<{ datasets: Dataset[] }>('/datasets')).datasets);
  const select = (item: Dataset) => act(async () => { setDetail(await json(`/datasets/${item.id}/versions`)); setHistory(null); setEditing(null); });
  const rename = (item: Dataset) => act(async () => {
    const name = editing!.name.trim();
    await datasetRequest(baseUrl, `/datasets/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    setDetail((current) => (current?.id === item.id ? { ...current, name } : current));
    await refresh();
    back(item.id);
  });
  const remove = (item: Dataset) => act(async () => {
    await datasetRequest(baseUrl, `/datasets/${item.id}`, { method: 'DELETE' });
    if (detail?.id === item.id) { setDetail(null); setHistory(null); }
    setEditing(null);
    await refresh();
  });
  const download = (version: DatasetVersion, kind: 'original' | 'prepared') => act(async () => {
    const response = await datasetRequest(baseUrl, `/datasets/${detail!.id}/versions/${version.id}/${kind}`);
    window.OperartisSecurity?.downloadBlob(await response.blob(), kind === 'original' ? detail!.filename : `${detail!.name}-prepared.csv`);
  });
  const stamp = (value: string) => window.OperartisFormat?.forLanguage(t.lang).dateTime(value) ?? value;

  return (
    <section className="library" aria-label={say('My datasets')}>
      <p className="note">{say('Private to your account · 100 MB library · 50 datasets')}. {say('Reopen a saved version to preserve original observations and handling rules. Prepared downloads include estimate flags.')}</p>
      {error && <p role="alert" className="note is-wrong">{say(error)}</p>}
      <div className="library-cols">
        <ul ref={list} className="library-list">
          {!datasets.length && <li className="none">{say(loading ? 'Loading datasets…' : 'No saved datasets yet. Upload data, review it, then save a version.')}</li>}
          {datasets.map((item) => (
            <li key={item.id} data-id={item.id} className={detail?.id === item.id ? 'is-open' : undefined}>
              <button type="button" className="library-pick" disabled={busy} aria-pressed={detail?.id === item.id} onClick={() => select(item)}><strong>{item.name}</strong><small>{item.filename}</small></button>
              {editing?.id === item.id && editing.what === 'rename' ? (
                <form className="library-edit" onSubmit={(event) => { event.preventDefault(); if (!busy && editing.name.trim()) void rename(item); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); back(item.id); } }}>
                  <label className="field"><span>{say('Dataset name')}</span><input autoFocus value={editing.name} maxLength={120} disabled={busy} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
                  <button type="submit" className="btn dark small" disabled={busy || !editing.name.trim()}>{say('Save name')}</button>
                  <button type="button" className="plain" disabled={busy} onClick={() => back(item.id)}>{say('Cancel rename')}</button>
                </form>
              ) : editing?.id === item.id ? (
                <div className="library-edit" role="alert">
                  <p><strong>{say(`Delete “${item.name}”?`)}</strong> {say('This removes the original file and all versions. Existing forecast reports remain available.')}</p>
                  <button type="button" className="btn red small" disabled={busy} onClick={() => remove(item)}>{say('Delete permanently')}</button>
                  <button type="button" className="plain" disabled={busy} onClick={() => back(item.id)}>{say('Keep dataset')}</button>
                </div>
              ) : (
                <p className="library-acts">
                  <button type="button" className="plain" disabled={busy} aria-label={`${say('Rename')}: ${item.name}`} onClick={() => setEditing({ id: item.id, what: 'rename', name: item.name })}>{say('Rename')}</button>
                  <button type="button" className="plain" disabled={busy} aria-label={`${say('Delete')}: ${item.name}`} onClick={() => setEditing({ id: item.id, what: 'delete', name: item.name })}>{say('Delete')}</button>
                </p>
              )}
            </li>
          ))}
        </ul>
        <div role="region" aria-label={say('Version history')}>
          <h3>{detail ? detail.name : say('Version history')}</h3>
          {!detail && <p className="none" role="status">{say(loading ? 'Loading version history…' : datasets.length ? 'Select a dataset to view its saved versions.' : 'Saved versions will appear here.')}</p>}
          {detail?.versions.map((version, index) => (
            <article key={version.id} className="version">
              <h4>{say('Version')} {detail.versions.length - index}</h4>
              <p>{stamp(version.created_at)} · {version.item_count} {say('items ·')} {version.missing_count} {say('estimated values')}</p>
              <div className="acts">
                <button type="button" className="btn dark small" disabled={busy} onClick={() => act(() => onOpen(detail, version))}>{say('Open version')}</button>
                <button type="button" className="plain" disabled={busy} onClick={() => download(version, 'original')}>{say('Original file')}</button>
                <button type="button" className="plain" disabled={busy} onClick={() => download(version, 'prepared')}>{say('Prepared data')}</button>
                <button type="button" className="plain" disabled={busy} aria-expanded={history?.version === version.id} onClick={() => (history?.version === version.id ? setHistory(null) : act(async () => setHistory({ version: version.id, data: await json(`/datasets/${detail.id}/versions/${version.id}/history`) })))}>{say('Changes')}</button>
              </div>
              {!!version.forecasts?.length && <p className="note">{say('Linked forecasts:')} {version.forecasts.map((job) => `${job.id.slice(0, 8)} (${say(job.status)})`).join(', ')}</p>}
              {history?.version === version.id && (
                <div className="version-changes">
                  <h4>{say('Recorded changes (')}{history.data.changes.length})</h4>
                  <p className="note">{say('Frequency:')} {say(history.data.settings.preparation.frequency?.replace('_', ' ') || 'Detected from source')}</p>
                  {history.data.changes.map((row, at) => (
                    <p key={at}>{row.unique_id} · {formatForecastDate(row.ds, t.numberLocale)} · {say(row.calendar_conflict_resolved ? 'Calendar conflict resolved' : row.closed ? 'Closed' : 'Missing')} → {row.prepared ?? say('unresolved')} · {say(row.calendar_conflict_resolved ? (row.closed ? 'Closed exception applied; original sales retained in source' : 'Original sales retained') : row.closed ? 'Operating calendar' : PREPARATION_METHODS[row.method as PreparationMethod] || 'No change')}</p>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
