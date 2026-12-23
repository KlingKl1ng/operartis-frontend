// The state behind the page: the products and their forecasts, the parameters, the runs and the saved input.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  attachVersionResult, cancelBatch, createSavedInput, downloadParameterSheet, exportReport, getForecastRun, listForecastRuns,
  openInputVersion, openTemplate, optimizeInputVersion, readParameterSheet, saveInputVersion, simulateTimeline, submitBatch,
  updateForecastFromRun, waitForBatch, type BatchProgress,
} from '../api/inventory';
import { newerRun, readForecastRun, type ForecastRunSummary, type SpreadBasis } from '../domain/forecastRun';
import { forecastSpanDays } from '../domain/forecastSpan';
import { fromLibraryInput, parametersSignature, storedResults, toLibraryInput, type LibrarySource, type OpenedVersion } from '../domain/library';
import { applySheet, applyToTicked, fixedLeadTime, ownParams, setOwn, sheetRequest, settingValues, type OwnKey, type OwnState } from '../domain/parameterSheet';
import { DEFAULT_PARAMS, fileGivenFields, hasOwnValues, leadTimeValuesValid, lockedFields, MONTE_CARLO_RUNS, resolveSkuParams } from '../domain/params';
import type { Product, ProductStatus } from '../domain/products';
import { batchRequest, exportRequest, simulationRequest } from '../domain/requests';
import { summaryRow } from '../domain/summary';
import type { FileSkuParams, FileValidation, ForecastPoint, LockState, OptimizationResult, Params, ParsedFile, SimResult } from '../domain/types';
import type { ParameterChange } from '../domain/columns';
import type { TextKey, Translator } from '../i18n';

/** The parameters a product can have of its own, as they are set and given up together. */
export type OriginField = 'policy' | 'leadTime' | 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel';

/** The values behind each of them: what makes it a product's own, and what giving it up removes. */
const ORIGIN_KEYS: Record<OriginField, OwnKey[]> = {
  policy: ['policy'],
  leadTime: ['leadTimeConfig'],
  reviewPeriod: ['reviewPeriod'],
  orderInterval: ['orderInterval'],
  errorPersistence: ['errorPersistence'],
  serviceLevel: ['serviceLevel', 'serviceMeasure'],
};

/** The saved input the page shows, and the parameters as they were saved. */
export interface SavedState {
  inputId: string;
  name: string;
  versionId: string;
  versionNumber: number;
  signature: string;
}

/** What the parameter table can change, kept while it is open. */
interface ParametersBefore {
  defaults: Params;
  overrides: Record<string, Partial<Params>>;
  fileParams: Record<string, FileSkuParams>;
  unlocked: Record<string, boolean>;
  signature: string;
}

/** 'tell' stands on the page until it is closed; 'alert' is a window that has to be answered. */
export interface Notice { kind: 'tell' | 'alert'; title: string; text?: string }

/** How the last run ended, for the line beside the button. */
export type Ended = { how: 'done' } | { how: 'cancelled' } | { how: 'failed'; failed: number; total: number } | null;

const CONNECTION = /Failed to fetch|NetworkError|Load failed/i;

