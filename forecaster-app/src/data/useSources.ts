// The data window's work: reading a file, having the server check it, and saving or opening datasets.
import { useEffect, useMemo, useRef, useState } from 'react';
import { read } from 'xlsx';
import type { Translator } from '../i18n';
import { formatCalendarMessage } from '../domain/format';
import { missingHandlingStatus, preparedPreviewCsv } from '../domain/preview';
import { historiesOf } from './useForecaster';
import { changedPreparation, deriveReview, frequencyChangeDisablesCalendar, reviewSignatures, sourceAnalysis, type ReviewState } from '../domain/review';
import { DEFAULT_FORECAST_TYPE, FORECAST_TYPE_SETTINGS, normalizeForecastType, rateLimitsOf, templateOf } from '../domain/forecastTypes';
import { arranged, costsAre, namedSuggestion, lineRow, periodsOfYear, rowsWithNewResult, suggestedRatios, withCosts } from '../domain/statement';
import { groupColumns, knownSubtotals, linesOfSource, NO_STRUCTURE, structureConfig, suggestedMeasure } from '../domain/structure';
import {
  datasetRequest, forecastDriverCandidates, forecastDriverConfig, forecastTemplateDrivers, forecastTemplateFormat, forecastUnreadPlanRows, preparationMapping, readForecastUpload,
} from '../domain/source';
import type { ColumnMapping, DataFormat, ForecastSource, ForecastType, Preparation, PreparationMapping, PreparationRecord, SourceDrivers, SourceRatio, SourceStructure, StatementRow, TemplateId } from '../domain/types';

export type SourceMode = 'custom' | 'template';
type Draft = ForecastSource;

/** A saved dataset, one of its versions, and what the server answers about them. */
export interface Dataset { id: string; name: string; filename: string }
export interface DatasetVersion {
  id: string;
  created_at: string;
  item_count: number;
  missing_count: number;
  settings: PreparationMapping & { preparation: Preparation };
  forecasts: Array<{ id: string; status: string }>;
}
export interface DatasetDetail extends Dataset { versions: DatasetVersion[] }

const words = (error: unknown) => (error instanceof Error ? error.message : String(error || ''));

