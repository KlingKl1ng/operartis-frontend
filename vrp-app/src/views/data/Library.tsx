import { useEffect, useRef, useState } from 'react';
import { deleteSaved, listSaved, renameSaved } from '../../api/routing';
import type { Routing } from '../../data/useRouting';
import { costChange } from '../../domain/library';
import type { SavedScenario, SavedScenarioVersion } from '../../domain/types';
import type { Translator } from '../../i18n';

/** What the plan kept with a version says, in one line. */
export function planLine(t: Translator, version: SavedScenarioVersion): string {
  const plan = version.latest_plan?.summary;
  if (!plan) return t('library.no_plan');
  return [
    plan.total_cost != null ? t.money(plan.total_cost, plan.currency ?? version.summary.currency ?? 'EUR') : '',
    plan.vehicles_used != null ? t.count('vehicle', plan.vehicles_used) : '',
    plan.distance_meters != null ? t.km(plan.distance_meters) : '',
    plan.customers_served != null && plan.customers_total != null ? t('library.served', { served: t.number(plan.customers_served), total: t.number(plan.customers_total) }) : '',
  ].filter(Boolean).join(' · ');
}

/** The saved scenarios, each with its versions and the plans kept with them. */
export function Library({ t, f, onOpened, onLimit }: { t: Translator; f: Routing; onOpened: () => void; onLimit: (count: number) => void }) {
  const [all, setAll] = useState<SavedScenario[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [editing, setEditing] = useState<{ id: string; what: 'rename' | 'delete'; name: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const load = async () => { const answer = await listSaved(); onLimit(answer.limits.scenarios); return answer.scenarios; };
  const detail = all?.find((item) => item.id === chosen) ?? null;

  useEffect(() => {
    let live = true;
    load().then((found) => {
      if (!live) return;
      setAll(found);
      // The open one first, so its other versions are at hand.
      setChosen((found.find((item) => item.id === f.saved?.id) ?? found[0])?.id ?? null);
    }).catch((problem) => { if (live) setError(`${t('library.error')}. ${f.explain(problem)}`); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) { setError(f.explain(problem)); } finally { setBusy(false); }
  };
  const back = (id: string) => { setEditing(null); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)?.focus()); };
  const rename = (item: SavedScenario, name: string) => act(async () => { await renameSaved(item.id, name); f.renamed(item.id, name); setAll(await load()); back(item.id); });
  const remove = (item: SavedScenario) => act(async () => { await deleteSaved(item.id); f.deleted(item.id); setChosen((current) => (current === item.id ? null : current)); setEditing(null); setAll(await load()); });

  return (
    <section className="library" aria-label={t('data.saved')}>
      {error && <p role="alert" className="note is-wrong">{error}</p>}
      <div className="library-cols">
        <ul ref={list} className="library-list">
          {!all?.length && !(error && !all) && <li className="none">{t(all ? 'library.empty' : 'library.loading')}</li>}
          {all?.map((item) => (
            <li key={item.id} data-id={item.id} className={chosen === item.id ? 'is-open' : undefined}>
              <button type="button" className="library-pick" disabled={busy} aria-pressed={chosen === item.id} onClick={() => { setChosen(item.id); setEditing(null); }}>
                <strong>{item.name}{f.saved?.id === item.id && <small className="is-goldt"> · {t('library.open_now')}</small>}</strong>
                <small>{[item.source_filename, t('library.version_short', { number: t.number(item.latest_version?.version_number ?? item.version_count) }), t.dateTime(item.updated_at)].filter(Boolean).join(' · ')}</small>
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
        {!!all?.length && <div role="region" aria-label={t('library.versions')}>
          <h3>{detail ? detail.name : t('library.versions')}</h3>
          {!detail && !busy && <p className="none">{t('library.versions_pick')}</p>}
          {detail?.versions.map((version, index) => {
            const change = costChange(detail.versions, index);
            const isOpen = f.saved?.versionId === version.id;
            const { counts } = version.summary;
            return (
              <article key={version.id} className="version">
                <h4>{t('library.version', { number: t.number(version.version_number) })}{isOpen && <small className="is-goldt"> · {t('library.open_now')}</small>}</h4>
                <p>{t.dateTime(version.created_at)}{counts && ` · ${t.count('customer', counts.customers)} · ${t.count('depot', counts.depots)} · ${t.count('vehicle', counts.vehicles)}`}</p>
                <p className="note">{planLine(t, version)}</p>
                {change && <p className="note">{t(change.difference > 0 ? 'library.dearer' : 'library.cheaper', { amount: t.money(Math.abs(change.difference), change.currency ?? 'EUR'), number: t.number(change.against) })}</p>}
                <div className="acts"><button type="button" className="btn dark small" disabled={busy || (isOpen && !f.dirty) || f.opening} onClick={() => act(async () => { if (await f.openSaved(detail.id, version.id)) onOpened(); })}>{t('library.open')}</button></div>
              </article>
            );
          })}
        </div>}
      </div>
    </section>
  );
}
