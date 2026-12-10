import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, FolderOpen, History, LayoutList, LoaderCircle, RefreshCw, Save, SlidersHorizontal, Sparkles, Table2, X } from 'lucide-react';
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
import { HelpPanel } from './components/HelpPanel';
import type { HelpTopic } from './i18n/help';
import { ForecastRunDialog } from './components/ForecastRunDialog';
import { InputLibrary, SaveInputDialog } from './components/InputLibrary';
import { MappingDialog } from './components/MappingDialog';
import { KpiBar, Overview, shownProducts, type OverviewProduct, type OverviewSort, type ProductStatus, type SortKey } from './components/Overview';
import { ParameterTable, type ParameterChange, type ParameterRow } from './components/ParameterTable';
import { LeadTimeEditor, Sidebar, type OriginField, type ParameterFormProps } from './components/Sidebar';
import { OpenOrdersEditor } from './components/OpenOrders';
import { fromLibraryInput, parametersSignature, storedResults, toLibraryInput, type LibrarySource, type OpenedVersion } from './domain/library';
import { DEFAULT_PARAMS, fileGivenFields, hasOwnValues, leadTimeValuesValid, lockedFields, MONTE_CARLO_RUNS, resolveSkuParams } from './domain/params';
import { batchRequest, exportRequest, simulationRequest } from './domain/requests';
import { newerRun, readForecastRun, type ForecastRun, type ForecastRunSummary, type SpreadBasis } from './domain/forecastRun';
import { applySheet, applyToTicked, fixedLeadTime, ownParams, setOwn, sheetRequest, sidebarValues, type OwnKey, type OwnState } from './domain/parameterSheet';
import { decisionDate, forecastSpanDays } from './domain/forecastSpan';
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

/** The values behind each group of the parameter form: what makes it a product's own, and what giving it up removes. */
const ORIGIN_KEYS: Record<OriginField, Array<OwnKey | 'errorPersistence'>> = {
  policy: ['policy'],
  initialStock: ['initialStock'],
  moq: ['moqValue'],
  orderQuantity: ['orderQuantity'],
  leadTime: ['leadTimeConfig'],
  reviewPeriod: ['reviewPeriod'],
  orderInterval: ['orderInterval'],
  errorPersistence: ['errorPersistence'],
  serviceLevel: ['serviceLevel', 'serviceMeasure'],
};

/** The saved input the page shows, and the parameters as they were saved. */
interface SavedState {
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
  // The popup with the planning parameters of every product in one table, and the product it was opened for, if any.
  const [parametersOpen, setParametersOpen] = useState(false);
  const [parametersFor, setParametersFor] = useState<string | null>(null);
  /** The parameters as they were when the table was opened: what Cancel goes back to. */
  const parametersBefore = useRef<ParametersBefore | null>(null);
  /** Open the parameter table; from a product's page, with that product's row marked. */
  const openParameters = () => {
    parametersBefore.current = { defaults, overrides, fileParams, unlocked, signature };
    setParametersFor(productTab);
    setParametersOpen(true);
  };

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
  // The per-product values as the source brought them: what "discard my changes" goes back to.
  const [loaded, setLoaded] = useState<OwnState>({ overrides: {}, file: {} });
  // Products whose file values the user unlocked for editing.
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  // Products ticked in the overview: the ones the next run from there optimizes.
  const [selected, setSelected] = useState<string[]>([]);
  /** The overview shows only the products that do not reach their target. */
  const [belowTargetOnly, setBelowTargetOnly] = useState(false);

