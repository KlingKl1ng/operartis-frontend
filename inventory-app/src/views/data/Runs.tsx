import { useEffect, useState } from 'react';
import { listForecastRuns } from '../../api/inventory';
import type { ForecastRunSummary } from '../../domain/forecastRun';
import type { TextKey, Translator } from '../../i18n';

const MODULES: Record<string, TextKey> = { sales_forecaster: 'runs.sales_forecaster', ml_forecaster: 'runs.ml_forecaster' };

/** The finished forecast runs, the newest first. One click takes its forecast. */
export function Runs({ t, inUse, onUse, explain }: { t: Translator; inUse: string | null; onUse: (runId: string) => Promise<unknown>; explain: (error: unknown) => string }) {
  const [runs, setRuns] = useState<ForecastRunSummary[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<{ title: TextKey; text: string } | null>(null);
  useEffect(() => {
    let live = true;
    listForecastRuns().then((answer) => { if (live) setRuns(answer.runs); }, (problem) => { if (live) setError({ title: 'runs.error', text: explain(problem) }); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const use = async (runId: string) => {
    setOpening(runId);
    setError(null);
    try { await onUse(runId); } catch (problem) { setError({ title: 'runs.load_error', text: explain(problem) }); } finally { setOpening(null); }
  };
  return (
    <>
      {error && <p role="alert" className="note is-wrong">{t(error.title)}. {error.text}</p>}
      {!runs?.length && !error && <p className="none" role="status">{t(runs ? 'runs.empty' : 'runs.loading')}</p>}
      <ul className="run-list">
        {runs?.map((run) => (
          <li key={run.forecast_run_id} className={run.forecast_run_id === inUse ? 'is-open' : undefined}>
            <p><strong>{run.input_filename || t('runs.unnamed')}</strong><small>{MODULES[run.module] ? t(MODULES[run.module]) : run.module}{run.completed_at && ` · ${t.dateTime(run.completed_at)}`}{run.forecast_run_id === inUse && <b> · {t('runs.in_use')}</b>}</small></p>
            <button type="button" className="btn line small" disabled={opening !== null} aria-busy={opening === run.forecast_run_id} aria-label={`${t('runs.use')}: ${run.input_filename || t('runs.unnamed')}${run.completed_at ? `, ${t.dateTime(run.completed_at)}` : ''}`} onClick={() => { void use(run.forecast_run_id); }}>{t(opening === run.forecast_run_id ? 'runs.opening' : 'runs.use')}</button>
          </li>
        ))}
      </ul>
    </>
  );
}