export function useOptimizer(t: Translator, openSku: string | null) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const tell = useCallback((title: string, details: Array<string | false | null | undefined> = []) => setNotice({ kind: 'tell', title, text: details.filter(Boolean).join(' ') || undefined }), []);
  const alert = useCallback((title: string, text?: string) => setNotice({ kind: 'alert', title, text }), []);
  const explain = useCallback((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return CONNECTION.test(message) ? t('notice.connection') : t.message(message);
  }, [t]);
  const failed = useCallback((title: TextKey, error: unknown) => alert(t(title), explain(error)), [alert, explain, t]);

  /** A question the page asks before it goes on; the answer comes back as a promise. */
  const [question, setQuestion] = useState<{ answer: (yes: boolean) => void } | null>(null);
  const discardChanges = () => new Promise<boolean>((resolve) => setQuestion({ answer: (yes) => { setQuestion(null); resolve(yes); } }));

  // The products and their forecasts, and what came with them.
  const [filename, setFilename] = useState<string | null>(null);
  const [skus, setSkus] = useState<string[]>([]);
  const [forecasts, setForecasts] = useState<Record<string, ForecastPoint[]>>({});
  const [fileParams, setFileParams] = useState<Record<string, FileSkuParams>>({});
  const [locks, setLocks] = useState<LockState>({});
  // What a forecast report's past forecast errors gave: the persistence and how many products' spread.
  const [validation, setValidation] = useState<FileValidation | null>(null);
  // Set while the forecast is read from a forecast run in this session: a batch then names the run instead of sending rows.
  const [forecastRun, setForecastRun] = useState<{ id: string } | null>(null);
  // For forecasts that came from a forecast run: where each product's error spread comes from.
  const [bases, setBases] = useState<Record<string, SpreadBasis>>({});
  // Which way the input came in; kept with it when it is saved.
  const [inputSource, setInputSource] = useState<LibrarySource | null>(null);
  /** Counts the inputs shown: a new one starts with the board, unfiltered. */
  const [shownInput, setShownInput] = useState(0);

  const [saved, setSaved] = useState<SavedState | null>(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);
  const [newerForecast, setNewerForecast] = useState<ForecastRunSummary | null>(null);
  const [dismissedRun, setDismissedRun] = useState<string | null>(null);

  // Parameters: `defaults` are the values for all products; `overrides` hold what was changed for single products.
  const [defaults, setDefaults] = useState<Params>(DEFAULT_PARAMS);
  const [overrides, setOverrides] = useState<Record<string, Partial<Params>>>({});
  // The per-product values as the source brought them: what "discard my changes" goes back to.
  const [loaded, setLoaded] = useState<OwnState>({ overrides: {}, file: {} });
  // Products whose file values the user unlocked for editing.
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  // Products ticked on the board: the ones the next run from there optimizes.
  const [selected, setSelected] = useState<string[]>([]);
  const [parametersOpen, setParametersOpen] = useState(false);
  const parametersBefore = useRef<ParametersBefore | null>(null);

  // Results: the optimizer's figures per product, and one simulated run each for the day-by-day chart.
  const [simResults, setSimResults] = useState<Record<string, SimResult>>({});
  const [optimizationResults, setOptimizationResults] = useState<Record<string, OptimizationResult>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});
  /** Per product with a result: the parameters that result was made with, to tell when they have changed since. */
  const [ranWith, setRanWith] = useState<Record<string, string>>({});
  const [latestJobId, setLatestJobId] = useState<string | null>(null);
  const [ended, setEnded] = useState<Ended>(null);

  // Work in progress.
  const [runningSkus, setRunningSkus] = useState<string[]>([]);
  const [reloading, setReloading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sheetWorking, setSheetWorking] = useState(false);
  const [batch, setBatch] = useState<BatchProgress | null>(null);
  const batchJob = useRef<string | null>(null);
  const busy = runningSkus.length > 0;

  /** The product whose page is showing; the only product of an input has no board, so its page is all there is. */
  const product = skus.length === 1 ? skus[0] : openSku !== null && skus.includes(openSku) ? openSku : null;

  // ---------- Parameters ----------

  const ownState: OwnState = useMemo(() => ({ overrides, file: fileParams }), [overrides, fileParams]);
  const sources = useMemo(() => ({ defaults, overrides, file: fileParams }), [defaults, overrides, fileParams]);
  const paramsFor = useCallback((sku: string) => resolveSkuParams(sku, sources), [sources]);

  /** Take changed per-product values in; the products they touch count as edited by the user. */
  const takeOwnState = (next: OwnState, touched: string[]) => {
    setOverrides(next.overrides);
    setFileParams(next.file);
    if (touched.length) setUnlocked((current) => ({ ...current, ...Object.fromEntries(touched.map((sku) => [sku, true])) }));
  };

  /** Set a value for one product, or (sku null) for all products without one of their own. */
  const setParameter = <K extends OwnKey>(sku: string | null, key: K, value: Params[K]) => (sku === null
    ? setDefaults((current) => ({ ...current, [key]: value }))
    : takeOwnState(setOwn(ownState, sku, key, value), [sku]));

  /** Whether the user changed a product's values since its source was shown. */
  const changedSinceLoad = (sku: string) =>
    JSON.stringify(overrides[sku] ?? {}) !== JSON.stringify(loaded.overrides[sku] ?? {})
    || JSON.stringify(fileParams[sku] ?? null) !== JSON.stringify(loaded.file[sku] ?? null);

  /** Drop what was changed for a product, back to the values its source brought, and lock its file values again. */
  const discardProductChanges = (sku: string) => {
    setOverrides(({ [sku]: _own, ...rest }) => (loaded.overrides[sku] ? { ...rest, [sku]: loaded.overrides[sku] } : rest));
    setFileParams((current) => (loaded.file[sku] ? { ...current, [sku]: loaded.file[sku] } : current));
    setUnlocked(({ [sku]: _open, ...rest }) => rest);
  };

  /** Give up a product's own value, so that the one for all products applies again. */
  const resetProductValue = (sku: string, field: OriginField) => {
    const next = ORIGIN_KEYS[field].reduce((state, key) => setOwn(state, sku, key, null), ownState);
    takeOwnState(next, []);
  };

  /** A product's empty list of open orders is its own where there is a default: none, whatever the default says. */
  const setOpenOrders = (sku: string | null, orders: Params['openOrders'] | null) => (sku === null
    ? setDefaults((current) => ({ ...current, openOrders: orders ?? [] }))
    : takeOwnState(setOwn(ownState, sku, 'openOrders', orders && (orders.length || defaults.openOrders.length > 0) ? orders : null), [sku]));

  /** A cell of the parameter table: a product's, or (sku null) the first row with the defaults. */
  const changeParameter = (sku: string | null, change: ParameterChange) => {
    if (sku !== null) {
      takeOwnState(change.key === 'leadTimeDays'
        ? setOwn(ownState, sku, 'leadTimeConfig', change.value === null ? null : fixedLeadTime(change.value, paramsFor(sku).leadTimeConfig))
        : setOwn(ownState, sku, change.key, change.value), [sku]);
    } else if (change.key === 'leadTimeDays') {
      if (change.value !== null) setDefaults((current) => ({ ...current, leadTimeConfig: fixedLeadTime(change.value!, current.leadTimeConfig) }));
    } else if (change.key === 'initialStock') {
      setDefaults((current) => ({ ...current, initialStock: change.value }));
    } else if (change.key === 'orderQuantity') {
      // Emptied: no fixed quantity, so the order interval sets it.
      setDefaults((current) => ({ ...current, orderQuantity: change.value ?? 0 }));
    } else if (change.value !== null) {
      setDefaults((current) => ({ ...current, [change.key]: change.value }));
    }
  };

  const ticked = useMemo(() => { const chosen = new Set(selected); return skus.filter((sku) => chosen.has(sku)); }, [skus, selected]);

  /**
   * The settings in the sentence and what a change of them applies to: the showing product,
   * otherwise the ticked ones. Where those differ, the setting is marked as mixed.
   */
  const settings = useMemo(() => {
    if (product) return { params: paramsFor(product), mixed: {} as Partial<Record<keyof Params, boolean>>, disabled: false };
    const shown = settingValues(ticked.map(paramsFor), defaults);
    return { params: shown.params, mixed: shown.mixed as Partial<Record<keyof Params, boolean>>, disabled: ticked.length === 0 };
  }, [product, ticked, paramsFor, defaults]);
  const changeSettings = (patch: Partial<Params>) => {
    if (product) {
      setOverrides((current) => ({ ...current, [product]: { ...current[product], ...patch } }));
      return;
    }
    const next = applyToTicked(ownState, defaults, skus, ticked, patch);
    takeOwnState(next.state, []);
    setDefaults(next.defaults);
  };
  /** Whether a setting is the showing product's own; null where there are no values for all products to inherit from. */
  const isOwn = (field: OriginField): boolean | null => {
    if (!product || skus.length <= 1) return null;
    const own = ownParams(product, ownState);
    return ORIGIN_KEYS[field].some((key) => own[key] !== undefined);
  };

  const fileFields = useMemo(() => fileGivenFields(fileParams), [fileParams]);
  const locked = useMemo(() => lockedFields(skus.length > 0, locks), [skus, locks]);

  // ---------- Parameters per product: the table and the Excel sheet ----------

  /** The parameters on the page in one text; they are "unsaved" when it differs from what was saved. */
  const signature = useMemo(() => parametersSignature({ skus, defaults, own: ownState }), [skus, defaults, ownState]);
  const dirty = saved !== null && signature !== saved.signature;

  const openParameters = () => {
    parametersBefore.current = { defaults, overrides, fileParams, unlocked, signature };
    setParametersOpen(true);
  };
  const parametersChanged = parametersOpen && parametersBefore.current !== null && parametersBefore.current.signature !== signature;
  /** Close the table and take back everything changed in it. */
  const cancelParameters = () => {
    const before = parametersBefore.current;
    if (before) {
      setDefaults(before.defaults);
      setOverrides(before.overrides);
      setFileParams(before.fileParams);
      setUnlocked(before.unlocked);
    }
    parametersBefore.current = null;
    setParametersOpen(false);
  };
  /** Close the table another way than by its two buttons: changes would be lost, so ask first. Says whether it closed. */
  const leaveParameters = async () => {
    if (sheetWorking || (parametersChanged && !(await discardChanges()))) return false;
    cancelParameters();
    return true;
  };
  /** Keep what was changed in the table. A saved input gets it as its next version; one that was never saved keeps it on the page. */
  const saveParameters = () => {
    parametersBefore.current = null;
    setParametersOpen(false);
    if (parametersChanged && saved && !busy && !saving) void saveInput(null);
  };

  const downloadSheet = async () => {
    if (sheetWorking) return;
    setSheetWorking(true);
    try { await downloadParameterSheet(sheetRequest(skus, ownState, defaults, filename)); } catch (error) { failed('notice.sheet_download_error', error); } finally { setSheetWorking(false); }
  };

  const uploadSheet = async (file: File) => {
    if (sheetWorking) return;
    try { window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.csv'] }); } catch (error) { failed('notice.invalid_file', error); return; }
    setSheetWorking(true);
    try {
      const read = await readParameterSheet(file, skus, defaults.policy);
      if (!read.ok) {
        // Nothing is taken from a sheet with cells that cannot be read.
        alert(t('notice.sheet_errors', { count: t.number(read.error_count) }), read.errors.slice(0, 3).map((item) => t('notice.sheet_error_line', { row: item.row, column: item.column, message: t.message(item.message) })).join(' '));
        return;
      }
      const { state, changed } = applySheet(ownState, read, (sku) => paramsFor(sku).leadTimeConfig);
      takeOwnState(state, changed);
      tell(t('notice.sheet_applied'), [
        t('notice.sheet_updated', { count: t.number(changed.length) }),
        read.unknown_count > 0 && t('notice.sheet_unknown', { count: t.number(read.unknown_count) }),
        read.not_in_sheet_count > 0 && t('notice.sheet_missing', { count: t.number(read.not_in_sheet_count) }),
      ]);
    } catch (error) { failed('notice.sheet_read_error', error); } finally { setSheetWorking(false); }
  };

  // ---------- A new input on the page ----------

  /** Everything that belongs to one input: what the user changed, ticked and ran. */
  const clearInput = () => {
    // A table still open shows the products of the previous input.
    setParametersOpen(false);
    parametersBefore.current = null;
    setOverrides({});
    setUnlocked({});
    setSimResults({});
    setOptimizationResults({});
    setFailures({});
    setRanWith({});
    setLatestJobId(null);
    setEnded(null);
    setNotice(null);
    setShownInput((current) => current + 1);
  };

  /**
   * Show new products and forecasts: from a file, a forecast run, the sample or the library.
   * A file or a run keeps the values for all products as they are set; a stored input brings its
   * own (`defaults`, `overrides`). Nothing else is carried over from what was shown before.
   * Returns the error persistence the source gave, if any.
   */
  const showSource = (source: {
    name: string; origin: LibrarySource; skus: string[]; grouped: Record<string, ForecastPoint[]>; skuParams: Record<string, FileSkuParams>;
    locks: LockState; validation: FileValidation | null; run: { id: string } | null; bases: Record<string, SpreadBasis>;
    defaults?: Params; overrides?: Record<string, Partial<Params>>; saved?: SavedState;
  }) => {
    clearInput();
    if (source.overrides) setOverrides(source.overrides);
    setInputSource(source.origin);
    setBases(source.bases);
    setSaved(source.saved ?? null);
    setFilename(source.name);
    setSkus(source.skus);
    setForecasts(source.grouped);
    setFileParams(source.skuParams);
    setLoaded({ overrides: source.overrides ?? {}, file: source.skuParams });
    setLocks(source.locks);
    setForecastRun(source.run);
    // The persistence estimated from past forecast errors becomes the value for all products.
    // One taken from the previous source does not carry over to a source without such errors.
    const estimated = source.validation?.persistence ?? null;
    const previous = validation?.persistence ?? null;
    const stored = source.defaults;
    setDefaults((current) => {
      if (stored) return stored;
      if (estimated != null) return { ...current, errorPersistence: estimated };
      return previous != null && current.errorPersistence === previous ? { ...current, errorPersistence: 0 } : current;
    });
    setValidation(source.validation);
    setSelected(source.skus);
    return estimated;
  };

  /** Something new replaces what is on the page: ask first if that loses unsaved work. */
  const mayReplace = async () => skus.length === 0 || (saved !== null && !dirty) || discardChanges();

  /** Take the products of a file whose columns have been mapped. Says whether the page shows them. */
  const useFile = async (name: string, parsed: ParsedFile, chosenLocks: LockState): Promise<boolean> => {
    if (!(await mayReplace())) return false;
    const estimated = showSource({
      name, origin: { kind: 'upload', filename: name }, skus: parsed.skus, grouped: parsed.grouped, skuParams: parsed.skuParams,
      locks: chosenLocks, validation: parsed.validation ?? null, run: null, bases: {},
    });
    if (parsed.validation && (estimated != null || parsed.validation.spreadProducts > 0)) {
      tell(t('notice.errors_read'), [
        estimated != null && t('notice.persistence', { value: t.number(estimated, 0, 2) }),
        parsed.validation.spreadProducts > 0 && t('notice.spread', { count: t.number(parsed.validation.spreadProducts), total: t.number(parsed.skus.length) }),
      ]);
    }
    return true;
  };

  /** Take the forecast of a run as it is, no columns to choose. Throws when the run cannot be loaded. */
  const useForecastRun = async (runId: string): Promise<boolean> => {
    if (!(await mayReplace())) return false;
    const run = readForecastRun(await getForecastRun(runId));
    if (run.skus.length === 0) {
      alert(t('notice.run_none'), run.refused[0]?.reason);
      return false;
    }
    const estimated = showSource({
      name: run.name || t('data.kind_forecast_run'), origin: run.source, skus: run.skus, grouped: run.grouped, skuParams: {}, locks: {},
      validation: run.validation, run: { id: run.runId }, bases: run.bases,
    });
    tell(t('notice.run_loaded', { products: t.products(run.skus.length) }), [
      estimated != null && t('notice.persistence', { value: t.number(estimated, 0, 2) }),
      run.validation.spreadProducts > 0 && t('notice.run_spread', { count: t.number(run.validation.spreadProducts), total: t.number(run.skus.length) }),
      run.errorPaths > 0 && t('notice.run_paths', { count: t.number(run.errorPaths) }),
      run.refused.length > 0 && t('notice.run_refused', { count: t.number(run.refused.length) }),
      ...run.warnings.map(t.message),
    ]);
    return true;
  };

  /** The sample: a complete input to try the page with. */
  const useSample = async (): Promise<boolean> => {
    if (opening || !(await mayReplace())) return false;
    setOpening(true);
    try {
      const page = fromLibraryInput((await openTemplate()).input);
      showSource({
        name: t('data.sample_name'), origin: page.source, skus: page.skus, grouped: page.grouped, skuParams: {}, locks: {},
        validation: null, run: null, bases: page.bases, defaults: page.defaults, overrides: page.own.overrides,
      });
      return true;
    } catch (error) {
      failed('notice.sample_error', error);
      return false;
    } finally { setOpening(false); }
  };

  /** Put an opened version on the page: its forecasts, its parameters, and the result kept with it. */
  const showOpened = (opened: OpenedVersion) => {
    const page = fromLibraryInput(opened.input);
    showSource({
      name: opened.saved_input.name, origin: page.source, skus: page.skus, grouped: page.grouped, skuParams: {}, locks: {},
      validation: null, run: null, bases: page.bases, defaults: page.defaults, overrides: page.own.overrides,
      saved: {
        inputId: opened.saved_input.id, versionId: opened.version.id, name: opened.saved_input.name, versionNumber: opened.version.version_number,
        signature: parametersSignature({ skus: page.skus, defaults: page.defaults, own: page.own }),
      },
    });
    if (opened.result) {
      const stored = storedResults(opened.result.products);
      setOptimizationResults(stored.results);
      setFailures(stored.failures);
      // The kept result was made with the parameters of this version, which are the ones now on the page.
      const kept = { defaults: page.defaults, overrides: page.own.overrides, file: {} };
      setRanWith(Object.fromEntries(Object.keys(stored.results).map((sku) => [sku, JSON.stringify(resolveSkuParams(sku, kept))])));
    }
  };

  const openSaved = async (inputId: string, versionId: string): Promise<boolean> => {
    if (opening || !(await mayReplace())) return false;
    setOpening(true);
    try {
      showOpened(await openInputVersion(inputId, versionId));
      return true;
    } catch (error) {
      failed('notice.open_error', error);
      return false;
    } finally { setOpening(false); }
  };

  /** The open input was renamed in the library; the page goes on under the new name even if it is deleted later. */
  const renamed = (inputId: string, name: string) => {
    if (saved?.inputId !== inputId) return;
    setSaved({ ...saved, name });
    setFilename(name);
  };
  const deleted = (inputId: string) => setSaved((current) => (current && current.inputId === inputId ? null : current));

  const startOver = () => {
    clearInput();
    setFilename(null);
    setSkus([]);
    setForecasts({});
    setFileParams({});
    setLocks({});
    setForecastRun(null);
    setBases({});
    setInputSource(null);
    setSaved(null);
    setValidation(null);
    setDefaults(DEFAULT_PARAMS);
    setSelected([]);
  };

  // ---------- Saving, and a newer forecast for the saved input ----------

  /** The name proposed for a new saved input. */
  const suggestedName = (saved ? `${saved.name} (2)` : (filename || '').replace(/\.[A-Za-z0-9]+$/, '')).slice(0, 120);

  /** Save what is on the page: as the next version of its saved input, or under a new name. Says whether it was kept. */
  const saveInput = async (newName: string | null): Promise<boolean> => {
    if (saving || skus.length === 0) return false;
    setSaving(true);
    try {
      const input = toLibraryInput({ source: inputSource ?? { kind: 'upload', filename }, skus, grouped: forecasts, bases, defaults, own: ownState });
      const answer = newName === null && saved
        ? await saveInputVersion(saved.inputId, input)
        : await createSavedInput(newName || filename || t('page.name'), input, inputSource?.filename ?? filename);
      setSaved({ inputId: answer.saved_input.id, name: answer.saved_input.name, versionId: answer.version.id, versionNumber: answer.version.version_number, signature });
      // What is saved is what a product's changes are discarded back to from now on.
      setLoaded(ownState);
      tell(answer.created ? t('notice.saved_as', { name: answer.saved_input.name, number: answer.version.version_number }) : t('notice.nothing_to_save'));
      return true;
    } catch (error) {
      failed('notice.save_error', error);
      return false;
    } finally { setSaving(false); }
  };

  /** The forecast run the forecasts on the page were copied from, if they came from one. */
  const runInUse = inputSource?.kind === 'forecast_run' ? inputSource.forecast_run_id ?? null : null;
  const savedInputId = saved?.inputId ?? null;
  // Look once per opened saved input whether the forecaster has made a newer run of the same sales file.
  useEffect(() => {
    setNewerForecast(null);
    if (!savedInputId || !runInUse) return undefined;
    let current = true;
    listForecastRuns()
      .then((answer) => { if (current) setNewerForecast(newerRun(answer.runs, runInUse)); })
      .catch(() => undefined); // only a hint: without the list there is none
    return () => { current = false; };
  }, [savedInputId, runInUse]);

  /** Whether the forecast can be updated now; if not, says what has to be done first. */
  const canUpdateForecast = () => {
    if (saved && !dirty) return true;
    alert(t(saved ? 'notice.save_changes_first' : 'notice.save_first'));
    return false;
  };

  /**
   * Take the forecasts of a run into the saved input as its next version. Every product keeps
   * its parameters; products the run adds have none yet, products it no longer has are left out.
   * Throws on failure, so that the window that asked can show it.
   */
  const updateForecast = async (runId: string) => {
    if (!saved || dirty) return;
    if (runId === runInUse) { tell(t('notice.forecast_unchanged')); return; }
    const answer = await updateForecastFromRun(saved.inputId, runId, saved.versionId);
    if (!answer.created) { tell(t('notice.forecast_unchanged')); return; }
    showOpened(await openInputVersion(saved.inputId, answer.version.id));
    const { added, dropped, refused, warnings } = answer.changes;
    tell(t('notice.forecast_updated', { number: answer.version.version_number }), [
      added.length > 0 && t('notice.products_added', { count: t.number(added.length) }),
      dropped.length > 0 && t('notice.products_dropped', { count: t.number(dropped.length) }),
      refused.length > 0 && t('notice.run_refused', { count: t.number(refused.length) }),
      ...warnings.map(t.message),
    ]);
  };

  /** The hint's button: update straight to the newer run it names. */
  const updateToNewer = async () => {
    if (!newerForecast || opening || !canUpdateForecast()) return;
    setOpening(true);
    try { await updateForecast(newerForecast.forecast_run_id); } catch (error) { failed('notice.update_error', error); } finally { setOpening(false); }
  };

  // ---------- Runs ----------

  const hasStock = useCallback((sku: string) => paramsFor(sku).initialStock != null, [paramsFor]);
  /** What the run button acts on: the showing product, or the products ticked on the board. A product without stock cannot run. */
  const chosen = useMemo(() => (product ? [product] : ticked), [product, ticked]);
  const runTargets = useMemo(() => chosen.filter((sku) => forecasts[sku] && hasStock(sku)), [chosen, forecasts, hasStock]);
  const missingStock = useMemo(() => skus.filter((sku) => !hasStock(sku)).length, [skus, hasStock]);

  /** Optimize the run targets (or the given products) as one batch in the server's queue. Other products keep their results. */
  const run = async (only?: string[]) => {
    const targets = only ?? runTargets;
    if (!targets.length || busy) return;
    const madeWith = Object.fromEntries(targets.map((sku) => [sku, JSON.stringify(paramsFor(sku))]));
    if (targets.some((sku) => !leadTimeValuesValid(paramsFor(sku).leadTimeConfig))) { alert(t('leadtime.invalid')); return; }
    setRunningSkus(targets);
    setEnded(null);
    setNotice(null);
    // A saved version without changes runs on the server from what was saved, and its result is kept with it.
    const version = saved !== null && !dirty ? saved : null;
    try {
      const accepted = version
        ? await optimizeInputVersion(version.inputId, version.versionId, targets, MONTE_CARLO_RUNS)
        : await submitBatch(batchRequest(targets.map((sku) => ({ sku, forecast: forecasts[sku], params: paramsFor(sku) })), filename, forecastRun?.id ?? null));
      batchJob.current = accepted.job_id;
      const outcome = await waitForBatch(accepted, setBatch);
      if (!outcome) { setEnded({ how: 'cancelled' }); return; }
      const ran = new Set(targets);
      const others = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([sku]) => !ran.has(sku)));
      setLatestJobId(outcome.jobId);
      setOptimizationResults((current) => ({ ...others(current), ...outcome.results }));
      setSimResults((current) => ({
        ...others(current),
        ...Object.fromEntries(Object.entries(outcome.results).filter(([, result]) => result.timeline)
          .map(([sku, result]) => [sku, { skuId: result.skuId, timeline: result.timeline!, metrics: result.metrics, policy: result.policy }])),
      }));
      setFailures((current) => ({ ...others(current), ...outcome.failures }));
      setRanWith((current) => ({ ...others(current), ...Object.fromEntries(Object.keys(outcome.results).map((sku) => [sku, madeWith[sku]])) }));
      if (version) {
        attachVersionResult(version.inputId, version.versionId, outcome.jobId)
          .catch((error) => tell(t('notice.result_not_kept'), [explain(error)]));
      }
      const failedCount = Object.keys(outcome.failures).length;
      setEnded(failedCount ? { how: 'failed', failed: failedCount, total: outcome.totalSkus } : { how: 'done' });
    } catch (error) {
      failed('notice.optimize_error', error);
    } finally {
      batchJob.current = null;
      setBatch(null);
      setRunningSkus([]);
    }
  };

  const cancelRun = async () => {
    if (!batchJob.current) return;
    try {
      await cancelBatch(batchJob.current);
      setBatch((current) => current && { ...current, status: 'cancel_requested' });
    } catch (error) { failed('notice.cancel_error', error); }
  };

  /** A fresh single run of the showing product with new random demand. */
  const simulate = async () => {
    const optimum = product ? optimizationResults[product] : undefined;
    if (!product || !forecasts[product] || !optimum) return;
    const sku = product;
    setReloading(true);
    try {
      // The run uses the safety factor the optimizer found.
      const params = paramsFor(sku);
      const result = await simulateTimeline(simulationRequest(sku, forecasts[sku], params, optimum.optimalSafetyFactor, filename, {
        forecastRunId: inputSource?.kind === 'forecast_run' ? inputSource.forecast_run_id : null,
        exportSha256: inputSource?.kind === 'forecast_run' ? inputSource.export_sha256 : null,
        demandModel: optimum.demandModel,
      }));
      if (result.jobId) setLatestJobId(result.jobId);
      setSimResults((current) => ({ ...current, [sku]: { ...result, policy: params.policy } }));
    } catch (error) { failed('notice.simulate_error', error); } finally { setReloading(false); }
  };

  const report = async () => {
    if (exporting) return;
    if (Object.keys(simResults).length === 0) { alert(t('notice.nothing_to_report')); return; }
    setExporting(true);
    try {
      await exportReport(exportRequest({ skus, paramsFor, forecasts, simResults, optimizationResults, sourceJobId: latestJobId, filename, language: t.lang }));
    } catch (error) { failed('notice.report_error', error); } finally { setExporting(false); }
  };

  // ---------- What is shown ----------

  const products: Product[] = useMemo(() => {
    const running = new Set(runningSkus);
    return skus.map((sku) => {
      // A product that is running again shows no figures from its previous run.
      const row = running.has(sku) ? null : summaryRow(sku, optimizationResults[sku]);
      const tuned = optimizationResults[sku]?.status === 'tuned';
      const params = paramsFor(sku);
      // The parameters were changed after this result was made: it no longer belongs to what the page shows.
      const outdated = row !== null && ranWith[sku] !== undefined && ranWith[sku] !== JSON.stringify(params);
      const status: ProductStatus = running.has(sku) ? 'running' : failures[sku] ? 'failed' : params.initialStock == null ? 'incomplete' : !row ? 'notRun' : tuned ? 'optimized' : 'untuned';
      return {
        sku, forecastDays: forecastSpanDays(forecasts[sku] || []), status, row, outdated, failure: running.has(sku) ? undefined : failures[sku],
        preset: { target: params.serviceLevel, measure: params.serviceMeasure, policy: params.policy, orderQuantity: params.orderQuantity > 0 ? params.orderQuantity : null },
        // "Edited" means: differs from what the file gave. Without file values there is nothing to differ from.
        edited: Object.keys(fileParams).length > 0 && hasOwnValues(sku, sources), spreadBasis: bases[sku],
      };
    });
  }, [skus, forecasts, optimizationResults, failures, runningSkus, sources, bases, fileParams, ranWith, paramsFor]);
  /** Products whose result was made with other parameters than the ones now set; they can run again if they have stock. */
  const outdated = useMemo(() => products.filter((entry) => entry.outdated && hasStock(entry.sku) && (!product || entry.sku === product)).map((entry) => entry.sku), [products, hasStock, product]);

  const toggle = (sku: string) => setSelected((current) => (current.includes(sku) ? current.filter((item) => item !== sku) : [...current, sku]));
  /** The tick in the head of the board: ticks the products it shows, or unticks them when all of them are ticked. */
  const toggleShown = (shown: string[]) => setSelected((current) => {
    const now = new Set(current);
    const these = new Set(shown);
    return shown.every((sku) => now.has(sku)) ? current.filter((sku) => !these.has(sku)) : [...current, ...shown.filter((sku) => !now.has(sku))];
  });

  return {
    notice, setNotice, question, explain,
    filename, skus, forecasts, validation, bases, inputSource, shownInput, product,
    defaults, paramsFor, ownState, settings, changeSettings, isOwn, setParameter, setOpenOrders, changeParameter, changedSinceLoad, discardProductChanges, resetProductValue,
    fileFields, locked, unlocked, unlock: (sku: string) => setUnlocked((current) => ({ ...current, [sku]: true })),
    parametersOpen, openParameters, parametersChanged, cancelParameters, leaveParameters, saveParameters, downloadSheet, uploadSheet, sheetWorking,
    useFile, useForecastRun, useSample, openSaved, renamed, deleted, startOver, opening,
    saved, dirty, saving, suggestedName, saveInput, runInUse, canUpdateForecast, updateForecast, updateToNewer,
    newerForecast: newerForecast && newerForecast.forecast_run_id !== dismissedRun ? newerForecast : null, dismissNewer: () => setDismissedRun(newerForecast?.forecast_run_id ?? null),
    selected, ticked, toggle, toggleShown, chosen, runTargets, missingStock, run, cancelRun, busy, runningSkus, batch, ended,
    simulate, reloading, report, exporting, products, outdated, simResults, optimizationResults, failures,
  };
}
export type Optimizer = ReturnType<typeof useOptimizer>;
