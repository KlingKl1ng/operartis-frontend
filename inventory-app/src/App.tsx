import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderOpen, LayoutList, LoaderCircle, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { SettingsModal } from '../../app-shared/SettingsModal';
import { AppShell, EmptyWatermark } from '../../app-shared/Shell';
import { useLang, useStoredFlag, useTheme } from '../../app-shared/hooks';
import { Modal, Toast, type ToastKind, type ToastMessage } from '../../app-shared/ui';
import {
  attachVersionResult, cancelBatch, createSavedInput, downloadParameterSheet, downloadTemplate, exportReport, listForecastRuns,
  openInputVersion, openTemplate, optimizeInputVersion, readParameterSheet, saveInputVersion, simulateTimeline, submitBatch,
  updateForecastFromRun, waitForBatch,
  type BatchProgress,
} from './api/inventory';
import { ActionsMenu } from './components/ActionsMenu';
import { ForecastRunDialog } from './components/ForecastRunDialog';
import { InputLibrary, SaveInputDialog } from './components/InputLibrary';
import { MappingDialog } from './components/MappingDialog';
import { KpiBar, Overview, type OverviewProduct, type ProductStatus } from './components/Overview';
import { ParameterTable, type ParameterChange, type ParameterRow } from './components/ParameterTable';
import { Sidebar } from './components/Sidebar';
import { fromLibraryInput, parametersSignature, storedResults, toLibraryInput, type LibrarySource, type OpenedVersion } from './domain/library';
import { DEFAULT_PARAMS, fileGivenFields, hasOwnValues, leadTimeValuesValid, lockedFields, MONTE_CARLO_RUNS, resolveSkuParams } from './domain/params';
import { batchRequest, exportRequest, simulationRequest } from './domain/requests';
import { newerRun, readForecastRun, type ForecastRun, type ForecastRunSummary, type SpreadBasis } from './domain/forecastRun';
import { applySheet, fixedLeadTime, ownParams, setOwn, sheetRequest, type OwnState } from './domain/parameterSheet';
import { forecastSpanDays } from './domain/forecastSpan';
import { summaryRow, type SummaryRow } from './domain/summary';
import type {
  FileMetadata, FileSkuParams, FileValidation, ForecastPoint, LockState, Mapping, OptimizationResult, Params, SimResult,
} from './domain/types';
import { useTranslator } from './i18n';
import { autoMapping } from './parsing/mapping';

// The chart and the spreadsheet reader are large; they load when first needed.
const ProductView = lazy(() => import('./components/ProductView').then((module) => ({ default: module.ProductView })));
const loadWorkbookReader = () => import('./parsing/workbook');

const OVERVIEW = '__overview__';

/** The saved input the page shows, and the parameters as they were saved. */
interface SavedState {
  inputId: string;
  name: string;
  versionId: string;
  versionNumber: number;
  signature: string;
}

interface PendingFile {
  file: File;
  data: ArrayBuffer;
  headers: string[];
  metadata: FileMetadata;
}

function environmentLabel(): 'environmentLocal' | 'environmentStaging' | null {
  const host = window.location.hostname;
  if (['localhost', '127.0.0.1', '::1'].includes(host)) return 'environmentLocal';
  return host.startsWith('staging.') ? 'environmentStaging' : null;
}

