// Everything the page knows and does: the confirmed data, the settings of a run, the run itself and its results.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, askAgain } from '../../../app-shared/api';
import type { Translator } from '../i18n';
import { calendarCoverageShortfall } from '../domain/calendar';
import { fmtNumber, formatCalendarMessage, formatForecastDate } from '../domain/format';
import { parseForecastCapabilities, parseFrequencyProfiles, recommendValidationSplit } from '../domain/frequency';
import {
  downloadFilename, exportJobIdsFor, forecastJobFailureReasons, getAdaptivePollDelay, MAX_EXPORT_JOBS, mergeForecastResults,
  normalizeExecutionBackend, normalizeJobStatus, readResponseError, TERMINAL_JOB_STATUSES, toggleShownSelection,
} from '../domain/jobs';
import {
  availableVisibleForecastModels, combinableModels, COMBINED_FEWEST_MODELS, deriveModelType, FORECAST_CAPABILITY_PATH, forecastModelAvailable, HEAVY_SELECTABLE_MODELS,
  isAdvancedModelType, normalizeContestMetric, normalizeValueDomain, orderedSelectedModels, readVisibleForecastModels,
  SELECTABLE_FORECAST_MODELS, selectionUsesHeavy, SLOW_MOVER_MODELS, writeVisibleForecastModels,
} from '../domain/models';
import { overviewRows, runTotals, type ContestHighlight } from '../domain/results';
import { belowZero, DEFAULT_FORECAST_TYPE, firstHorizonOf, FORECAST_TYPE_SETTINGS, rateLimitsOf, startingChoiceOf, typeFields } from '../domain/forecastTypes';
import { appendForecastSourceForm, forecastDriverConfig, inspectForecastMapping } from '../domain/source';
import { calculatedNames, historiesOfPlan, linesOfCalculated, shownCalculated, structureConfig } from '../domain/structure';
import type {
  CalculatedResult, Capabilities, ContestMetric, DetectedFrequency, ExecutionBackend, ForecastResult, ForecastSource, ForecastType, FrequencyProfile, JobStatus, ModelChoice, OverviewRow, PreparationRecord,
  StructureResult, ValidationMethod, ValueDomain,
} from '../domain/types';
import type { TextKey } from '../i18n';

export const MOST_ITEMS = 100;
/** The history of one item as the data window prepared it, for the lines shown before a run. */
export type Histories = Map<string, Array<{ date: string; value: number | null }>>;

export interface Progress { completed: number; total: number; queuePosition: number }
const NO_PROGRESS: Progress = { completed: 0, total: 0, queuePosition: 0 };
const LOADING: Capabilities = { status: 'loading', cloudEnabled: false, supportedModels: [], frequencyProfiles: parseFrequencyProfiles(), combines: false };

const isWhole = (value: string) => /^\d+$/.test(value.trim());
const text = (value: unknown) => (typeof value === 'string' ? value : value instanceof Error ? value.message : '');
/** The browser's own words for a server it cannot reach say nothing to a planner. */
const unreachable = (error: unknown) => error instanceof TypeError;

export const historiesOf = (records: ReadonlyArray<PreparationRecord>): Histories => {
  const histories: Histories = new Map();
  for (const record of records) {
    const id = String(record.unique_id).trim();
    let list = histories.get(id);
    if (!list) histories.set(id, list = []);
    list.push({ date: String(record.ds), value: record.prepared ?? record.original ?? null });
  }
  return histories;
};

