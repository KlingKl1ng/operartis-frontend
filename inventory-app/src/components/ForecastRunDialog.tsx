import { useEffect, useState } from 'react';
import { ChevronRight, TrendingUp } from 'lucide-react';
import { Modal } from '../../../app-shared/ui';
import { getForecastRun, listForecastRuns } from '../api/inventory';
import type { ForecastRun, ForecastRunSummary } from '../domain/forecastRun';
import type { TextKey, Translator } from '../i18n';

const MODULE_NAME: Record<string, TextKey> = {
  sales_forecaster: 'moduleSalesForecaster',
  ml_forecaster: 'moduleMlForecaster',
};

interface ForecastRunListProps {
  /** A run was picked and its forecast read from the server. */
  onLoaded: (run: ForecastRun) => void;
  /**
   * With this, the list only chooses: the caller does something with the run
   * (updating a saved input's forecast) and the list shows its progress and failure.
   */
  onPick?: (run: ForecastRunSummary) => Promise<void>;
  /** Asked before a run is opened; false keeps what is on the page. */
  mayOpen?: () => boolean;
  /** The run the input on the page was made from; marked in the list. */
  runInUse?: string | null;
  t: Translator;
}

/**
 * The completed forecast runs the user may read, newest first. Picking one
 * reads its forecast on the server, with no file in between.
 */
export function ForecastRunList({ onLoaded, onPick, mayOpen, runInUse, t }: ForecastRunListProps) {
  const [runs, setRuns] = useState<ForecastRunSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const message = (problem: unknown) => {
    const text = problem instanceof Error ? problem.message : String(problem);
    return /Failed to fetch|NetworkError|Load failed/i.test(text) ? t('connectionFailed') : text;
  };

  useEffect(() => {
    let current = true;
    listForecastRuns()
      .then((answer) => { if (current) setRuns(answer.runs); })
      .catch((problem) => { if (current) { setRuns([]); setError(`${t('forecastRunsError')}: ${message(problem)}`); } });
    return () => { current = false; };
    // Loaded once, when the list is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (run: ForecastRunSummary) => {
    if (opening || (mayOpen && !mayOpen())) return;
    setOpening(run.forecast_run_id);
    setError(null);
    try {
      if (onPick) await onPick(run);
      else onLoaded(await getForecastRun(run.forecast_run_id));
    } catch (problem) {
      setError(`${t('forecastRunLoadError')}: ${message(problem)}`);
    } finally {
      setOpening(null);
    }
  };

  return (
    <div className="inv-runs">
      {error && <p className="inv-runs-error" role="alert">{error}</p>}
      {runs === null && <p className="inv-runs-note" role="status">{t('forecastRunsLoading')}</p>}
      {runs !== null && runs.length === 0 && !error && <p className="inv-runs-note">{t('forecastRunsEmpty')}</p>}
      {runs?.map((run) => (
        <button
          key={run.forecast_run_id}
          type="button"
          className="inv-run-row"
          disabled={opening !== null}
          aria-busy={opening === run.forecast_run_id}
          onClick={() => void open(run)}
        >
          <TrendingUp size={16} aria-hidden="true" />
          <span className="inv-run-text">
            <strong title={run.input_filename || undefined}>{run.input_filename || t('forecastRunSource')}</strong>
            <span>
              {MODULE_NAME[run.module] ? t(MODULE_NAME[run.module]) : run.module}
              {run.completed_at ? ` · ${t.format.dateTime(run.completed_at)}` : ''}
              {run.forecast_run_id === runInUse ? ` · ${t('runInUse')}` : ''}
            </span>
          </span>
          {opening === run.forecast_run_id
            ? <span className="inv-run-busy">{t('forecastRunOpening')}</span>
            : <ChevronRight size={15} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/** The run list in a popup of its own: to pick the run whose forecast replaces the one of a saved input. */
export function ForecastRunDialog({ title, intro, onClose, t, ...list }: ForecastRunListProps & { title: TextKey; intro: TextKey; onClose: () => void }) {
  return (
    <Modal title={t(title)} onClose={onClose} closeLabel={t('close')} width={520}>
      <p className="inv-hint inv-runs-intro">{t(intro)}</p>
      <ForecastRunList {...list} t={t} />
    </Modal>
  );
}