export default function App() {
  const { theme, dark, setTheme } = useTheme();
  const { lang, setLang } = useLang();
  const t = useTranslator(lang);
  const [collapsed, setCollapsed] = useStoredFlag('inv-sidebar-collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const notify = useCallback((kind: ToastKind, title: string, detail?: string) => setToast({ id: Date.now() + Math.random(), kind, title, detail }), []);

  // The uploaded file and what was read from it.
  const [pending, setPending] = useState<PendingFile | null>(null);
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
  // Which of the three ways in the input came from; kept with it when it is saved.
  const [inputSource, setInputSource] = useState<LibrarySource | null>(null);
  // The popup with the planning parameters of every product in one table.
  const [parametersOpen, setParametersOpen] = useState(false);

  // The library: the saved input on screen, and the dialogs around it.
  const [saved, setSaved] = useState<SavedState | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);
  // Taking a newer forecast into the saved input: the dialog to pick the run, and a newer run found for it.
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [newerForecast, setNewerForecast] = useState<ForecastRunSummary | null>(null);
  const [dismissedRun, setDismissedRun] = useState<string | null>(null);

  // Parameters: `defaults` are the values for all products; `overrides` hold what was changed for single products.
  const [defaults, setDefaults] = useState<Params>(DEFAULT_PARAMS);
  const [overrides, setOverrides] = useState<Record<string, Partial<Params>>>({});
  // Products whose file values the user unlocked for editing.
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  // Products ticked in the overview: the ones the next run from there optimizes.
  const [selected, setSelected] = useState<string[]>([]);

  // Results: the optimizer's figures per product, and one simulated run each for the day-by-day chart.
  const [simResults, setSimResults] = useState<Record<string, SimResult>>({});
  const [optimizationResults, setOptimizationResults] = useState<Record<string, OptimizationResult>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [latestJobId, setLatestJobId] = useState<string | null>(null);

  // Work in progress.
  const [runningSkus, setRunningSkus] = useState<string[]>([]);
  const [reloading, setReloading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sheetWorking, setSheetWorking] = useState(false);
  const [batch, setBatch] = useState<BatchProgress | null>(null);
  const batchJob = useRef<string | null>(null);
  const busy = runningSkus.length > 0;

  // Result tabs: the overview plus one tab per opened product.
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>(OVERVIEW);
  /** The product whose tab is showing; null on the overview. The sidebar and the run button act on it. */
  const productTab = activeTab !== OVERVIEW && skus.includes(activeTab) ? activeTab : null;

  useEffect(() => {
    const open = () => setSettingsOpen(true);
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);

  const failed = useCallback((titleKey: 'optimizationFailed' | 'reloadFailed' | 'exportError' | 'fileReadError' | 'fileParseError' | 'sheetDownloadError' | 'sheetReadError' | 'saveError' | 'openError' | 'templateError' | 'updateForecastError', error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    notify('error', t(titleKey), /Failed to fetch|NetworkError|Load failed/i.test(message) ? t('connectionFailed') : message);
  }, [notify, t]);

  // ---------- Parameters ----------

  const fileFields = useMemo(() => fileGivenFields(fileParams), [fileParams]);
  const sources = useMemo(() => ({ defaults, overrides, file: fileParams }), [defaults, overrides, fileParams]);
  const paramsFor = useCallback((sku: string) => resolveSkuParams(sku, sources), [sources]);

  /** A change in the sidebar: for the product whose tab is showing, otherwise for all products. */
  const updateParams = (patch: Partial<Params>) => {
    // An emptied stock box of a product takes its own figure away; the one for all products applies again.
    if (productTab && 'initialStock' in patch && patch.initialStock === null) {
      takeOwnState(setOwn(ownState, productTab, 'initialStock', null), []);
      return;
    }
    if (productTab) setOverrides((current) => ({ ...current, [productTab]: { ...current[productTab], ...patch } }));
    else setDefaults((current) => ({ ...current, ...patch }));
  };

  /** Drop what was changed for the showing product and lock its file values again. */
  const discardProductChanges = () => {
    if (!productTab) return;
    setOverrides(({ [productTab]: _own, ...rest }) => rest);
    setUnlocked(({ [productTab]: _open, ...rest }) => rest);
  };

  // ---------- Parameters per product: the table and the Excel sheet ----------

  const ownState: OwnState = useMemo(() => ({ overrides, file: fileParams }), [overrides, fileParams]);

  /** Take changed per-product values in; the products they touch count as edited by the user. */
  const takeOwnState = (next: OwnState, touched: string[]) => {
    setOverrides(next.overrides);
    setFileParams(next.file);
    if (touched.length) setUnlocked((current) => ({ ...current, ...Object.fromEntries(touched.map((sku) => [sku, true])) }));
  };

  const changeParameter = (sku: string, change: ParameterChange) => {
    const next = change.key === 'leadTimeDays'
      ? setOwn(ownState, sku, 'leadTimeConfig', change.value === null ? null : fixedLeadTime(change.value, paramsFor(sku).leadTimeConfig))
      : setOwn(ownState, sku, change.key, change.value);
    takeOwnState(next, [sku]);
  };

  const downloadSheet = async () => {
    if (sheetWorking) return;
    setSheetWorking(true);
    try {
      await downloadParameterSheet(sheetRequest(skus, ownState, defaults, filename));
    } catch (error) {
      failed('sheetDownloadError', error);
    } finally {
      setSheetWorking(false);
    }
  };

  const uploadSheet = async (file: File) => {
    if (sheetWorking) return;
    try {
      window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.csv'] });
    } catch (error) {
      notify('error', t('invalidFileFormat'), error instanceof Error ? error.message : undefined);
      return;
    }
    setSheetWorking(true);
    try {
      const read = await readParameterSheet(file, skus);
      if (!read.ok) {
        // Nothing is taken from a sheet with cells that cannot be read.
        notify('error', t('sheetHasErrors', t.format.number(read.error_count, 0, 0)),
          read.errors.slice(0, 3).map((item) => t('sheetErrorLine', item.row, item.column, item.message)).join(' '));
        return;
      }
      const { state, changed } = applySheet(ownState, read, (sku) => paramsFor(sku).leadTimeConfig);
      takeOwnState(state, changed);
      notify(changed.length ? 'success' : 'warning', t('sheetApplied'), [
        t('sheetProductsUpdated', t.format.number(changed.length, 0, 0)),
        read.unknown_count ? t('sheetUnknownRows', t.format.number(read.unknown_count, 0, 0)) : '',
        read.not_in_sheet_count ? t('sheetNotInSheet', t.format.number(read.not_in_sheet_count, 0, 0)) : '',
      ].filter(Boolean).join(' '));
    } catch (error) {
      failed('sheetReadError', error);
    } finally {
      setSheetWorking(false);
    }
  };

  const parameterRows: ParameterRow[] = useMemo(
    () => skus.map((sku) => ({ sku, own: ownParams(sku, ownState), shared: defaults })),
    [skus, ownState, defaults],
  );

  const openProduct = (sku: string) => {
    setOpenTabs((tabs) => (tabs.includes(sku) ? tabs : [...tabs, sku]));
    setActiveTab(sku);
    setMobileOpen(false);
  };

  const closeTab = (sku: string) => {
    setOpenTabs((tabs) => tabs.filter((tab) => tab !== sku));
    if (activeTab === sku) setActiveTab(OVERVIEW);
  };

  const toggleSelected = (sku: string) => setSelected((current) => (current.includes(sku) ? current.filter((item) => item !== sku) : [...current, sku]));
  const toggleAllSelected = () => setSelected((current) => (current.length === skus.length ? [] : skus));

  // ---------- File ----------

  const onFileChosen = async (file: File | undefined) => {
    if (!file) return;
    try {
      window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.xls', '.csv'] });
    } catch (error) {
      notify('error', t('invalidFileFormat'), error instanceof Error ? error.message : undefined);
      return;
    }
    try {
      const [data, { inspectFile }] = await Promise.all([file.arrayBuffer(), loadWorkbookReader()]);
      const { headers, metadata } = inspectFile(data);
      if (!headers.length) {
        notify('error', t('noHeadersFound'));
        return;
      }
      setPending({ file, data, headers, metadata });
    } catch (error) {
      failed('fileReadError', error);
    }
  };

  /** Everything that belongs to one file: what the user changed, ticked and ran. */
  const clearFileState = () => {
    setOverrides({});
    setUnlocked({});
    setSimResults({});
    setOptimizationResults({});
    setFailures({});
    setLatestJobId(null);
  };

  /**
   * Show new products and forecasts: from a file, a forecast run, the example or the library.
   * A file or a run keeps the values for all products as they are set; a stored input brings its
   * own (`defaults`, `overrides`). Nothing else is carried over from what was shown before.
   * Returns the error persistence the source gave, if any.
   */
  const showSource = (source: {
    name: string;
    origin: LibrarySource;
    skus: string[];
    grouped: Record<string, ForecastPoint[]>;
    skuParams: Record<string, FileSkuParams>;
    locks: LockState;
    validation: FileValidation | null;
    run: { id: string } | null;
    bases: Record<string, SpreadBasis>;
    defaults?: Params;
    overrides?: Record<string, Partial<Params>>;
    saved?: SavedState;
  }) => {
    clearFileState();
    if (source.overrides) setOverrides(source.overrides);
    setInputSource(source.origin);
    setBases(source.bases);
    setSaved(source.saved ?? null);
    setFilename(source.name);
    setSkus(source.skus);
    setForecasts(source.grouped);
    setFileParams(source.skuParams);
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
    // A source with a single product has no overview; its tab is the page.
    setOpenTabs(source.skus.length === 1 ? source.skus : []);
    setActiveTab(source.skus.length === 1 ? source.skus[0] : OVERVIEW);
    return estimated;
  };

  /** A forecast run was picked: its forecast is used as it is, no column mapping needed. */
  const onForecastRunLoaded = (run: ForecastRun) => {
    setLibraryOpen(false);
    const loaded = readForecastRun(run);
    if (loaded.skus.length === 0) {
      notify('error', t('forecastRunNoProducts'), loaded.refused[0]?.reason);
      return;
    }
    const estimated = showSource({
      name: loaded.name || t('forecastRunSource'),
      origin: loaded.source,
      skus: loaded.skus,
      grouped: loaded.grouped,
      skuParams: {},
      locks: {},
      validation: loaded.validation,
      run: { id: loaded.runId },
      bases: loaded.bases,
    });
    const count = t.format.number(loaded.skus.length, 0, 0);
    notify(loaded.refused.length ? 'warning' : 'success', t('forecastRunLoaded'), [
      t('forecastRunProducts', count),
      estimated != null ? t('validationPersistence', t.format.number(estimated, 0, 2)) : '',
      loaded.validation.spreadProducts > 0 ? t('forecastRunSpread', t.format.number(loaded.validation.spreadProducts, 0, 0), count) : '',
      loaded.refused.length ? t('forecastRunRefused', t.format.number(loaded.refused.length, 0, 0)) : '',
      ...loaded.warnings,
    ].filter(Boolean).join(' '));
  };

  const onMappingConfirmed = async (mapping: Mapping, chosenLocks: LockState) => {
    if (!pending) return;
    const { file, data } = pending;
    setPending(null);
    try {
      const { parseFile } = await loadWorkbookReader();
      const parsed = parseFile(data, mapping);
      if (parsed.skus.length === 0) {
        notify('error', t('noValidDataFound'));
        return;
      }
      const estimated = showSource({
        name: file.name,
        origin: { kind: 'upload', filename: file.name },
        skus: parsed.skus,
        grouped: parsed.grouped,
        skuParams: parsed.skuParams,
        locks: chosenLocks,
        validation: parsed.validation ?? null,
        run: null,
        bases: {},
      });
      if (parsed.validation && (estimated != null || parsed.validation.spreadProducts > 0)) {
        notify('success', t('validationErrorsRead'), [
          estimated != null ? t('validationPersistence', t.format.number(estimated, 0, 2)) : '',
          parsed.validation.spreadProducts > 0
            ? t('validationSpread', t.format.number(parsed.validation.spreadProducts, 0, 0), t.format.number(parsed.skus.length, 0, 0))
            : '',
        ].filter(Boolean).join(' '));
      }
    } catch (error) {
      failed('fileParseError', error);
    }
  };

  const resetAll = () => {
    clearFileState();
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
    setOpenTabs([]);
    setActiveTab(OVERVIEW);
  };

  // ---------- Runs ----------

  // ---------- The library: the example, saved inputs, saving ----------

  /** The parameters on the page in one text; they are "unsaved" when it differs from what was saved. */
  const signature = useMemo(() => parametersSignature({ skus, defaults, own: ownState }), [skus, defaults, ownState]);
  const dirty = saved !== null && signature !== saved.signature;

  /** Something new replaces what is on the page: ask first if that loses unsaved work. */
  const mayReplace = () => skus.length === 0 || (saved !== null && !dirty) || window.confirm(t('discardUnsaved'));

  /** A file dropped or chosen in the input data popup goes on to the column mapping. */
  const startUpload = (file: File) => { if (mayReplace()) { setLibraryOpen(false); void onFileChosen(file); } };

  /** Load the Operartis example: a complete input to try the module with. */
  const loadTemplate = async () => {
    if (opening || !mayReplace()) return;
    setOpening(true);
    try {
      const page = fromLibraryInput((await openTemplate()).input);
      setLibraryOpen(false);
      showSource({
        name: t('wayTemplate'), origin: page.source, skus: page.skus, grouped: page.grouped, skuParams: {}, locks: {},
        validation: null, run: null, bases: page.bases, defaults: page.defaults, overrides: page.own.overrides,
      });
      notify('success', t('exampleLoaded'));
    } catch (error) {
      failed('templateError', error);
    } finally {
      setOpening(false);
    }
  };

  const downloadTemplateFile = async () => {
    try {
      await downloadTemplate();
    } catch (error) {
      failed('templateError', error);
    }
  };

  /** Open a saved version: its forecasts, its parameters, and the result kept with it. */
  /** Put an opened version on the page: its forecasts, its parameters, and the result kept with it. */
  const showOpened = (opened: OpenedVersion) => {
    const page = fromLibraryInput(opened.input);
    showSource({
      name: opened.saved_input.name, origin: page.source, skus: page.skus, grouped: page.grouped, skuParams: {}, locks: {},
      validation: null, run: null, bases: page.bases, defaults: page.defaults, overrides: page.own.overrides,
      saved: {
        inputId: opened.saved_input.id, versionId: opened.version.id, name: opened.saved_input.name,
        versionNumber: opened.version.version_number,
        signature: parametersSignature({ skus: page.skus, defaults: page.defaults, own: page.own }),
      },
    });
    if (opened.result) {
      const stored = storedResults(opened.result.products);
      setOptimizationResults(stored.results);
      setFailures(stored.failures);
    }
  };

  const openSaved = async (inputId: string, versionId: string) => {
    if (opening || !mayReplace()) return;
    setOpening(true);
    try {
      const opened = await openInputVersion(inputId, versionId);
      setLibraryOpen(false);
      showOpened(opened);
      const missing = opened.report.missing.initial_stock;
      notify(missing ? 'warning' : 'success', t('inputOpened', opened.saved_input.name, opened.version.version_number),
        missing ? t('stockMissingCount', t.format.number(missing, 0, 0)) : undefined);
    } catch (error) {
      failed('openError', error);
    } finally {
      setOpening(false);
    }
  };

  /** Save what is on the page: as the next version of its saved input, or under a new name. */
  const saveInput = async (newName: string | null) => {
    if (saving || skus.length === 0) return;
    setSaving(true);
    try {
      const input = toLibraryInput({ source: inputSource ?? { kind: 'upload', filename }, skus, grouped: forecasts, bases, defaults, own: ownState });
      const answer = newName === null && saved
        ? await saveInputVersion(saved.inputId, input)
        : await createSavedInput(newName || filename || t('inventoryOptimizer'), input, inputSource?.filename ?? filename);
      setSaved({
        inputId: answer.saved_input.id, name: answer.saved_input.name, versionId: answer.version.id,
        versionNumber: answer.version.version_number, signature,
      });
      setSaveDialogOpen(false);
      const missing = answer.report.missing.initial_stock;
      notify(missing ? 'warning' : 'success',
        answer.created ? t('savedAsVersion', answer.saved_input.name, answer.version.version_number) : t('nothingToSave'),
        missing ? t('stockMissingCount', t.format.number(missing, 0, 0)) : undefined);
    } catch (error) {
      failed('saveError', error);
    } finally {
      setSaving(false);
    }
  };

  // ---------- A newer forecast for the saved input ----------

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

  const askForecastUpdate = () => {
    if (!saved) notify('warning', t('saveInputFirst'));
    else if (dirty) notify('warning', t('saveChangesFirst'));
    else setUpdateDialogOpen(true);
  };

  /**
   * Take the forecasts of a run into the saved input as its next version. Every product keeps
   * its parameters; products the run adds have none yet, products it no longer has are left out.
   * Throws on failure, so that the dialog that asked can show it.
   */
  const updateForecast = async (runId: string) => {
    if (!saved || dirty) return;
    if (runId === runInUse) {
      setUpdateDialogOpen(false);
      notify('warning', t('forecastUnchanged'));
      return;
    }
    const answer = await updateForecastFromRun(saved.inputId, runId, saved.versionId);
    setUpdateDialogOpen(false);
    if (!answer.created) {
      notify('warning', t('forecastUnchanged'));
      return;
    }
    showOpened(await openInputVersion(saved.inputId, answer.version.id));
    const { added, dropped, refused, warnings } = answer.changes;
    const missing = answer.report.missing.initial_stock;
    notify(added.length || missing ? 'warning' : 'success', t('forecastUpdated', answer.version.version_number), [
      added.length ? t('productsAdded', t.format.number(added.length, 0, 0)) : '',
      dropped.length ? t('productsDropped', t.format.number(dropped.length, 0, 0)) : '',
      refused.length ? t('forecastRunRefused', t.format.number(refused.length, 0, 0)) : '',
      missing ? t('stockMissingCount', t.format.number(missing, 0, 0)) : '',
      ...warnings,
    ].filter(Boolean).join(' '));
  };

  /** The hint's button: update straight to the newer run it names. */
  const updateToNewer = async () => {
    if (!newerForecast || opening) return;
    if (dirty) { notify('warning', t('saveChangesFirst')); return; }
    setOpening(true);
    try {
      await updateForecast(newerForecast.forecast_run_id);
    } catch (error) {
      failed('updateForecastError', error);
    } finally {
      setOpening(false);
    }
  };

  // ---------- Runs ----------

  const hasStock = useCallback((sku: string) => paramsFor(sku).initialStock != null, [paramsFor]);

  /** What the run button optimizes: the showing product, or the products ticked in the overview. A product without stock cannot run. */
  const runTargets = useMemo(() => {
    if (productTab) return forecasts[productTab] && hasStock(productTab) ? [productTab] : [];
    const ticked = new Set(selected);
    return skus.filter((sku) => ticked.has(sku) && forecasts[sku] && hasStock(sku));
  }, [productTab, selected, skus, forecasts, hasStock]);
  /** Ticked products (or the showing one) that cannot run because no stock is given. */
  const withoutStock = useMemo(() => {
    if (productTab) return hasStock(productTab) ? 0 : 1;
    const ticked = new Set(selected);
    return skus.filter((sku) => ticked.has(sku) && !hasStock(sku)).length;
  }, [productTab, selected, skus, hasStock]);

  /** Optimize the run targets as one batch in the server's queue. Other products keep their results. */
  const runOptimization = async () => {
    const targets = runTargets;
    if (!targets.length || busy) return;
    if (targets.some((sku) => !leadTimeValuesValid(paramsFor(sku).leadTimeConfig))) {
      notify('warning', t('valueListInvalid'));
      return;
    }
    setRunningSkus(targets);
    // A saved version without changes runs on the server from what was saved, and its result is kept with it.
    const version = saved !== null && !dirty ? saved : null;
    try {
      const accepted = version
        ? await optimizeInputVersion(version.inputId, version.versionId, targets, MONTE_CARLO_RUNS)
        : await submitBatch(batchRequest(
          targets.map((sku) => ({ sku, forecast: forecasts[sku], params: paramsFor(sku) })), filename, forecastRun?.id ?? null,
        ));
      batchJob.current = accepted.job_id;
      const outcome = await waitForBatch(accepted, setBatch);
      if (!outcome) {
        notify('warning', t('batchCancelled'));
        return;
      }
      const ran = new Set(targets);
      const others = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([sku]) => !ran.has(sku)));
      setLatestJobId(outcome.jobId);
      setOptimizationResults((current) => ({ ...others(current), ...outcome.results }));
      setSimResults((current) => ({
        ...others(current),
        ...Object.fromEntries(Object.entries(outcome.results)
          .filter(([, result]) => result.timeline)
          .map(([sku, result]) => [sku, { skuId: result.skuId, timeline: result.timeline!, metrics: result.metrics }])),
      }));
      setFailures((current) => ({ ...others(current), ...outcome.failures }));
      if (version) {
        attachVersionResult(version.inputId, version.versionId, outcome.jobId)
          .catch((error) => notify('warning', t('resultNotKept'), error instanceof Error ? error.message : undefined));
      }
      const failedCount = Object.keys(outcome.failures).length;
      if (failedCount) notify('warning', t('productsFailed', t.format.number(failedCount, 0, 0), t.format.number(outcome.totalSkus, 0, 0)));
    } catch (error) {
      failed('optimizationFailed', error);
    } finally {
      batchJob.current = null;
      setBatch(null);
      setRunningSkus([]);
    }
  };

  const cancelRunningBatch = async () => {
    if (!batchJob.current) return;
    try {
      await cancelBatch(batchJob.current);
      setBatch((current) => current && { ...current, status: 'cancel_requested' });
    } catch (error) {
      failed('optimizationFailed', error);
    }
  };

  /** A fresh single run of the showing product with new random demand. */
  const reload = async () => {
    const optimum = productTab ? optimizationResults[productTab] : undefined;
    if (!productTab || !forecasts[productTab] || !optimum) return;
    const sku = productTab;
    setReloading(true);
    try {
      // The run uses the safety factor the optimizer found.
      const result = await simulateTimeline(simulationRequest(sku, forecasts[sku], paramsFor(sku), optimum.optimalSafetyFactor, filename));
      if (result.jobId) setLatestJobId(result.jobId);
      setSimResults((current) => ({ ...current, [sku]: result }));
    } catch (error) {
      failed('reloadFailed', error);
    } finally {
      setReloading(false);
    }
  };

  const exportResults = async () => {
    if (exporting) return;
    if (Object.keys(simResults).length === 0) {
      notify('warning', t('nothingToExport'));
      return;
    }
    setExporting(true);
    try {
      await exportReport(exportRequest({ skus, paramsFor, forecasts, simResults, optimizationResults, sourceJobId: latestJobId, filename, language: lang }));
      notify('success', t('exportSuccess'));
    } catch (error) {
      failed('exportError', error);
    } finally {
      setExporting(false);
    }
  };

  // ---------- What is shown ----------

  const products: OverviewProduct[] = useMemo(() => {
    const running = new Set(runningSkus);
    return skus.map((sku) => {
      // A product that is running again shows no figures from its previous run.
      const row = running.has(sku) ? null : summaryRow(sku, simResults[sku], optimizationResults[sku]);
      const tuned = optimizationResults[sku]?.status === 'tuned';
      const status: ProductStatus = running.has(sku) ? 'running' : failures[sku] ? 'failed' : !hasStock(sku) ? 'incomplete' : !row ? 'notRun' : tuned ? 'optimized' : 'untuned';
      return {
        sku, forecastDays: forecastSpanDays(forecasts[sku] || []), status, row, failure: running.has(sku) ? undefined : failures[sku],
        // "Edited" means: differs from what the file gave. Without file values there is nothing to differ from.
        edited: Object.keys(fileParams).length > 0 && hasOwnValues(sku, sources), spreadBasis: bases[sku],
      };
    });
  }, [skus, forecasts, simResults, optimizationResults, failures, runningSkus, sources, bases, hasStock, fileParams]);
  const summaryRows = products.map((product) => product.row).filter((row): row is SummaryRow => row !== null);
  const hasResults = Object.keys(simResults).length > 0;
  const hasFile = skus.length > 0;
  const environment = environmentLabel();
  const runLabel = productTab ? t('optimizeProduct') : hasFile ? t('optimizeSelected', t.format.number(runTargets.length, 0, 0)) : t('optimize');
  const runDisabled = busy || runTargets.length === 0;
  const runHint = hasFile && runTargets.length === 0 ? t(withoutStock > 0 ? 'stockRequired' : 'selectRequired') : runLabel;
  // Calendar days, not rows: a weekly or monthly forecast covers more days than it has rows.
  const forecastDays = productTab ? forecastSpanDays(forecasts[productTab] || []) : skus.reduce((most, sku) => Math.max(most, forecastSpanDays(forecasts[sku] || [])), 0);

  // The line above the run button: what stands in the way, or how far the work is.
  const missingStock = useMemo(() => skus.filter((sku) => !hasStock(sku)).length, [skus, hasStock]);
  const optimizedCount = skus.filter((sku) => optimizationResults[sku]).length;

  const statusText = batch
    ? batch.status === 'queued'
      ? t('batchQueued', t.format.number(batch.position || 1, 0, 0))
      : batch.status === 'cancel_requested'
        ? t('batchCancelling')
        : batch.total
          ? t('batchProgress', t.format.number(batch.completed, 0, 0), t.format.number(batch.total, 0, 0))
          : t('batchStarting')
    : busy
      ? t('searchingOptimal')
      : null;

  return (
    <>
      <AppShell
        title={t('inventoryOptimizer')}
        labels={{
          expandSidebar: t('expandSidebar'),
          collapseSidebar: t('collapseSidebar'),
          openMenu: t('openMenu'),
          closeMenu: t('closeMenu'),
          footerTitle: t('footerTitle'),
          footerTagline: t('footerTagline'),
        }}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        headerActions={environment && <span className="ops-pill is-good">{t(environment)}</span>}
        sidebar={(
          <Sidebar
            t={t}
            filename={filename}
            productCount={skus.length}
            forecastDays={forecastDays}
            saved={saved && { name: saved.name, versionNumber: saved.versionNumber }}
            dirty={dirty}
            missingStock={missingStock}
            saving={saving}
            onSave={() => (saved ? void saveInput(null) : setSaveDialogOpen(true))}
            onOpenLibrary={() => setLibraryOpen(true)}
            onOpenParameters={() => setParametersOpen(true)}
            busy={busy}
            hasFile={hasFile}
            product={productTab}
            params={productTab ? paramsFor(productTab) : defaults}
            onParamsChange={updateParams}
            fileFields={fileFields}
            reportPersistence={validation?.persistence ?? null}
            lockedFields={lockedFields(hasFile, locks)}
            unlocked={Boolean(productTab && unlocked[productTab])}
            edited={Boolean(productTab && hasOwnValues(productTab, sources))}
            onUnlock={() => productTab && setUnlocked((current) => ({ ...current, [productTab]: true }))}
            onDiscardChanges={discardProductChanges}
          />
        )}
        sidebarFooter={hasFile && (
          <>
            <div className={`inv-run-status is-${busy ? 'running' : missingStock > 0 ? 'warning' : optimizedCount > 0 ? 'ok' : 'idle'}`} role="status" aria-live="polite">
              <i aria-hidden="true" />
              <span>
                {busy ? statusText
                  : missingStock > 0 ? t('withoutStockCount', t.format.number(missingStock, 0, 0))
                    : optimizedCount > 0 ? t('optimizedCount', t.format.number(optimizedCount, 0, 0), t.format.number(skus.length, 0, 0))
                      : t('readyToOptimize')}
              </span>
            </div>
            <button className="inv-run-button" type="button" onClick={runOptimization} disabled={runDisabled} title={runHint}>
              {busy ? <LoaderCircle className="inv-spin" size={16} /> : <Sparkles size={16} />}
              <span>{busy ? t('optimizing') : runLabel}</span>
            </button>
          </>
        )}
        rail={(
          <>
            <button className="ops-rail-button" type="button" onClick={() => setLibraryOpen(true)} disabled={busy} title={t('inputData')} aria-label={t('inputData')}><FolderOpen size={18} /></button>
            <button className="ops-rail-button is-primary" type="button" onClick={runOptimization} disabled={runDisabled} title={runHint} aria-label={runHint}>
              <Search size={18} />
            </button>
          </>
        )}
        belowHeader={(
          <>
            {hasFile && newerForecast && newerForecast.forecast_run_id !== dismissedRun && !busy && (
              <div className="inv-status-bar inv-notice" role="status">
                <RefreshCw size={14} aria-hidden="true" />
                <span className="inv-status-text">
                  {t('newerRunHint', newerForecast.input_filename || t('forecastRunSource'), newerForecast.completed_at ? t.format.dateTime(newerForecast.completed_at) : '')}
                </span>
                <button className="ops-button is-small" type="button" onClick={() => void updateToNewer()} disabled={opening}>{t('updateNow')}</button>
                <button className="ops-icon-button" type="button" onClick={() => setDismissedRun(newerForecast.forecast_run_id)} aria-label={t('close')} title={t('close')}><X size={15} /></button>
              </div>
            )}
            {statusText && (
              <div className="inv-status-bar" role="status">
                <span className="ops-pill is-gold">{t('running')}</span>
                <span className="inv-status-text">{statusText}</span>
                <div className={`inv-progress ${batch?.total && batch.status !== 'queued' ? '' : 'is-indeterminate'}`}>
                  <i style={batch?.total && batch.status !== 'queued' ? { width: `${Math.round((100 * batch.completed) / batch.total)}%` } : undefined} />
                </div>
                {batch && (
                  <button className="ops-button is-quiet is-small" type="button" onClick={cancelRunningBatch} disabled={batch.status === 'cancel_requested'}>{t('batchCancel')}</button>
                )}
              </div>
            )}
            {hasFile && (
              <div className="inv-tab-row">
                <div className="inv-tabs" role="tablist">
                  {skus.length > 1 && (
                    <button type="button" role="tab" aria-selected={activeTab === OVERVIEW} className={activeTab === OVERVIEW ? 'is-active' : ''} onClick={() => setActiveTab(OVERVIEW)}>
                      <LayoutList size={14} /> {t('overview')}
                    </button>
                  )}
                  {openTabs.map((sku) => (
                    <span key={sku} className={`inv-tab ${activeTab === sku ? 'is-active' : ''}`}>
                      <button type="button" role="tab" aria-selected={activeTab === sku} onClick={() => openProduct(sku)} title={sku}>{sku}</button>
                      {skus.length > 1 && <button type="button" className="inv-tab-close" onClick={() => closeTab(sku)} aria-label={`${t('closeTab')}: ${sku}`}><X size={12} /></button>}
                    </span>
                  ))}
                </div>
                <ActionsMenu canExport={hasResults && !busy} exporting={exporting} canReset={!busy} onExport={exportResults} onSaveAs={() => setSaveDialogOpen(true)} onUpdateForecast={askForecastUpdate} onReset={resetAll} t={t} />
              </div>
            )}
            {hasFile && activeTab === OVERVIEW && <KpiBar rows={summaryRows} t={t} />}
          </>
        )}
      >
        {!hasFile ? (
          <EmptyWatermark />
        ) : productTab ? (
          <Suspense fallback={null}>
          <ProductView
            key={productTab}
            t={t}
            dark={dark}
            result={simResults[productTab] || null}
            policy={optimizationResults[productTab] || null}
            running={runningSkus.includes(productTab)}
            failure={failures[productTab]}
            onReload={reload}
            reloading={reloading}
          />
          </Suspense>
        ) : (
          <Overview products={products} selected={selected} onToggle={toggleSelected} onToggleAll={toggleAllSelected} onOpen={openProduct} onFixStock={() => setParametersOpen(true)} t={t} />
        )}
      </AppShell>

      {pending && (
        <MappingDialog
          key={pending.file.name + pending.file.lastModified}
          headers={pending.headers}
          initial={autoMapping(pending.headers, pending.metadata).mapping}
          initialLocks={autoMapping(pending.headers, pending.metadata).locks}
          onConfirm={onMappingConfirmed}
          onClose={() => setPending(null)}
          t={t}
        />
      )}
      {libraryOpen && (
        <InputLibrary
          t={t}
          busy={busy || opening}
          current={saved && { inputId: saved.inputId, versionId: saved.versionId }}
          mayReplace={mayReplace}
          onTemplate={() => void loadTemplate()}
          onDownloadTemplate={() => void downloadTemplateFile()}
          onFile={startUpload}
          onForecastRun={onForecastRunLoaded}
          onOpen={(inputId, versionId) => void openSaved(inputId, versionId)}
          onRenamed={(inputId, name) => {
            if (saved?.inputId !== inputId) return;
            setSaved({ ...saved, name });
            setFilename(name); // the name the page keeps showing if the saved input is deleted later
          }}
          onDeleted={(inputId) => setSaved((current) => (current && current.inputId === inputId ? null : current))}
          onClose={() => setLibraryOpen(false)}
        />
      )}
      {parametersOpen && hasFile && (
        <Modal title={t('parameterTableTitle')} onClose={() => setParametersOpen(false)} closeLabel={t('close')} width={1040}>
          <div className="inv-param-modal">
            <ParameterTable
              rows={parameterRows}
              onChange={changeParameter}
              onOpen={(sku) => { setParametersOpen(false); openProduct(sku); }}
              onDownload={downloadSheet}
              onUpload={uploadSheet}
              working={sheetWorking}
              t={t}
            />
          </div>
        </Modal>
      )}
      {saveDialogOpen && (
        <SaveInputDialog
          suggested={(saved ? `${saved.name} (2)` : (filename || '').replace(/\.[A-Za-z0-9]+$/, '')).slice(0, 120)}
          saving={saving}
          onSave={(name) => void saveInput(name)}
          onClose={() => setSaveDialogOpen(false)}
          t={t}
        />
      )}
      {updateDialogOpen && (
        <ForecastRunDialog
          title="updateForecastTitle"
          intro="updateForecastIntro"
          runInUse={runInUse}
          onLoaded={() => undefined}
          onPick={(run) => updateForecast(run.forecast_run_id)}
          onClose={() => setUpdateDialogOpen(false)}
          t={t}
        />
      )}
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />
      <Toast toast={toast} onClose={() => setToast(null)} closeLabel={t('close')} />
    </>
  );

}