export function useForecaster(t: Translator) {
  const baseUrl = useMemo(() => window.OperartisApi?.getDefaultApiBase?.() ?? '', []);
  // Polls and requests that started earlier speak the language the reader has now.
  const say = useRef(t);
  say.current = t;

  // --- Data ---
  const [source, setSource] = useState<ForecastSource | null>(null);
  const [histories, setHistories] = useState<Histories>(new Map());
  const [items, setItems] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [frequency, setFrequency] = useState<DetectedFrequency>('monthly');

  // --- What the server can do ---
  const [capabilities, setCapabilities] = useState<Capabilities>(LOADING);
  const [visibleModels, setVisibleModels] = useState(readVisibleForecastModels);
  const visibleRef = useRef(visibleModels);
  visibleRef.current = visibleModels;
  const [selectedModels, setSelectedModels] = useState(() => orderedSelectedModels(visibleModels));
  // The type the settings of the page were last started from. A type chosen on the start page or in the
  // data window counts from the moment its data is confirmed.
  const [type, setType] = useState<ForecastType>(DEFAULT_FORECAST_TYPE);
  const typeRef = useRef(type);
  typeRef.current = type;
  const startingModels = (codes: string[], of: ForecastType) => {
    const fitting = FORECAST_TYPE_SETTINGS[of].slowMovers ? codes : codes.filter((code) => !SLOW_MOVER_MODELS.has(code));
    return fitting.length ? fitting : codes;
  };
  // Set once the user picks models: from then on a reload of the model list keeps the choice.
  const modelsChosen = useRef(false);
  useEffect(() => { writeVisibleForecastModels(visibleModels); }, [visibleModels]);

  const [reload, setReload] = useState(0);
  useEffect(() => {
    const again = () => setReload((count) => count + 1);
    window.addEventListener('operartis:authenticated', again);
    return () => window.removeEventListener('operartis:authenticated', again);
  }, []);
  useEffect(() => {
    let gone = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const take = (next: Capabilities) => {
      if (gone) return;
      setCapabilities(next);
      const available = availableVisibleForecastModels(next, visibleRef.current);
      setSelectedModels((current) => {
        const kept = modelsChosen.current ? current.filter((code) => available.includes(code)) : [];
        return kept.length ? orderedSelectedModels(kept) : startingModels(available.length ? available : orderedSelectedModels(visibleRef.current), typeRef.current);
      });
    };
    setCapabilities(LOADING);
    (async () => {
      try {
        const response = await fetch(`${baseUrl}${FORECAST_CAPABILITY_PATH}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Capability request failed (${response.status})`);
        take({ status: 'ready', ...parseForecastCapabilities(await response.json()) });
      } catch (error) {
        take({ ...LOADING, status: 'unavailable' });
        if (!gone && !(error instanceof DOMException && error.name === 'AbortError')) console.warn('Forecast capabilities unavailable:', error);
      } finally { window.clearTimeout(timer); }
    })();
    return () => { gone = true; window.clearTimeout(timer); controller.abort(); };
  }, [baseUrl, reload]);

  const isAvailable = (code: string) => forecastModelAvailable(code, capabilities);

  // --- Settings of a run ---
  const [method, setMethod] = useState<ValidationMethod>('simple');
  const [metric, setMetric] = useState<ContestMetric>('rmse');
  const [valueDomain, setValueDomain] = useState<ValueDomain>('nonnegative');
  // What becomes the forecast: the best model, or all together. That needs a server that can, and enough models.
  const [modelChoice, setModelChoice] = useState<ModelChoice>(FORECAST_TYPE_SETTINGS[DEFAULT_FORECAST_TYPE].modelChoice);
  const combinable = combinableModels(selectedModels).length;
  const combining = capabilities.combines && modelChoice === 'combined' && combinable >= COMBINED_FEWEST_MODELS;
  // Shift the forecast by its persistent past bias; off unless chosen.
  const [biasCorrection, setBiasCorrection] = useState(false);
  // Lines that are a share of a whole, with the value they cannot exceed, and those the forecast is held to it for.
  const rates = useMemo(() => (type === 'sales' ? new Map<string, number>() : rateLimitsOf(histories)), [type, histories]);
  const [held, setHeld] = useState<ReadonlySet<string>>(new Set());
  const toggleRate = (sku: string) => setHeld((current) => { const next = new Set(current); if (!next.delete(sku)) next.add(sku); return next; });
  const [train, setTrain] = useState('24');
  const [test, setTest] = useState('6');
  const [horizon, setHorizon] = useState('6');
  const [automaticSplit, setAutomaticSplit] = useState(true);

  const profiles = capabilities.frequencyProfiles;
  const profile: Partial<FrequencyProfile> = (profiles as Record<string, FrequencyProfile>)[frequency] || {};
  const limits = {
    train: Number(profile.max_train_horizon) || 240,
    test: Number(profile.max_test_horizon) || 60,
    horizon: Number(profile.max_forecast_horizon) || 60,
    history: Number(profile.max_history_columns) || 240,
  };
  const adaptive = method !== 'simple';
  const mostEvaluations = capabilities.maxValidationEvaluations || 5;
  const evaluations = adaptive ? Math.max(0, Math.min(mostEvaluations, Number(test) - Number(horizon) + 1)) : 1;
  const recommended = recommendValidationSplit({
    total, horizon: Number(horizon), models: selectedModels.filter(isAvailable), profile: (profiles as Record<string, FrequencyProfile>)[frequency], maxEvaluations: mostEvaluations,
  });
  useEffect(() => {
    if (!adaptive || !automaticSplit || recommended?.test == null) return;
    setTrain(String(recommended.train));
    setTest(String(recommended.test));
  }, [adaptive, automaticSplit, recommended?.train, recommended?.test]);
  useEffect(() => {
    if (adaptive) return;
    setTest(horizon);
    if (total > 0) {
      const steps = Number(horizon);
      setTrain(Number.isInteger(steps) && steps > 0 ? String(Math.max(0, total - steps)) : '');
    }
  }, [adaptive, horizon, total]);

  const problems = {
    frequency: total > 0 && !(profiles as Record<string, unknown>)[frequency],
    history: total > 0 && total > limits.history,
    mismatch: total > 0 && (parseInt(train, 10) || 0) + (parseInt(test, 10) || 0) !== total,
    tooShort: adaptive && Number(test) < Number(horizon),
    simple: !adaptive && total > 0 && (
      !Number.isInteger(Number(horizon)) || Number(horizon) < 1 || Number(horizon) > Math.min(limits.horizon, limits.test)
      || total - Number(horizon) < 4 || total - Number(horizon) > limits.train),
    // A split left over from another setting, or typed by hand.
    split: adaptive && total > 0 && !(isWhole(train) && Number(train) >= 4 && Number(train) <= limits.train && isWhole(test) && Number(test) >= 1 && Number(test) <= limits.test),
  };
  const blocked = !source || problems.frequency || problems.history || problems.tooShort || problems.split || problems.simple;

  const typeTrain = (value: string) => {
    if (!adaptive) return;
    setAutomaticSplit(false);
    setTrain(value);
    const next = Number(value);
    if (Number.isInteger(next) && next >= 4 && next < total) setTest(String(total - next));
  };
  const leaveTrain = () => {
    if (!adaptive) return;
    const next = Math.min(limits.train, total > 4 ? total - 1 : limits.train, Math.max(4, total - limits.test, parseInt(train, 10) || 4));
    setTrain(String(next));
    if (total > next) setTest(String(total - next));
  };
  const typeTest = (value: string) => {
    if (!adaptive) return;
    setAutomaticSplit(false);
    setTest(value);
    const next = parseInt(value, 10) || 0;
    if (total > 0 && next > 0 && next < total) setTrain(String(total - next));
  };
  const leaveTest = () => {
    if (!adaptive) return;
    const next = Math.min(limits.test, total > 4 ? total - 4 : limits.test, Math.max(1, total - limits.train, parseInt(test, 10) || 1));
    setTest(String(next));
    if (total > next) setTrain(String(total - next));
  };
  const leaveHorizon = () => setHorizon((value) => String(Math.min(limits.horizon, Math.max(1, parseInt(value, 10) || 1))));

  // --- The run ---
  const [jobId, setJobId] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [status, setStatus] = useState<JobStatus | null>(null);
  const [progress, setProgress] = useState<Progress>(NO_PROGRESS);
  const [cancelling, setCancelling] = useState(false);
  const [running, setRunning] = useState<string[]>([]);
  const [results, setResults] = useState<ForecastResult[] | null>(null);
  const [methods, setMethods] = useState<Record<string, string>>({});
  // Every run that has ended, in the order it ran, and the run each shown result came from.
  const [finishedJobs, setFinishedJobs] = useState<string[]>([]);
  const resultJobs = useRef<Record<string, string>>({});
  const [jobModels, setJobModels] = useState<{ type: string; models: string[] } | null>(null);
  const [backend, setBackend] = useState<ExecutionBackend | null>(null);
  const backendRef = useRef(backend);
  backendRef.current = backend;
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRerun, setConfirmRerun] = useState(false);
  // Values below zero that this run would not follow: the user decides, once for each file.
  const [losses, setLosses] = useState<{ values: number; lines: number } | null>(null);
  const lossesSettled = useRef(false);
  // Set while the values may go below zero only because of that answer: the next file is asked about again.
  const lossesAllowed = useRef(false);
  // Raised when a newer run starts: answers that belong to an older one are then ignored.
  const generation = useRef(0);

  const busy = polling || running.length > 0 || cancelling;

  // --- What is calculated from the lines: sums and ratios ---
  const plan = source?.analysis?.structure ?? null;
  // The newest totals, and the runs they rest on. A run that ended moves them: until they are there, they are waited for.
  const [above, setAbove] = useState<{ jobs: string; data: StructureResult } | null>(null);
  const [moved, setMoved] = useState<ReadonlySet<string>>(new Set());
  const ofRun = useRef<{ job: string; data: StructureResult } | null>(null);
  const wantedJobs = useMemo(() => (plan && results?.length ? exportJobIdsFor(finishedJobs, resultJobs.current, results).join(',') : ''), [plan, results, finishedJobs]);
  const totalsOpen = busy || (!!wantedJobs && above?.jobs !== wantedJobs);
  useEffect(() => {
    if (busy || !totalsOpen) return;
    // All lines come from one run: it has calculated their totals itself.
    if (ofRun.current?.job === wantedJobs) { setAbove({ jobs: wantedJobs, data: ofRun.current.data }); return; }
    const controller = new AbortController();
    askAgain(async () => {
      if (controller.signal.aborted) throw new ApiError('', 499);
      const response = await fetch(`${baseUrl}/batch_structure`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job_ids: wantedJobs.split(',').slice(-MAX_EXPORT_JOBS) }), signal: controller.signal });
      if (!response.ok) throw new ApiError(await readResponseError(response, ''), response.status);
      return response.json();
    }).then((data) => { if (!controller.signal.aborted) setAbove({ jobs: wantedJobs, data: data.structure || {} }); })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error('The totals could not be read:', error);
        setAbove({ jobs: wantedJobs, data: { error: text(error) || 'failed' } });
      });
    return () => controller.abort();
  }, [busy, totalsOpen, wantedJobs, baseUrl]);
  const calculated = useMemo<CalculatedResult[]>(() => (above?.data.calculated || []).map(shownCalculated), [above]);
  /** The lines a P&L still waits for; empty for a run without one. */
  const isStatement = !!source?.structure?.statement && !!plan;
  const statementMissing = useMemo(() => {
    if (!isStatement) return [];
    const done = new Set((results || []).map((result) => String(result.sku)));
    return [...new Set((plan?.calculated || []).flatMap(linesOfCalculated))].filter((line) => !done.has(line));
  }, [isStatement, plan, results]);

  const takeProgress = (data: { queue_position?: unknown; completed_count?: unknown; total_count?: unknown }, least = 0) => setProgress((previous) => {
    const completed = data.completed_count != null ? Number(data.completed_count) : NaN;
    const all = data.total_count != null ? Number(data.total_count) : NaN;
    return {
      queuePosition: Math.max(0, Number(data.queue_position) || 0),
      completed: Math.max(previous.completed, Number.isFinite(completed) && completed >= 0 ? completed : least),
      total: Number.isFinite(all) && all > 0 ? all : previous.total,
    };
  });

  useEffect(() => {
    if (!polling || !jobId) return;
    const job = jobId;
    const run = generation.current;
    let gone = false;
    let timer = 0;
    let controller: AbortController | null = null;
    let unchanged = 0;
    let lastCompleted = -1;
    let lastStatus = '';
    let where: ExecutionBackend = backendRef.current || 'local';
    const stale = () => gone || run !== generation.current;
    const ask = async () => {
      let again = true;
      let failed = false;
      controller = new AbortController();
      try {
        const response = await fetch(`${baseUrl}/batch_status/${encodeURIComponent(job)}`, { signal: controller.signal });
        if (response.status === 404) {
          // The run no longer exists (deleted, or expired): asking again cannot bring it back.
          again = false;
          if (stale()) return;
          setPolling(false);
          setRunning([]);
          setStatus('failed');
          setNotice(say.current('job.lost'));
          return;
        }
        if (!response.ok) throw new Error(await readResponseError(response, `Status request failed (${response.status})`));
        const data = await response.json();
        if (stale()) { again = false; return; }
        where = normalizeExecutionBackend(data.execution_backend || data.backend) || where;
        setBackend(where);
        const incoming: ForecastResult[] = data.result?.results || [];
        if (incoming.length) {
          for (const result of incoming) resultJobs.current[String(result.sku)] = job;
          setResults((previous) => mergeForecastResults(previous, incoming));
          const done = new Set(incoming.map((result) => String(result.sku)));
          setRunning((previous) => previous.filter((sku) => !done.has(String(sku))));
        }
        takeProgress(data, incoming.length);
        const now = normalizeJobStatus(data.status);
        if (data.result?.structure) ofRun.current = { job, data: data.result.structure };
        const completed = data.completed_count != null && Number.isFinite(Number(data.completed_count)) ? Number(data.completed_count) : incoming.length;
        setStatus(now);
        unchanged = completed > lastCompleted || now !== lastStatus ? 0 : unchanged + 1;
        lastCompleted = Math.max(lastCompleted, completed);
        lastStatus = now;
        if (!TERMINAL_JOB_STATUSES.has(now)) return;
        again = false;
        setPolling(false);
        setRunning([]);
        // A canceled or failed run keeps what it finished; the board shows it, so the report needs it.
        setFinishedJobs((previous) => (previous.includes(job) ? previous : [...previous, job]));
        if (now === 'failed') {
          const words = say.current;
          const reasons = forecastJobFailureReasons(data.error).map(({ message, ids }) => {
            const reason = words.dialog(formatCalendarMessage(message, words.numberLocale));
            return ids.length ? `${reason} (${words('dashboard.job_failed_ids')}: ${ids.slice(0, 5).join(', ')}${ids.length > 5 ? ', …' : ''})` : reason;
          });
          setNotice([words('dashboard.job_failed'), ...reasons].join(' '));
        } else {
          window.OperartisApi?.broadcastDashboardDataChanged?.(now === 'completed' ? 'forecaster-completed' : 'forecaster-canceled');
        }
      } catch (error) {
        if (stale() || (error instanceof DOMException && error.name === 'AbortError')) { again = false; return; }
        failed = true;
        unchanged += 1;
        console.error('Forecast status request failed:', error);
      } finally {
        controller = null;
        if (again && !stale()) timer = window.setTimeout(ask, getAdaptivePollDelay({ cloud: where === 'cloud', unchangedPolls: unchanged, hadError: failed }));
      }
    };
    ask();
    return () => { gone = true; window.clearTimeout(timer); controller?.abort(); };
  }, [polling, jobId, baseUrl]);

  const longHistory = () => t('sidebar.history_too_long', {
    frequency: t(`sidebar.freq_${frequency}` as TextKey), count: fmtNumber(total, 0, 0, t.numberLocale), max: fmtNumber(limits.history, 0, 0, t.numberLocale),
  });
  const wrongSplit = t('sidebar.validation_split_invalid', { max_train: fmtNumber(limits.train, 0, 0, t.numberLocale), max_test: fmtNumber(limits.test, 0, 0, t.numberLocale) });

  const start = async (skus: string[], domain = valueDomain) => {
    if (!skus.length || !source) return;
    const shortfall = calendarCoverageShortfall(source.preparation?.operating_calendar, source.analysis?.lastDate, parseInt(horizon, 10) || 6, frequency);
    const refusal = problems.simple ? t('sidebar.validation_simple_invalid')
      : problems.tooShort ? t('sidebar.validation_short')
      : problems.split ? wrongSplit
      : problems.frequency ? t('sidebar.frequency_unsupported')
      : problems.history ? longHistory()
      : shortfall ? t('sidebar.calendar_too_short', { calendar_end: formatForecastDate(shortfall.calendarEnd, t.numberLocale), forecast_end: formatForecastDate(shortfall.forecastEnd, t.numberLocale) })
      : !selectedModels.length ? t('sidebar.models_required')
      : selectedModels.some((code) => HEAVY_SELECTABLE_MODELS.has(code) && !isAvailable(code)) ? t('sidebar.models_unavailable') : '';
    if (refusal) { setNotice(refusal); return; }

    const run = ++generation.current;
    const modelType = deriveModelType(selectedModels);
    const likely: ExecutionBackend = selectionUsesHeavy(selectedModels) && capabilities.cloudEnabled ? 'cloud' : 'local';
    // The earlier results stay until this run replaces them: a run that cannot start, fails or
    // is canceled must not cost the user what they had. The board shows these items as running.
    setPolling(true);
    setJobId(null);
    setStatus('queued');
    setJobModels({ type: modelType, models: [...selectedModels] });
    setBackend(likely);
    setProgress({ completed: 0, total: skus.length, queuePosition: 0 });
    setCancelling(false);
    setRunning(skus);
    setMoved(new Set(skus));
    setMethods((previous) => ({ ...previous, ...Object.fromEntries(skus.map((sku) => [sku, method])) }));

    const form = new FormData();
    appendForecastSourceForm(form as never, source);
    form.append('model_type', modelType);
    form.append('selected_models', JSON.stringify(orderedSelectedModels(selectedModels)));
    form.append('validation_method', method);
    form.append('evaluation_metric', normalizeContestMetric(metric));
    form.append('value_domain', normalizeValueDomain(domain));
    for (const [name, value] of typeFields(type, skus, rates, held)) form.append(name, value);
    form.append('bias_correction', biasCorrection ? 'on' : 'off');
    form.append('model_choice', combining ? 'combined' : 'best');
    form.append('train_horizon', String(parseInt(train, 10) || 24));
    form.append('test_horizon', String(parseInt(test, 10) || 6));
    form.append('forecast_steps', String(parseInt(horizon, 10) || 6));
    form.append('selected_skus', JSON.stringify(skus));
    try {
      const response = await fetch(`${baseUrl}/batch_init`, { method: 'POST', body: form });
      if (run !== generation.current) return;
      if (!response.ok) throw new Error([t('job.start_failed'), await readResponseError(response, '')].filter(Boolean).join(' '));
      const data = await response.json();
      if (run !== generation.current) return;
      if (!data.job_id) throw new Error(t('job.start_failed'));
      setBackend(normalizeExecutionBackend(data.execution_backend || data.backend) || likely);
      setStatus(normalizeJobStatus(data.status || 'queued'));
      takeProgress(data);
      setJobId(String(data.job_id));
    } catch (error) {
      if (run !== generation.current) return;
      setPolling(false);
      setRunning([]);
      setStatus('failed');
      setNotice((!unreachable(error) && text(error)) || t('job.start_failed'));
    }
  };

  const run = () => {
    if (!source) { setNotice(t('job.map_first')); return; }
    if (!selected.length) { setNotice(t('dashboard.select_required')); return; }
    if (selected.length > MOST_ITEMS) { setNotice(t('job.max_skus')); return; }
    if (problems.frequency) { setNotice(t('sidebar.frequency_unsupported')); return; }
    if (problems.history) { setNotice(longHistory()); return; }
    if (valueDomain === 'nonnegative' && !lossesSettled.current) {
      const found = belowZero(histories, selected);
      if (found.values) { setLosses(found); return; }
    }
    goOn();
  };
  const goOn = (domain = valueDomain) => {
    const done = new Set((results || []).map((result) => String(result.sku)));
    if (selected.some((sku) => done.has(sku))) { setConfirmRerun(true); return; }
    void start(selected, domain);
  };
  /** The answer about values below zero: follow them where a line has them, or stay at zero. */
  const settleLosses = (allow: boolean) => {
    lossesSettled.current = true;
    setLosses(null);
    if (allow) { lossesAllowed.current = true; setValueDomain('auto'); }
    goOn(allow ? 'auto' : valueDomain);
  };

  const cancel = async () => {
    if (!jobId || cancelling || (status && TERMINAL_JOB_STATUSES.has(status))) return;
    const before = { status, running };
    const run = ++generation.current;
    setCancelling(true);
    setPolling(false);
    setStatus('cancel_requested');
    setRunning([]);
    try {
      const response = await fetch(`${baseUrl}/batch_cancel/${encodeURIComponent(jobId)}`, { method: 'POST' });
      if (!response.ok) throw new Error(await readResponseError(response, t('job.cancel_failed')));
      const data = await response.json().catch(() => ({}));
      if (run !== generation.current) return;
      setBackend((current) => normalizeExecutionBackend(data.execution_backend || data.backend) || current);
      setStatus(normalizeJobStatus(data.status || 'canceled'));
      takeProgress(data);
      // Ask for the status once more, also when the run has already ended: a run that
      // finished while Cancel was pressed still hands over its last results.
      setPolling(true);
    } catch {
      if (run !== generation.current) return;
      setNotice(t('job.cancel_failed'));
      setStatus(before.status || 'processing');
      setRunning(before.running);
      setPolling(true);
    } finally {
      if (run === generation.current) setCancelling(false);
    }
  };

  const report = async () => {
    if (!source) { setNotice(t('job.map_first')); return; }
    if (exporting || !results?.length) return;
    const models = jobId && jobModels?.models.length ? jobModels.models : selectedModels;
    const modelType = jobId && jobModels ? jobModels.type : deriveModelType(selectedModels);
    const jobs = exportJobIdsFor(finishedJobs, resultJobs.current, results);
    if (isAdvancedModelType(modelType, models) && !jobs.length) { setNotice(t('job.advanced_export_required')); return; }
    if (jobs.length > MAX_EXPORT_JOBS) { setNotice(t('job.export_too_many_runs', { max: MAX_EXPORT_JOBS })); return; }
    setExporting(true);
    const form = new FormData();
    appendForecastSourceForm(form as never, source);
    form.append('validation_method', method);
    form.append('forecast_steps', String(parseInt(horizon, 10) || 6));
    form.append('cached_results', JSON.stringify(results));
    form.append('job_id', jobs[jobs.length - 1] || '');
    form.append('job_ids', JSON.stringify(jobs));
    try {
      const response = await fetch(`${baseUrl}/export-fast`, { method: 'POST', body: form });
      if (!response.ok) throw new Error(await readResponseError(response, ''));
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const name = downloadFilename(response.headers.get('Content-Disposition'), `Operartis_Forecast_${source.file.name.replace(/\.[^/.]+$/, '')}_${stamp}.xlsx`);
      window.OperartisSecurity?.downloadBlob(await response.blob(), name);
    } catch (error) {
      setNotice([t('job.export_failed'), !unreachable(error) && text(error)].filter(Boolean).join(' '));
    } finally { setExporting(false); }
  };

  const clearRun = () => {
    ++generation.current;
    resultJobs.current = {};
    ofRun.current = null;
    setAbove(null);
    setMoved(new Set());
    setResults(null);
    setJobId(null);
    setFinishedJobs([]);
    setPolling(false);
    setStatus(null);
    setJobModels(null);
    setBackend(null);
    setProgress(NO_PROGRESS);
    setCancelling(false);
    setRunning([]);
    setMethods({});
  };

  const confirmData = (next: ForecastSource, records: ReadonlyArray<PreparationRecord>) => {
    const analysis = next.analysis || inspectForecastMapping(next);
    if (busy || !analysis.valid) return;
    const column = next.headers.indexOf(next.mapping.sku);
    const seen = new Set<string>();
    // A row that is the sum of others is calculated, not forecast.
    const sums = calculatedNames(structureConfig(next));
    for (const row of next.rows) {
      const id = String(row?.[column] ?? '').trim();
      if (id && !sums.has(id)) seen.add(id);
    }
    const count = analysis.count;
    const kind = analysis.frequency ?? 'unsupported';
    // The same file with the same periods, confirmed again after a change to its preparation
    // (a calendar date, a handling method): the horizons the user set stay as they are.
    const nextType = next.forecastType || DEFAULT_FORECAST_TYPE;
    const newType = nextType !== type;
    const sameHistory = !newType && source?.file === next.file && total === count && frequency === kind;
    // The models the split below is recommended for: setting them takes effect only after this.
    let models = selectedModels;
    if (newType) {
      setType(nextType);
      setValueDomain(FORECAST_TYPE_SETTINGS[nextType].valueDomain);
      modelsChosen.current = false;
      models = startingModels(orderedSelectedModels(offered.length ? offered : visibleModels), nextType);
      setSelectedModels(models);
    }
    if (newType || kind !== frequency) setModelChoice(startingChoiceOf(nextType, kind));
    const nextHistories = historiesOf(records);
    if (!sameHistory) {
      if (lossesAllowed.current) setValueDomain(FORECAST_TYPE_SETTINGS[nextType].valueDomain);
      lossesAllowed.current = false;
      lossesSettled.current = false;
      setHeld(new Set(FORECAST_TYPE_SETTINGS[nextType].limitsRates ? rateLimitsOf(nextHistories).keys() : []));
    }
    setSource(next);
    setHistories(nextHistories);
    setItems([...seen]);
    setSelected([...seen]);
    clearRun();
    setFrequency(kind);
    setTotal(count);
    if (sameHistory) return;
    const own = (profiles as Record<string, FrequencyProfile | undefined>)[kind];
    const firstTest = firstHorizonOf(nextType, kind, count, Number(own?.max_test_horizon) || 6);
    const firstHorizon = Math.min(firstTest, Number(own?.max_forecast_horizon) || firstTest);
    const split = adaptive ? recommendValidationSplit({ total: count, horizon: firstHorizon, profile: own, models: models.filter(isAvailable), maxEvaluations: mostEvaluations } as Parameters<typeof recommendValidationSplit>[0]) : null;
    setAutomaticSplit(true);
    setTest(String(split?.test ?? firstTest));
    setTrain(String(split?.train ?? Math.min(Math.max(4, count - firstTest), Number(own?.max_train_horizon) || count)));
    setHorizon(String(firstHorizon));
  };

  const startOver = () => {
    clearRun();
    setSource(null);
    setHistories(new Map());
    setItems([]);
    setSelected([]);
    setTotal(0);
    setFrequency('monthly');
  };

  // --- Models ---
  const listedModels = SELECTABLE_FORECAST_MODELS.filter((option) => visibleModels.includes(option.value)
    && ((!option.disabled && option.advanced && capabilities.status === 'loading') || isAvailable(option.value)));
  const offered = listedModels.map((option) => option.value).filter(isAvailable);
  const toggleModel = (code: string) => {
    if (busy || !isAvailable(code) || !visibleModels.includes(code)) return;
    modelsChosen.current = true;
    setSelectedModels((current) => (current.includes(code)
      ? current.length <= 1 ? current : orderedSelectedModels(current.filter((item) => item !== code))
      : orderedSelectedModels([...current, code])));
  };
  const takeAllModels = () => {
    if (busy || !offered.length) return;
    // All models again: new ones join as they become available. Where the type leaves some out, this is a choice.
    modelsChosen.current = !FORECAST_TYPE_SETTINGS[type].slowMovers;
    setSelectedModels(offered);
  };
  const toggleVisible = (code: string) => {
    if (busy || !isAvailable(code)) return;
    const removing = visibleModels.includes(code);
    setVisibleModels((current) => (removing ? current.filter((item) => item !== code) : [...current, code]));
    setSelectedModels((current) => (removing ? current.filter((item) => item !== code) : orderedSelectedModels([...current, code])));
  };

  // --- The board ---
  const highlight = useRef<ContestHighlight>({});
  const contest = normalizeContestMetric(metric);
  const board = useMemo(() => {
    const { rows, highlight: next } = overviewRows({ mappedSkus: items, results, runningSkus: running, validationMethods: methods, contestMetric: contest, selectedSkus: selected, previousHighlight: highlight.current });
    highlight.current = next;
    return rows;
  }, [items, results, running, methods, contest, selected]);
  const totals = useMemo(() => runTotals(results, items.length), [results, items.length]);
  // The rows above the lines. While one of its lines is forecast again, a total is as open as that line.
  const boardAbove = useMemo<OverviewRow[]>(() => {
    const made = new Map(calculated.map((row) => [row.sku, row]));
    return (plan?.calculated || []).map((item) => {
      const row = made.get(item.sku);
      const waits = totalsOpen && linesOfCalculated(item).some((line) => moved.has(line));
      return row && !waits ? { ...row, status: 'success', validation_method: row.validation_method ?? null }
        : { sku: item.sku, status: waits ? 'running' : 'not_run', validation_method: null, evaluation_metric: contest };
    });
  }, [plan, calculated, totalsOpen, moved, contest]);
  const shownHistories = useMemo<Histories>(() => (plan ? new Map([...histories, ...historiesOfPlan(plan, histories)]) : histories), [plan, histories]);
  /** Why a sum or a ratio has no forecast; null where there is nothing to say yet. */
  const openTotals = useMemo(() => new Map((above?.data.not_calculated || []).map((item) => [item.sku, item])), [above]);
  const toggleItem = useCallback((sku: string) => setSelected((current) => (current.includes(sku) ? current.filter((item) => item !== sku) : [...current, sku])), []);
  const toggleShown = useCallback((shown: string[]) => setSelected((current) => toggleShownSelection(current, shown)), []);

  const heldRates = selected.filter((sku) => held.has(sku) && rates.has(sku));
  const drivers = source ? (forecastDriverConfig(source)?.columns || []).map((item) => source.headers[item.column]) : [];

  return {
    baseUrl,
    type, source, histories: shownHistories, items, plan, calculated, boardAbove, openTotals, totalsFailed: !!above?.data.error, isStatement, statementMissing,
    // While a line is forecast again, the table on screen would not fit it.
    statement: isStatement && !totalsOpen ? above?.data.statement ?? null : null, totalsOpen, selected, total, frequency, drivers, confirmData, startOver, toggleItem, toggleShown,
    capabilities, isAvailable, listedModels, offered, selectedModels, toggleModel, takeAllModels, visibleModels, toggleVisible,
    canCombine: capabilities.combines, modelChoice, setModelChoice, combinable, combining,
    method, setMethod, metric: contest, setMetric, valueDomain, setValueDomain: (domain: ValueDomain) => { lossesAllowed.current = false; setValueDomain(domain); }, biasCorrection, setBiasCorrection, rates, held, toggleRate, heldRates,
    train, test, horizon, setHorizon, typeTrain, leaveTrain, typeTest, leaveTest, leaveHorizon,
    adaptive, automaticSplit, useRecommended: () => setAutomaticSplit(true), recommended, evaluations, mostEvaluations, limits, problems, blocked, wrongSplit, longHistory,
    busy, status, progress, cancelling, canCancel: !!jobId && !!status && !TERMINAL_JOB_STATUSES.has(status) && status !== 'cancel_requested',
    run, start, cancel, report, exporting, confirmRerun, setConfirmRerun, losses, setLosses, settleLosses, notice, setNotice, results, running, board, totals,
  };
}
export type Forecaster = ReturnType<typeof useForecaster>;
