import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileSpreadsheet, X } from 'lucide-react';
import { useQuestion } from '../../components/Questions';
import { Choice, Tabs, useWindow } from '../../../../app-shared/look/ui';
import { useSources } from '../../data/useSources';
import { formatForecastHeader } from '../../domain/format';
import { FORECAST_TYPE_SETTINGS, FORECAST_TYPES } from '../../domain/forecastTypes';
import { FORECAST_TEMPLATE_LABELS } from '../../domain/source';
import type { ColumnMapping, ForecastSource, ForecastType, PreparationRecord } from '../../domain/types';
import { useTranslator, type TextKey, type Translator } from '../../i18n';
import { Calendar, calendarSummary } from './Calendar';
import { DriverColumns } from './DriverColumns';
import { FrequencyChoice, Gaps } from './Gaps';
import { GroupColumns, groupsState } from './GroupColumns';
import { Library } from './Library';
import { Preview } from './Preview';
import { Statement, statementState, wrongResults } from './Statement';
import { Unusual } from './Unusual';

export type DataView = 'custom' | 'saved' | 'template';

/** One step of getting the data ready. It opens by itself when something has to be decided. */
function Step({ title, state, tone, first, children }: { title: string; state?: string; tone?: 'open' | 'done'; first?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(!!first);
  return (
    <details className="step" data-tone={tone} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary><strong>{title}</strong>{state && <span role="status">{state}</span>}</summary>
      <div className="step-body">{children}</div>
    </details>
  );
}

/** Choosing, checking and preparing the data of a forecast. Nothing outside changes until it is confirmed. */
export function DataWindow({ t: page, baseUrl, initial, type: startType, view: startView, file, onClose, onConfirm }: {
  t: Translator; baseUrl: string; initial: ForecastSource | null; type: ForecastType; view: DataView; file: File | null; onClose: () => void; onConfirm: (source: ForecastSource, records: PreparationRecord[]) => void;
}) {
  // The type is part of what is being prepared: the page takes it over with the data.
  const [type, setType] = useState(startType);
  const t = useTranslator(page.lang, type);
  const say = t.dialog;
  const ask = useQuestion();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useWindow(box, onClose);
  const [saved, setSaved] = useState(startView === 'saved');
  const s = useSources({ t, baseUrl, initial, type, setType, startMode: startView === 'template' ? 'template' : 'custom', startFile: file, ask });
  const { source, review, displayReview, mode } = s;
  const view: DataView = saved ? 'saved' : mode;
  const [dropping, setDropping] = useState(false);
  const take = (picked: File | undefined) => { if (picked) { setSaved(false); void s.upload(picked); } };
  const drop = {
    onDragOver: (event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { event.preventDefault(); setDropping(false); take(event.dataTransfer.files[0]); },
  };
  // On a phone the steps and the table stand below each other; a new file starts at the top.
  useEffect(() => { box.current?.querySelector('.data-body')?.scrollTo({ top: 0 }); }, [source?.file, view]);

  const columns: Array<[keyof ColumnMapping, TextKey]> = source?.format === 'vertical'
    ? [['sku', 'mapping.sku_col'], ['date', 'mapping.date_col'], ['value', 'mapping.quantity_col']]
    : [['sku', 'mapping.sku_col'], ['start', 'mapping.start_col'], ['end', 'mapping.end_col']];
  const header = (name: string) => (source?.format === 'horizontal' ? formatForecastHeader(name, t.numberLocale) : name);
  const gaps = !!(review?.missing_count || review?.conflict_count);
  const unusual = !!(review?.unusual_count || review?.set_aside_count);
  const custom = mode === 'custom';
  const id = source ? `${mode}-${source.file.name}-${source.file.lastModified}-${source.versionId ?? ''}` : '';
  // The steps keep what is open while the settings change, and start over with another file.
  const fileKey = useRef({ file: source?.file, key: 0 });
  if (fileKey.current.file !== source?.file) fileKey.current = { file: source?.file, key: fileKey.current.key + 1 };
  const driverStatus = s.driverConfig
    ? `${s.driverConfig.columns.length} of ${s.candidates.length} columns used${s.reviewCurrent && review?.drivers ? ` · Planned periods: ${review.drivers.planned_periods}` : ''}`
    : s.planRows > 0 ? `${s.planRows} rows without a quantity may be plans` : null;

  return createPortal(
    <div className="layer is-full">
      <div ref={box} className={`data ${dropping ? 'is-dropping' : ''}`} role="dialog" aria-modal="true" aria-label={t('page.data_title')} {...drop}>
        <header className="data-head">
          <h2 className="big">{t('page.data_title')}</h2>
          <Tabs<DataView> label={t('mapping.source_title')} prefix="data" value={view} onChange={(next) => { setSaved(next === 'saved'); if (next !== 'saved') s.setMode(next); }} options={[{ value: 'custom', label: t('page.data_own') }, { value: 'saved', label: t('page.data_saved') }, { value: 'template', label: t('page.data_sample') }]} />
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <input ref={field} type="file" accept=".xlsx,.csv" hidden aria-label={t('mapping.choose_file')} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; take(picked); }} />

        <div className="data-body" role="tabpanel" id={`data-panel-${view}`} aria-labelledby={`data-tab-${view}`}>
          {saved ? <Library t={t} baseUrl={baseUrl} onOpen={async (dataset, version) => { await s.openVersion(dataset, version); setSaved(false); }} /> : (
            <div className={`data-cols ${source ? '' : 'is-single'}`}>
              <div className="steps">
                <div className="data-type"><Choice<ForecastType> label={t('page.type_question')} value={type} disabled={s.saving} onChange={setType} options={FORECAST_TYPES.map((value) => ({ value, label: t(`page.type_${value}`) }))} /></div>
                {custom ? (
                  source || s.loading ? (
                    <div className="data-file">
                      <FileSpreadsheet size={22} aria-hidden="true" />
                      <p><strong>{source?.file.name || '…'}</strong></p>
                      <button type="button" className="plain" disabled={s.loading || s.saving} onClick={() => field.current?.click()}>{t('page.other_file')}</button>
                      <button type="button" className="square" disabled={s.saving} aria-label={say('Remove uploaded file')} title={say('Remove uploaded file')} onClick={() => { s.removeFile(); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.dropzone')?.focus()); }}><X size={18} /></button>
                    </div>
                  ) : (
                    <button type="button" className="dropzone" onClick={() => field.current?.click()}><strong className="big">{t('mapping.upload_prompt')}</strong><span>{t('mapping.upload_formats')}</span></button>
                  )
                ) : (
                  <fieldset className="samples">
                    <legend>{t('mapping.template_format')}</legend>
                    {FORECAST_TYPE_SETTINGS[type].templates.map((sample) => (
                      <div key={sample.id} className={sample.id === s.template ? 'is-open' : undefined}>
                        <label><input type="radio" name="sample" checked={sample.id === s.template} onChange={() => s.setTemplate(sample.id)} />{t(FORECAST_TEMPLATE_LABELS[sample.id])}</label>
                        <a className="square" href={`/assets/templates/${sample.file}`} download={sample.file} aria-label={`${t('mapping.download')}: ${t(FORECAST_TEMPLATE_LABELS[sample.id])}`} title={t('mapping.download')}><Download size={18} /></a>
                      </div>
                    ))}
                    <p className="note">{t('mapping.template_note')}{source?.template === 'drivers' && ` ${t('mapping.template_drivers_note')}`}</p>
                  </fieldset>
                )}
                {s.loading && <p className="note" role="status">{t('mapping.loading')}</p>}
                {s.error && <p className="note is-wrong" role="alert">{say(s.error)}</p>}
                {dropping && <p className="note is-gold" role="status">{t('page.drop_here')}</p>}

                {source && !s.loading && (
                  <div key={fileKey.current.key}>
                    {!review && !s.reviewError && <p className="note" role="status">{say('Scanning quantities and calendar…')}</p>}
                    <Step title={t('page.step_columns')} state={columns.every(([key]) => source.mapping[key]) ? columns.map(([key]) => header(source.mapping[key] || '')).join(' · ') : t('page.step_check')} tone={columns.every(([key]) => source.mapping[key]) ? 'done' : 'open'} first={custom}>
                      <div className="fields">
                        {columns.map(([key, label]) => (
                          <label key={key} className="field"><span>{t(label)}</span>
                            <select value={source.mapping[key] || ''} disabled={!custom} onChange={(event) => s.map(key, event.target.value)}>
                              <option value="">{t('mapping.select_column')}</option>
                              {source.headers.map((name, index) => <option key={index} value={name}>{header(name)}</option>)}
                            </select>
                          </label>
                        ))}
                      </div>
                    </Step>
                    {(custom || gaps) && (
                      <Step title={say('Frequency')} state={source.preparation?.frequency || s.detectedFrequency ? say((source.preparation?.frequency || s.detectedFrequency)!.replace('_', ' ')) : say(s.reviewError ? 'Not detected' : 'Detecting…')} tone={s.reviewError ? 'open' : 'done'} first={custom}>
                        <FrequencyChoice t={t} chosen={source.preparation?.frequency} detected={s.detectedFrequency} failed={!!s.reviewError} update={s.prepare} />
                      </Step>
                    )}
                    {source.format === 'vertical' && s.candidates.length > 0 && (
                      <Step title={say('Drivers')} state={driverStatus ? say(driverStatus) : t('mapping.drivers_optional')} tone={s.planRows > 0 ? 'open' : undefined} first={s.planRows > 0}>
                        <DriverColumns t={t} source={source} candidates={s.candidates} read={s.reviewCurrent ? review?.drivers : null} change={s.setDrivers} />
                      </Step>
                    )}
                    {review && (type === 'finance' || s.statement) && (
                      // A file that looks like a P&L is asked about, so the step opens for it.
                      <Step key={s.statementFound || s.subtotals.length ? 'found' : 'plain'} title={t('pnl.step')} state={statementState(t, s)} tone={s.statementOpen || s.openSubtotals || wrongResults(s).length ? 'open' : s.structureUsed ? 'done' : undefined} first={s.statementOpen || s.openSubtotals > 0 || !!source.structureSheet?.unknown.length}>
                        <Statement t={t} s={s} />
                      </Step>
                    )}
                    {review && type !== 'finance' && !s.statement && (
                      // Rows that are totals already count twice in a total, so the step opens for them.
                      <Step key={s.subtotals.length ? 'found' : 'plain'} title={t('groups.step')} state={groupsState(t, s.structureUsed, s.openSubtotals, review.structure)} tone={s.openSubtotals ? 'open' : s.structureUsed ? 'done' : undefined} first={s.openSubtotals > 0}>
                        <GroupColumns t={t} s={s} />
                      </Step>
                    )}
                    {gaps && displayReview && (
                      <Step title={say('Missing data')} state={say(s.handling.summary)} tone={s.handling.tone === 'success' ? 'done' : 'open'} first={!s.info.valid}>
                        <Gaps t={t} review={displayReview} handling={s.handling} locked={s.handlingLocked} waiting={!s.reviewCurrent || !!s.reviewError} failed={!!s.reviewError} update={s.prepare} emptyIsNothing={FORECAST_TYPE_SETTINGS[type].emptyIsNothing} />
                      </Step>
                    )}
                    {unusual && displayReview && (
                      <Step title={say('Unusual values')} state={say(`${review?.unusual_count || 0} found · ${review?.set_aside_count || 0} set aside`)}>
                        <Unusual t={t} review={displayReview} update={s.prepareUnusual} />
                      </Step>
                    )}
                    {s.calendarVisible && (
                      <Step title={say('Operating calendar')} state={calendarSummary(t, source.preparation?.operating_calendar, s.calendarDirty)} tone={s.calendarDirty || review?.conflict_count ? 'open' : source.preparation?.operating_calendar?.enabled ? 'done' : undefined}>
                        <Calendar key={id.replace(/-[^-]*$/, '')} t={t} baseUrl={baseUrl} calendar={source.preparation?.operating_calendar} resolutions={source.preparation?.calendar_sales_resolutions || review?.policy?.calendar_sales_resolutions || {}} frequency={source.preparation?.frequency ?? null} review={review} update={s.prepare} onDirty={s.setCalendarDirty} />
                      </Step>
                    )}
                    {custom && (
                      <Step title={say('Save & download')} state={say('Keep a private version or export prepared data')}>
                        <label className="field"><span>{say('Save dataset as')}</span><input disabled={!!source.datasetId} title={source.datasetId ? say('Rename this dataset in My datasets') : undefined} maxLength={120} placeholder={say('Dataset name (optional)')} value={s.datasetName} onChange={(event) => s.setDatasetName(event.target.value)} /></label>
                        <div className="acts">
                          <button type="button" className="btn line small" disabled={!s.info.valid || s.calendarDirty || s.saving} onClick={s.save}>{say(source.datasetId ? 'Save new version' : 'Save to My datasets')}</button>
                          <button type="button" className="plain" disabled={!s.info.valid || s.calendarDirty} onClick={s.downloadPrepared}>{say('Download prepared data')}</button>
                        </div>
                        {s.saveMessage && <p className="note" role="status">{say(s.saveMessage)}</p>}
                      </Step>
                    )}
                  </div>
                )}
              </div>
              {source && !s.loading && <Preview t={t} s={s} />}
            </div>
          )}
        </div>

        <footer className="data-foot">
          <p role={s.reviewError && !saved ? 'alert' : 'status'} className={s.blocker && !saved ? 'is-wrong' : undefined}>{saved ? say('Private files and version history') : s.blocker || t('mapping.confirm_hint')}</p>
          <button type="button" className="btn line" onClick={onClose}>{t('mapping.cancel')}</button>
          <button type="button" className="btn dark" disabled={saved || !s.canUse} onClick={() => { if (s.canUse) { const next = s.ready(); onConfirm(next.source, next.records); } }}>{t('page.use_data')}</button>
        </footer>
      </div>
    </div>, document.body);
}