  // Results: the optimizer's figures per product, and one simulated run each for the day-by-day chart.
  const [simResults, setSimResults] = useState<Record<string, SimResult>>({});
  const [optimizationResults, setOptimizationResults] = useState<Record<string, OptimizationResult>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});
  /** Per product with a result: the parameters that result was made with, to tell when they have changed since. */
  const [ranWith, setRanWith] = useState<Record<string, string>>({});
  /** The lead-time editor opened from the parameter table: for one product, or (sku null) for the default. */
  const [leadTimeFor, setLeadTimeFor] = useState<{ sku: string | null } | null>(null);
  /** The open orders being edited: a product's, or (sku null) the default's. `fresh` counts the times they were set back to the default. */
  const [openOrdersFor, setOpenOrdersFor] = useState<{ sku: string | null; fresh: number } | null>(null);
  const editOpenOrders = (sku: string | null) => setOpenOrdersFor({ sku, fresh: 0 });
  // The setting whose explanation the help panel shows; null: the panel is closed.
  const [helpTopic, setHelpTopic] = useState<HelpTopic | null>(null);
  const [latestJobId, setLatestJobId] = useState<string | null>(null);

  // Work in progress.
  const [runningSkus, setRunningSkus] = useState<string[]>([]);
  const [reloading, setReloading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sheetWorking, setSheetWorking] = useState(false);
  const [batch, setBatch] = useState<BatchProgress | null>(null);
  const batchJob = useRef<string | null>(null);
  const busy = runningSkus.length > 0;

  // What the main area shows: the overview, or the page of one product.
  const [activeTab, setActiveTab] = useState<string>(OVERVIEW);
  /** The order of the overview table; the product page steps through the products in it. */
  const [sort, setSort] = useState<OverviewSort | null>(null);
  const sortBy = (key: SortKey) => setSort((current) => (current?.key === key ? { key, ascending: !current.ascending } : { key, ascending: true }));
  /** The product whose page is showing; null on the overview. The sidebar and the run button act on it. */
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

  /** A change of parameters: for one product (its popup), otherwise for all products (the sidebar). */
  const updateParams = (sku: string | null, patch: Partial<Params>) => {
    // An emptied stock box of a product takes its own figure away; the one for all products applies again.
    if (sku && 'initialStock' in patch && patch.initialStock === null) {
      takeOwnState(setOwn(ownState, sku, 'initialStock', null), []);
      return;
    }
    if (sku) setOverrides((current) => ({ ...current, [sku]: { ...current[sku], ...patch } }));
    else setDefaults((current) => ({ ...current, ...patch }));
  };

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
    let next = ownState;
    ORIGIN_KEYS[field].forEach((key) => {
      if (key === 'errorPersistence') {
        const { [key]: _dropped, ...rest } = next.overrides[sku] || {};
        next = { ...next, overrides: { ...next.overrides, [sku]: rest } };
      } else {
        next = setOwn(next, sku, key, null);
      }
    });
    takeOwnState(next, []);
  };

  // ---------- Parameters per product: the table and the Excel sheet ----------

  const ownState: OwnState = useMemo(() => ({ overrides, file: fileParams }), [overrides, fileParams]);

  /** The parameter form as the sidebar shows it: for one product, or (null) for all. */
  const parameterForm = (sku: string | null, fields: ParameterFormProps['fields'] = 'all'): ParameterFormProps => {
    const own = sku ? ownParams(sku, ownState) : {};
    return {
      t,
      product: sku,
      fields,
      params: sku ? paramsFor(sku) : defaults,
      onParamsChange: (patch) => updateParams(sku, patch),
      // Where every product has a stock figure of its own, the empty box for all products says so.
      stockPlaceholder: !sku && skus.length > 1 && missingStock === 0 ? t('perProductShort') : undefined,
      onEditOpenOrders: sku ? () => editOpenOrders(sku) : undefined,
      onHelp: setHelpTopic,
      fileFields,
      reportPersistence: validation?.persistence ?? null,
      lockedFields: lockedFields(hasFile, locks),
      unlocked: Boolean(sku && unlocked[sku]),
      edited: Boolean(sku && changedSinceLoad(sku)),
      onUnlock: () => sku && setUnlocked((current) => ({ ...current, [sku]: true })),
      onDiscardChanges: () => sku && discardProductChanges(sku),
      // Origin marks only where there are values for all products to inherit from.
      origin: sku && skus.length > 1
        ? { own: (field) => ORIGIN_KEYS[field].some((key) => own[key] !== undefined), onReset: (field) => resetProductValue(sku, field) }
        : undefined,
    };
  };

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

  /** A change in the table's first row: a default, for the products without a value of their own. */
  const changeSharedParameter = (change: ParameterChange) => {
    if (change.key === 'leadTimeDays') {
      if (change.value !== null) updateParams(null, { leadTimeConfig: fixedLeadTime(change.value, defaults.leadTimeConfig) });
    } else if (change.key === 'initialStock') {
      updateParams(null, { initialStock: change.value });
    } else if (change.key === 'serviceMeasure') {
      // The same setting as the measure toggle in the sidebar.
      if (change.value !== null) updateParams(null, { serviceMeasure: change.value });
    } else if (change.key === 'orderQuantity') {
      // Emptied: no fixed quantity, so the order interval sets it.
      updateParams(null, { orderQuantity: change.value ?? 0 });
    } else if (change.value !== null) {
      updateParams(null, { [change.key]: change.value });
    }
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
      const read = await readParameterSheet(file, skus, defaults.policy);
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

  const parameterRows: ParameterRow[] = skus.map((sku) => ({ sku, own: ownParams(sku, ownState), shared: defaults, edited: changedSinceLoad(sku) }));

  const openProduct = (sku: string) => {
    setActiveTab(sku);
    setMobileOpen(false);
  };

  const toggleSelected = (sku: string) => setSelected((current) => (current.includes(sku) ? current.filter((item) => item !== sku) : [...current, sku]));
  /** The header tick of the table: ticks the products it shows, or unticks them when all of them are ticked. */
  const toggleAllSelected = (shown: string[]) => setSelected((current) => {
    const ticked = new Set(current);
    return shown.every((sku) => ticked.has(sku)) ? current.filter((sku) => !shown.includes(sku)) : [...current, ...shown.filter((sku) => !ticked.has(sku))];
  });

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
    // A table still open shows the products of the previous file.
    setParametersOpen(false);
    parametersBefore.current = null;
    setOverrides({});
    setUnlocked({});
    setSimResults({});
    setOptimizationResults({});
    setFailures({});
    setRanWith({});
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
    // A source with a single product has no overview; its page is all there is.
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
      loaded.errorPaths > 0 ? t('forecastRunPaths', t.format.number(loaded.errorPaths, 0, 0)) : '',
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
      // The kept result was made with the parameters of this version, which are the ones now on the page.
      const kept = { defaults: page.defaults, overrides: page.own.overrides, file: {} };
      setRanWith(Object.fromEntries(Object.keys(stored.results).map((sku) => [sku, JSON.stringify(resolveSkuParams(sku, kept))])));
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
      // What is saved is what a product's changes are discarded back to from now on.
      setLoaded(ownState);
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

  // ---------- Cancel and Save of the parameter table ----------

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
  const leaveParameters = () => {
    if (sheetWorking || (parametersChanged && !window.confirm(t('discardUnsaved')))) return false;
    cancelParameters();
    return true;
  };

  /**
   * Keep what was changed in the table. A saved input gets it as its next version; one
   * that was never saved keeps it on the page until Save in the sidebar gives it a name.
   */
  const saveParameters = () => {
    parametersBefore.current = null;
    setParametersOpen(false);
    if (parametersChanged && saved && !busy && !saving) void saveInput(null);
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

  /** Optimize the run targets (or the given products) as one batch in the server's queue. Other products keep their results. */
  const runOptimization = async (only?: string[]) => {
    const targets = only ?? runTargets;
    if (!targets.length || busy) return;
    const madeWith = Object.fromEntries(targets.map((sku) => [sku, JSON.stringify(paramsFor(sku))]));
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
          .map(([sku, result]) => [sku, { skuId: result.skuId, timeline: result.timeline!, metrics: result.metrics, policy: result.policy }])),
      }));
      setFailures((current) => ({ ...others(current), ...outcome.failures }));
      setRanWith((current) => ({ ...others(current), ...Object.fromEntries(Object.keys(outcome.results).map((sku) => [sku, madeWith[sku]])) }));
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
      const params = paramsFor(sku);
      const result = await simulateTimeline(simulationRequest(sku, forecasts[sku], params, optimum.optimalSafetyFactor, filename, {
        forecastRunId: inputSource?.kind === 'forecast_run' ? inputSource.forecast_run_id : null,
        exportSha256: inputSource?.kind === 'forecast_run' ? inputSource.export_sha256 : null,
        demandModel: optimum.demandModel,
      }));
      if (result.jobId) setLatestJobId(result.jobId);
      setSimResults((current) => ({ ...current, [sku]: { ...result, policy: params.policy } }));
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
      const row = running.has(sku) ? null : summaryRow(sku, optimizationResults[sku]);
      const tuned = optimizationResults[sku]?.status === 'tuned';
      // The parameters were changed after this result was made: it no longer belongs to what the page shows.
      const outdated = row !== null && ranWith[sku] !== undefined && ranWith[sku] !== JSON.stringify(paramsFor(sku));
      const status: ProductStatus = running.has(sku) ? 'running' : failures[sku] ? 'failed' : !hasStock(sku) ? 'incomplete' : !row ? 'notRun' : tuned ? 'optimized' : 'untuned';
      const params = paramsFor(sku);
      return {
        sku, forecastDays: forecastSpanDays(forecasts[sku] || []), status, row, outdated, failure: running.has(sku) ? undefined : failures[sku],
        preset: { target: params.serviceLevel, measure: params.serviceMeasure, policy: params.policy, orderQuantity: params.orderQuantity > 0 ? params.orderQuantity : null },
        // "Edited" means: differs from what the file gave. Without file values there is nothing to differ from.
        edited: Object.keys(fileParams).length > 0 && hasOwnValues(sku, sources), spreadBasis: bases[sku],
      };
    });
  }, [skus, forecasts, simResults, optimizationResults, failures, runningSkus, sources, bases, hasStock, fileParams, ranWith, paramsFor]);
  /** Products whose result was made with other parameters than the ones now set; they can run again if they have stock. */
  const outdatedSkus = useMemo(() => products.filter((product) => product.outdated && hasStock(product.sku)).map((product) => product.sku), [products, hasStock]);
  // On a product's page only that product counts; on the overview all of them.
  const outdatedHere = productTab ? outdatedSkus.filter((sku) => sku === productTab) : outdatedSkus;
  /** On a product's page the sidebar is that product's form; on the overview it acts on the ticked products. */
  const sidebarProduct = productTab;
  const ticked = useMemo(() => skus.filter((sku) => selected.includes(sku)), [skus, selected]);
  const sidebarForm = (): ParameterFormProps => {
    const count = (value: number) => t.format.number(value, 0, 0);
    if (sidebarProduct) {
      // With a single product the form holds all its values; with more, the settings, said to be its own.
      const form = parameterForm(sidebarProduct, skus.length === 1 ? 'all' : 'policy');
      return skus.length > 1 ? { ...form, scope: t('appliesToProduct', sidebarProduct) } : form;
    }
    const form = parameterForm(null, 'policy');
    if (skus.length <= 1) return form;
    const shown = sidebarValues(ticked.map(paramsFor), defaults);
    return {
      ...form,
      params: shown.params,
      mixed: shown.mixed,
      disabled: ticked.length === 0,
      scope: ticked.length === 0 ? t('appliesToNone')
        : ticked.length === skus.length ? t('appliesToAll', count(skus.length))
          : t('appliesToSome', count(ticked.length), count(skus.length)),
      onParamsChange: (patch) => {
        const next = applyToTicked(ownState, defaults, skus, ticked, patch);
        takeOwnState(next.state, []);
        setDefaults(next.defaults);
      },
    };
  };
  const summaryRows = products.map((product) => product.row).filter((row): row is SummaryRow => row !== null);
  // The filter ends by itself once no product is below its target any more.
  const belowTargetShown = belowTargetOnly && summaryRows.some((row) => !row.reached);
  const shown = useMemo(() => shownProducts(products, sort, belowTargetShown), [products, sort, belowTargetShown]);
  // The product page steps through the table's list; a product that is not in it (the filter leaves it out) steps through all of them.
  const walk = useMemo(() => {
    const inList = productTab != null && shown.some((product) => product.sku === productTab);
    const list = inList ? shown : shownProducts(products, sort, false);
    return { skus: list.map((product) => product.sku), filtered: inList && belowTargetShown };
  }, [shown, products, sort, productTab, belowTargetShown]);
  const walkIndex = productTab ? walk.skus.indexOf(productTab) : -1;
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
            onOpenParameters={() => openParameters()}
            busy={busy}
            hasFile={hasFile}
            form={sidebarForm()}
          />
        )}
        sidebarFooter={hasFile && (
          <>
            <div className={`inv-run-status is-${busy ? 'running' : missingStock > 0 || outdatedHere.length > 0 ? 'warning' : optimizedCount > 0 ? 'ok' : 'idle'}`} role="status" aria-live="polite">
              <i aria-hidden="true" />
              <span>
                {busy ? statusText
                  : missingStock > 0 ? t('withoutStockCount', t.format.number(missingStock, 0, 0))
                    : outdatedHere.length > 0 ? t('outdatedCount', t.format.number(outdatedHere.length, 0, 0))
                    : optimizedCount > 0 ? t('optimizedCount', t.format.number(optimizedCount, 0, 0), t.format.number(skus.length, 0, 0))
                      : t('readyToOptimize')}
              </span>
            </div>
            <button className={`inv-run-button ${outdatedHere.length > 0 && !busy ? 'is-attention' : ''}`} type="button" onClick={() => void runOptimization()} disabled={runDisabled} title={runHint}>
              {busy ? <LoaderCircle className="inv-spin" size={16} /> : <Sparkles size={16} />}
              <span>{busy ? t('optimizing') : runLabel}</span>
            </button>
          </>
        )}
        rail={(
          // The collapsed sidebar: the source card's three buttons, a way back to the settings, and Optimize at the bottom, as in the full sidebar.
          <>
            <button className="ops-rail-button" type="button" onClick={() => setLibraryOpen(true)} disabled={busy} title={t('inputData')} aria-label={t('inputData')}><FolderOpen size={18} /></button>
            {hasFile && (
              <>
                <button className="ops-rail-button" type="button" onClick={() => openParameters()} title={t('parameterTableTitle')} aria-label={t('parameterTableTitle')}><Table2 size={18} /></button>
                {(() => {
                  const upToDate = saved !== null && !dirty;
                  const label = upToDate ? t('save') : `${t('save')} · ${t(saved ? 'unsavedChanges' : 'notSaved')}`;
                  return (
                    <button className="ops-rail-button" type="button" onClick={() => (saved ? void saveInput(null) : setSaveDialogOpen(true))} disabled={busy || saving || upToDate} title={label} aria-label={label}><Save size={18} /></button>
                  );
                })()}
                <span className="inv-rail-sep" aria-hidden="true" />
                {/* Policy and parameters need the sidebar's width: this opens it. */}
                <button className="ops-rail-button" type="button" onClick={() => setCollapsed(false)} title={t('showSettings')} aria-label={t('showSettings')}><SlidersHorizontal size={18} /></button>
                <button className={`ops-rail-button is-primary inv-rail-run ${outdatedHere.length > 0 && !busy ? 'is-attention' : ''}`} type="button" onClick={() => void runOptimization()} disabled={runDisabled} title={busy ? t('optimizing') : runHint} aria-label={busy ? t('optimizing') : runHint}>
                  {busy ? <LoaderCircle className="inv-spin" size={18} /> : <Sparkles size={18} />}
                </button>
              </>
            )}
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
            {hasFile && outdatedHere.length > 0 && !busy && (
              <div className="inv-status-bar inv-notice" role="status">
                <History size={14} aria-hidden="true" />
                <span className="inv-status-text">
                  {productTab ? t('outdatedProductHint') : t('outdatedHint', t.format.number(outdatedHere.length, 0, 0))}
                </span>
                <button className="ops-button is-small" type="button" onClick={() => void runOptimization(outdatedHere)}>{t('optimizeAgain')}</button>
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
                {/* Where the page is: the overview, or one product of it, with steps to the previous and the next one in the table's order. */}
                <nav className="inv-crumbs" aria-label={t('overview')}>
                  {skus.length > 1 && (productTab ? (
                    <button type="button" className="inv-crumb" onClick={() => setActiveTab(OVERVIEW)} aria-label={t('overview')} title={t('overview')}><LayoutList size={14} /> <span className="inv-crumb-label">{t('overview')}</span></button>
                  ) : (
                    <span className="inv-crumb is-active" aria-current="page"><LayoutList size={14} /> {t('overview')}</span>
                  ))}
                  {productTab && skus.length > 1 && (
                    <>
                      <ChevronRight className="inv-crumb-sep" size={14} aria-hidden="true" />
                      <select className="inv-crumb is-active inv-crumb-select" value={productTab} onChange={(event) => openProduct(event.target.value)} aria-label={t('chooseProduct')} title={t('chooseProduct')}>
                        {walk.skus.map((sku) => <option key={sku} value={sku}>{sku}</option>)}
                      </select>
                      <span className="inv-walk">
                        <button type="button" disabled={walkIndex <= 0} onClick={() => openProduct(walk.skus[walkIndex - 1])} aria-label={t('previousProduct')} title={t('previousProduct')}><ChevronLeft size={16} /></button>
                        <span className="inv-walk-count">
                          {t.format.number(walkIndex + 1, 0, 0)} / {t.format.number(walk.skus.length, 0, 0)}
                          {walk.filtered && <span className="inv-walk-note"> · {t('targetMissed')}</span>}
                        </span>
                        <button type="button" disabled={walkIndex >= walk.skus.length - 1} onClick={() => openProduct(walk.skus[walkIndex + 1])} aria-label={t('nextProduct')} title={t('nextProduct')}><ChevronRight size={16} /></button>
                      </span>
                    </>
                  )}
                  {productTab && skus.length === 1 && <span className="inv-crumb is-active" aria-current="page">{productTab}</span>}
                </nav>
                <ActionsMenu canExport={hasResults && !busy} exporting={exporting} canReset={!busy} onExport={exportResults} onSaveAs={saved ? () => setSaveDialogOpen(true) : null} onUpdateForecast={askForecastUpdate} onReset={resetAll} t={t} />
              </div>
            )}
            {hasFile && activeTab === OVERVIEW && <KpiBar rows={summaryRows} filtered={belowTargetShown} onFilter={() => setBelowTargetOnly(!belowTargetShown)} t={t} />}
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
          <Overview all={products} products={shown} sort={sort} onSort={sortBy} selected={selected} onToggle={toggleSelected} onToggleAll={toggleAllSelected} filtered={belowTargetShown} onClearFilter={() => setBelowTargetOnly(false)} onOpen={openProduct} onFixStock={() => openParameters()} t={t} />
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
        <Modal
          title={t('parameterTableTitle')}
          onClose={() => { if (!leadTimeFor && !openOrdersFor && !helpTopic) leaveParameters(); }}
          closeLabel={t('close')}
          width={defaults.policy === 'rsq' || skus.some((sku) => paramsFor(sku).policy === 'rsq') ? 1580 : 1480}
          footer={(
            <>
              {parametersChanged && (
                <div className="inv-run-status is-warning inv-param-status" role="status"><i aria-hidden="true" /><span>{t('unsavedChanges')}</span></div>
              )}
              <button className="inv-dialog-button" type="button" onClick={cancelParameters} disabled={sheetWorking}>{t('cancel')}</button>
              <button className="inv-dialog-button is-primary" type="button" onClick={saveParameters} disabled={sheetWorking}>
                <Save size={15} aria-hidden="true" /> {t('saveChanges')}
              </button>
            </>
          )}
        >
          <div className="inv-param-modal">
            <ParameterTable
              rows={parameterRows}
              shared={defaults}
              onSharedChange={changeSharedParameter}
              onEditLeadTime={(sku) => setLeadTimeFor({ sku })}
              onEditOpenOrders={editOpenOrders}
              onChange={changeParameter}
              onDiscard={discardProductChanges}
              onHelp={setHelpTopic}
              highlight={parametersFor}
              reportPersistence={validation?.persistence ?? null}
              onOpen={(sku) => { if (leaveParameters()) openProduct(sku); }}
              onDownload={downloadSheet}
              onUpload={uploadSheet}
              working={sheetWorking}
              t={t}
            />
          </div>
        </Modal>
      )}
      {leadTimeFor && (() => {
        // One editor for every lead time of the table: the default's, or a product's own.
        const { sku } = leadTimeFor;
        const hasOwn = sku !== null && ownParams(sku, ownState).leadTimeConfig !== undefined;
        return (
          <Modal
            title={sku === null ? t('defaultLeadTime') : t('leadTimeOf', sku)}
            onClose={() => setLeadTimeFor(null)}
            closeLabel={t('close')}
            width={380}
            footer={(
              <>
                {hasOwn && (
                  <button className="inv-dialog-button" type="button" onClick={() => sku !== null && resetProductValue(sku, 'leadTime')}>{t('useDefaultValue')}</button>
                )}
                <button className="inv-dialog-button is-primary" type="button" onClick={() => setLeadTimeFor(null)}><Check size={15} aria-hidden="true" /> {t('done')}</button>
              </>
            )}
          >
            <div className="inv-product-params" key={sku ?? ''}>
              <p className="inv-hint">{t(sku === null ? 'defaultLeadTimeHint' : hasOwn ? 'leadTimeOwnHint' : 'leadTimeInheritedHint')}</p>
              <LeadTimeEditor
                config={sku === null ? defaults.leadTimeConfig : paramsFor(sku).leadTimeConfig}
                lock={undefined}
                t={t}
                // As with a number typed into the table: the product gets a value of its own.
                onChange={(leadTimeConfig) => (sku === null ? updateParams(null, { leadTimeConfig }) : takeOwnState(setOwn(ownState, sku, 'leadTimeConfig', leadTimeConfig), [sku]))}
              />
            </div>
          </Modal>
        );
      })()}
      {openOrdersFor && (() => {
        // As with the lead times: one editor for the default's orders and for a product's own.
        const { sku, fresh } = openOrdersFor;
        const hasOwn = sku !== null && ownParams(sku, ownState).openOrders !== undefined;
        // With a default in place, a product's empty list is its own: none, whatever the default says.
        const hasDefault = defaults.openOrders.length > 0;
        const decided = (sku === null ? skus : [sku]).map((id) => decisionDate(forecasts[id] || [])).filter((date): date is string => date !== null).sort();
        return (
          <Modal
            title={sku === null ? t('defaultOpenOrders') : t('openOrdersOf', sku)}
            onClose={() => setOpenOrdersFor(null)}
            closeLabel={t('close')}
            width={420}
            footer={(
              <>
                {hasOwn && hasDefault && (
                  <button className="inv-dialog-button" type="button" onClick={() => { takeOwnState(setOwn(ownState, sku, 'openOrders', null), [sku]); setOpenOrdersFor({ sku, fresh: fresh + 1 }); }}>{t('useDefaultValue')}</button>
                )}
                <button className="inv-dialog-button is-primary" type="button" onClick={() => setOpenOrdersFor(null)}><Check size={15} aria-hidden="true" /> {t('done')}</button>
              </>
            )}
          >
            <div className="inv-product-params" key={`${sku ?? ''}:${fresh}`}>
              <p className="inv-hint">{t('openOrdersHint')}</p>
              {(sku === null || hasDefault) && <p className="inv-hint">{t(sku === null ? 'defaultOpenOrdersHint' : hasOwn ? 'openOrdersOwnHint' : 'openOrdersInheritedHint')}</p>}
              <OpenOrdersEditor
                orders={sku === null ? defaults.openOrders : paramsFor(sku).openOrders}
                decisionDate={decided[0] ?? null}
                t={t}
                onChange={(orders) => (sku === null
                  ? updateParams(null, { openOrders: orders })
                  : takeOwnState(setOwn(ownState, sku, 'openOrders', orders.length || hasDefault ? orders : null), [sku]))}
              />
            </div>
          </Modal>
        );
      })()}
      {helpTopic && <HelpPanel topic={helpTopic} onTopic={setHelpTopic} onClose={() => setHelpTopic(null)} t={t} />}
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