export function useSources({ t, baseUrl, initial, type, setType, startMode, startFile, ask }: {
  t: Translator; baseUrl: string; initial: ForecastSource | null; type: ForecastType; setType: (type: ForecastType) => void; startMode: SourceMode; startFile: File | null; ask: (text: string) => Promise<boolean>;
}) {
  const [mode, setMode] = useState<SourceMode>(startMode);
  const [layout, setTemplate] = useState<TemplateId | null>(initial?.mode === 'template' ? initial.template || initial.format : null);
  // A layout this type has no sample for falls back to the first sample it has.
  const template = templateOf(type, layout).id;
  const keyOf = (at: SourceMode, of: ForecastType, which: TemplateId) => (at === 'template' ? `template-${of}-${which}` : 'custom');
  const [sources, setSources] = useState<Record<string, Draft | null>>(() => (initial ? { [keyOf(initial.mode || 'custom', initial.forecastType || DEFAULT_FORECAST_TYPE, initial.template || initial.format)]: initial } : {}));
  const key = keyOf(mode, type, template);
  // The type goes with the file: a finance file is also looked at as a P&L.
  const stored = sources[key] ?? null;
  const source = useMemo(() => stored && { ...stored, forecastType: type }, [stored, type]);
  const [reading, setReading] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [reviewState, setReviewState] = useState<ReviewState | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [calendarDirty, setCalendarDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [datasetName, setDatasetName] = useState('');
  // Raised when another file is chosen: a slower earlier one must not replace it.
  const generation = useRef(0);
  useEffect(() => () => { generation.current += 1; }, []);

  const { mappingSignature, signature } = useMemo(() => reviewSignatures(source), [source]);
  const derived = deriveReview(source, reviewState, reviewError);
  const { review, reviewCurrent, info, detectedFrequency } = derived;
  const loading = reading === key;

  const calendarFrequency = source?.preparation?.frequency ?? detectedFrequency;
  const calendarOn = !!source?.preparation?.operating_calendar?.enabled;
  const calendarVisible = mode === 'custom' && (calendarFrequency ? ['daily', 'business_daily'].includes(calendarFrequency) : calendarOn);

  useEffect(() => { setCalendarDirty(false); }, [source?.file]);
  useEffect(() => { if (!calendarVisible) setCalendarDirty(false); }, [calendarVisible]);
  useEffect(() => { setReviewError(''); }, [source?.file, mappingSignature]);

  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    // An existing error stays in place until a successful check replaces it, so the window does not jump on every click.
    const form = new FormData();
    form.append('file', source.file);
    form.append('mapping', JSON.stringify(preparationMapping(source)));
    form.append('preparation', JSON.stringify(source.preparation || {}));
    datasetRequest(baseUrl, '/data/preview', { method: 'POST', body: form, signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        setReviewState({ file: source.file, mappingSignature, signature, frequencySelection: source.preparation?.frequency ?? null, data });
        setReviewError('');
      })
      .catch((error) => { if (!controller.signal.aborted) setReviewError(words(error)); });
    return () => controller.abort();
  }, [source?.file, signature, baseUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (patch: Partial<Draft>) => setSources((all) => (all[key] ? { ...all, [key]: { ...all[key]!, versionId: null, ...patch } } : all));

  const prepare = async (patch: Partial<Preparation>) => {
    const stopsCalendar = frequencyChangeDisablesCalendar(patch);
    if (stopsCalendar && calendarOn && !(await ask(t.dialog('Changing the frequency turns the operating calendar off and discards its conflict decisions. Continue?')))) return;
    if (stopsCalendar) setCalendarDirty(false);
    setSources((all) => {
      const current = all[key];
      return current ? { ...all, [key]: { ...current, versionId: null, preparation: changedPreparation(current.preparation, review?.policy, patch) } } : all;
    });
  };
  // A decision about an unusual value changes nothing about the gaps, so a confirmed handling stays confirmed.
  const prepareUnusual = (patch: Partial<Preparation>) => prepare({ ...patch, frequency_confirmed: !!(source?.preparation?.frequency_confirmed ?? review?.policy?.frequency_confirmed) });
  useEffect(() => {
    const policy = source?.preparation;
    // An opened version can carry a calendar and a frequency that do not go together.
    if (policy?.operating_calendar?.enabled && policy.frequency && !['daily', 'business_daily'].includes(policy.frequency)) void prepare({ operating_calendar: { ...policy.operating_calendar, enabled: false } });
  }, [source?.file, source?.preparation?.frequency, calendarOn]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Another column: the review starts over, and a driver that becomes the item, date or quantity column stops being one. */
  const map = (column: keyof ColumnMapping, header: string) => {
    if (!source) return;
    // Totals and ratios name lines, so with another column of lines they start over.
    change({ ...(column === 'sku' ? { structure: undefined } : {}), preparation: undefined, mapping: { ...source.mapping, [column]: header }, drivers: source.drivers && { ...source.drivers, columns: source.drivers.columns.filter((item) => item.header !== header) } });
  };
  const setDrivers = (drivers: SourceDrivers) => change({ drivers });

  const readFile = async (file: File, format?: DataFormat): Promise<Draft> => {
    window.OperartisSecurity?.validateUploadFile(file, { allowedExtensions: ['.xlsx', '.csv'] });
    const workbook = read(await file.arrayBuffer(), { type: 'array', cellDates: false, cellNF: true, raw: true });
    window.OperartisSecurity?.validateWorkbook(workbook);
    const data = readForecastUpload(workbook, format);
    if (!data.headers.length || !data.rows.length) throw new Error(t('mapping.empty_file'));
    return { file, ...data };
  };

  useEffect(() => {
    if (mode !== 'template' || sources[key]) return;
    const controller = new AbortController();
    setReading(key);
    setErrors((all) => ({ ...all, [key]: null }));
    (async () => {
      try {
        const name = templateOf(type, template).file;
        const response = await fetch(`/assets/templates/${name}`, { signal: controller.signal });
        if (!response.ok) throw new Error(t('mapping.template_error'));
        const file = new File([await response.blob()], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const draft = await readFile(file, forecastTemplateFormat(template));
        draft.template = template;
        if (template === 'drivers') draft.drivers = forecastTemplateDrivers(draft);
        draft.structure = templateOf(type, template).structure ?? draft.structure;
        if (!controller.signal.aborted) setSources((all) => ({ ...all, [key]: draft }));
      } catch (error) {
        if (!controller.signal.aborted) setErrors((all) => ({ ...all, [key]: words(error) || t('mapping.template_error') }));
      } finally {
        if (!controller.signal.aborted) setReading((at) => (at === key ? null : at));
      }
    })();
    return () => controller.abort();
  }, [mode, type, template]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (file: File) => {
    const mine = ++generation.current;
    setMode('custom');
    setReading('custom');
    setErrors((all) => ({ ...all, custom: null }));
    setDatasetName('');
    setSaveMessage('');
    setSources((all) => ({ ...all, custom: null }));
    try {
      const draft = await readFile(file);
      if (mine !== generation.current) return;
      setSources((all) => ({ ...all, custom: draft }));
      // Who describes a P&L in the file means finance.
      if (draft.structure?.statement) setType('finance');
    } catch (error) {
      if (mine === generation.current) setErrors((all) => ({ ...all, custom: words(error) || t('mapping.read_error') }));
    } finally {
      if (mine === generation.current) setReading((at) => (at === 'custom' ? null : at));
    }
  };
  const started = useRef(false);
  useEffect(() => {
    if (!startFile || started.current) return;
    started.current = true;
    void upload(startFile);
  }, [startFile]); // eslint-disable-line react-hooks/exhaustive-deps

  const removeFile = () => {
    generation.current += 1;
    setSources((all) => ({ ...all, custom: null }));
    setErrors((all) => ({ ...all, custom: null }));
    setReading(null);
    setReviewState(null);
    setReviewError('');
    setDatasetName('');
    setSaveMessage('');
  };

  // --- Saved datasets ---
  // The type is saved with the columns. It is no part of the check of the data: another type changes nothing about them.
  const savedMapping = () => JSON.stringify({ ...preparationMapping(source!), forecast_type: type });
  const readyPreparation = (): Preparation => ({ ...(review?.policy || source?.preparation), frequency: source?.preparation?.frequency ?? null });
  const save = async () => {
    if (!source) return;
    setSaving(true);
    setSaveMessage('');
    try {
      let response: Response;
      if (source.datasetId) {
        response = await datasetRequest(baseUrl, `/datasets/${source.datasetId}/versions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mapping: JSON.parse(savedMapping()), preparation: readyPreparation() }) });
      } else {
        const form = new FormData();
        form.append('file', source.file);
        form.append('name', datasetName.trim() || source.file.name);
        form.append('mapping', savedMapping());
        form.append('preparation', JSON.stringify(readyPreparation()));
        response = await datasetRequest(baseUrl, '/datasets', { method: 'POST', body: form });
      }
      const saved = await response.json();
      // What changed while saving is not in the saved version, so it is not marked as that version.
      setSources((all) => {
        const current = all[key];
        if (!current || current.file !== source.file || reviewSignatures({ ...current, forecastType: type }).signature !== signature) return all;
        return { ...all, [key]: { ...current, datasetId: saved.id, versionId: saved.version.id, preparation: { ...saved.version.settings.preparation, frequency: source.preparation?.frequency ?? null } } };
      });
      setSaveMessage('Saved to your private library.');
    } catch (error) { setSaveMessage(words(error)); } finally { setSaving(false); }
  };
  const openVersion = async (dataset: Dataset, version: DatasetVersion) => {
    const response = await datasetRequest(baseUrl, `/datasets/${dataset.id}/versions/${version.id}/original`);
    const config = version.settings;
    const draft = await readFile(new File([await response.blob()], dataset.filename), config.data_format);
    const header = (index: number | undefined) => draft.headers[index as number];
    draft.mapping = draft.format === 'vertical'
      ? { sku: header(config.sku_col_idx), date: header(config.date_col_idx), value: header(config.quantity_col_idx) }
      : { sku: header(config.sku_col_idx), start: header(config.start_col_idx), end: header(config.end_col_idx) };
    if (config.drivers) draft.drivers = { scale: config.drivers.scale, columns: config.drivers.columns.map((item) => ({ header: header(item.column), type: item.type, ...(item.direction ? { direction: item.direction } : {}) })) };
    // As it was saved, also where the file describes something else.
    draft.structure = config.structure;
    generation.current += 1;
    setReading(null);
    setErrors((all) => ({ ...all, custom: null }));
    setSources((all) => ({ ...all, custom: { ...draft, preparation: config.preparation, datasetId: dataset.id, versionId: version.id } }));
    setType(normalizeForecastType(config.forecast_type));
    setDatasetName(dataset.name);
    setSaveMessage('');
    setMode('custom');
  };
  const downloadPrepared = () => {
    if (!review || !source) return;
    window.OperartisSecurity?.downloadBlob(new Blob(['\uFEFF', preparedPreviewCsv(review)], { type: 'text/csv' }), `${source.file.name.replace(/\.[^.]+$/, '')}-prepared.csv`);
  };

  // --- Drivers ---
  const candidates = useMemo(() => forecastDriverCandidates(source), [source?.rows, source?.format, mappingSignature]); // eslint-disable-line react-hooks/exhaustive-deps
  const driverConfig = forecastDriverConfig(source);
  const planRows = useMemo(() => (driverConfig ? 0 : forecastUnreadPlanRows(source, candidates)), [!driverConfig, candidates]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Groups ---
  const columns = useMemo(() => groupColumns(source), [source?.rows, source?.format, mappingSignature, source?.drivers]); // eslint-disable-line react-hooks/exhaustive-deps
  const structure = source?.structure ?? NO_STRUCTURE;
  const structureUsed = structureConfig(source);
  const setStructure = (patch: Partial<SourceStructure>) => change({ structure: { ...structure, ...patch } });
  /** Values of a column whose lines are all a share of a whole: a yield is never added to a yield. */
  const sharesOf = (header: string) => {
    const rates = rateLimitsOf(historiesOf(review?.records || []));
    const column = columns.find((item) => item.header === header);
    return (column?.values || []).filter((value) => [...column!.of].every(([line, own]) => own !== value || rates.has(line)));
  };
  const addSame = (header: string) => setStructure({ measure: header, add_up: true, apart: sharesOf(header), ratios: [], groups: structure.groups.filter((name) => name !== header) });
  /** The first group switches the adding on, as far as the type of the data allows a guess. */
  const setGroups = (groups: string[]) => {
    const measure = structure.measure && !groups.includes(structure.measure) ? structure.measure : null;
    const patch: Partial<SourceStructure> = { groups, measure, ...(structure.measure && !measure ? { add_up: false, apart: [], ratios: [] } : {}) };
    if (!structure.groups.length && groups.length && !structure.add_up && !structure.measure) {
      const same = suggestedMeasure(columns, groups);
      if (same) Object.assign(patch, { measure: same, add_up: true, apart: sharesOf(same), ratios: [] });
      else if (FORECAST_TYPE_SETTINGS[type].addsUp) patch.add_up = true;
    }
    setStructure(patch);
  };
  const subtotals = knownSubtotals(review?.subtotals, source?.structure);
  // --- A P&L ---
  const inFile = useMemo(() => linesOfSource(source), [source?.rows, source?.mapping.sku]); // eslint-disable-line react-hooks/exhaustive-deps
  const histories = useMemo(() => historiesOf(review?.records || []), [review?.records]);
  const statement = structure.statement ?? null;
  const found = type === 'finance' ? review?.statement ?? null : null;
  /** The file looks like a P&L, and the user has not said yet whether it is one. */
  const statementOpen = !!found && !stored?.structure;
  const foundRows = useMemo(() => (found ? namedSuggestion(found, { gross_profit: t('pnl.gross_profit'), operating_result: t('pnl.operating_result') }) : []), [found, t]);
  const costs = found?.costs ?? [];
  const lastPeriods = periodsOfYear(review?.frequency, review?.period_count ?? 0);
  const setRows = (rows: StatementRow[], ratios: SourceRatio[] = structure.ratios, yearStart = statement?.year_start ?? 1) => (
    change({ structure: { ...NO_STRUCTURE, ratios, statement: { rows: arranged(rows, inFile), year_start: yearStart } } })
  );
  const takeStatement = () => setRows(foundRows, suggestedRatios(foundRows, histories, lastPeriods, (result, revenue) => t('pnl.margin', { result, revenue })));
  /** A P&L to be put together by hand, where the figures of the file show none. */
  const startStatement = () => { if (found) takeStatement(); else setRows(rowsWithNewResult([...inFile].map(lineRow), t('pnl.operating_result')), []); };
  const noStatement = () => change({ structure: NO_STRUCTURE });
  /** How the file writes its costs; undefined where no row is known to be one. */
  const statementCosts = { are: statement && costs.length ? costsAre(statement.rows, costs) : undefined, set: (are: 'positive' | 'negative') => setRows(withCosts(statement?.rows ?? [], costs, are)) };

  // The results of a P&L are sums of other rows too: they are asked about once, as a P&L.
  const openSubtotals = statement || statementOpen ? 0 : subtotals.filter((item) => !Object.hasOwn(structure.subtotals, item.line)).length;

  const handling = missingHandlingStatus(review, reviewCurrent, reviewError);
  const error = errors[key] || '';
  /** What keeps the data from being used, in the words of its step. */
  const unmapped = !!source && (source.format === 'vertical' ? ['sku', 'date', 'value'] as const : ['sku', 'start', 'end'] as const).some((column) => !source.mapping[column]);
  const blocker = !source || loading ? ''
    : unmapped ? `${t('page.step_columns')}: ${t('mapping.select_column')}`
    : reviewError ? t.dialog(formatCalendarMessage(reviewError, t.numberLocale))
    : calendarDirty ? `${t.dialog('Operating calendar')}: ${t.dialog('Unapplied changes')}`
    : review?.conflict_count ? `${t.dialog('Operating calendar')}: ${t.dialog('Resolve calendar conflicts first')}`
    : review && !info.valid ? `${t.dialog('Missing data')}: ${t.dialog(handling.summary)}` : '';
  const canUse = !!source && !loading && info.valid && !calendarDirty && !saving && !error;
  const ready = (): { source: ForecastSource; records: PreparationRecord[] } => ({
    source: { ...source!, preparation: readyPreparation(), analysis: sourceAnalysis(source!, derived), mode, forecastType: type },
    records: review?.records || [],
  });

  return {
    mode, setMode, template, setTemplate, source, loading, error, upload, removeFile, map, setDrivers, prepare, prepareUnusual,
    ...derived, reviewError, handling, calendarVisible, calendarDirty, setCalendarDirty, candidates, driverConfig, planRows,
    columns, structure, structureUsed, setStructure, setGroups, addSame, subtotals, openSubtotals,
    inFile, histories, statement, statementFound: !!found, statementOpen, foundRows, lastPeriods, setRows, takeStatement, startStatement, noStatement, statementCosts,
    save, saving, saveMessage, datasetName, setDatasetName, openVersion, downloadPrepared, unmapped, blocker, canUse, ready,
  };
}
export type Sources = ReturnType<typeof useSources>;
