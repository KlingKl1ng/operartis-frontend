import { useMemo } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Tabs } from '../../../app-shared/look/ui';
import { count, periods } from '../components/words';
import { outlookOf } from '../data/timeline';
import { normalizeForecastType } from '../domain/forecastTypes';
import { fmtNumber, fmtValue, formatEvaluationValue, formatForecastDate, rowContestMetric } from '../domain/format';
import { evaluationMetricValue, formatForecastModelLabel, formatForecastModelList } from '../domain/models';
import { forecastResultFrequency, formatValidationMethod, futureForecastPoints } from '../domain/results';
import { calculatedOf, unitOf } from '../domain/structure';
import type { CalculatedResult, ForecastResult, SourceRatio } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { madeOf } from './Board';
import { changeText } from './figures';
import { ItemAccuracy } from './ItemAccuracy';
import { ItemDrivers } from './ItemDrivers';
import { ItemForecast } from './ItemForecast';
import { sumOf } from './data/GroupColumns';

export type ItemTab = 'forecast' | 'accuracy' | 'drivers' | 'details';

/** One item in full: its forecast, how good it is, what drives it and how it was made. */
export function Item({ t, data, ratios, method, tab, onTab, onBack, previous, next, onOpen, place }: {
  t: Translator; data: ForecastResult; ratios?: SourceRatio[]; method: string | null; tab: ItemTab; onTab: (tab: ItemTab) => void; onBack: () => void; previous: string | null; next: string | null; onOpen: (sku: string) => void; place: string;
}) {
  const drivers = data.drivers?.columns?.length ? data.drivers : null;
  const tabs: Array<{ value: ItemTab; label: string }> = [
    { value: 'forecast', label: t('page.tab_forecast') }, { value: 'accuracy', label: t('page.tab_accuracy') },
    ...(drivers ? [{ value: 'drivers' as const, label: t('drivers.tab') }] : []), { value: 'details', label: t('page.tab_details') },
  ];
  // The Drivers tab only exists for some items; the others then show their forecast.
  const shown = tabs.some((option) => option.value === tab) ? tab : 'forecast';
  const { total, change, average, points } = useMemo(() => outlookOf(normalizeForecastType(data.forecast_type), data), [data]);
  const made = calculatedOf(data);
  const steps = futureForecastPoints(data.forecast_data).length;
  const metric = rowContestMetric(data);
  const validation = data.validation_method || method;
  return (
    <article className="sheet" aria-label={data.sku}>
      <header className="sheet-head">
        <nav aria-label={t('page.items_list')}>
          <button type="button" className="back" onClick={onBack}><ArrowLeft size={18} />{t('page.all_items')}</button>
          <span>{place}</span>
          <button type="button" className="square" disabled={!previous} aria-label={t('page.previous_item')} title={t('page.previous_item')} onClick={() => previous && onOpen(previous)}><ChevronLeft size={20} /></button>
          <button type="button" className="square" disabled={!next} aria-label={t('page.next_item')} title={t('page.next_item')} onClick={() => next && onOpen(next)}><ChevronRight size={20} /></button>
        </nav>
        <h2 className="big" id="item-title" tabIndex={-1}>{data.sku}</h2>
        <p>
          <strong>{made ? madeOf(made, ratios, t) : data.best_ts_model ? formatForecastModelLabel(data.best_ts_model, t) : '—'}</strong>
          {validation && <> · {formatValidationMethod(validation, t)}</>}
          {data.fallback_reason && <button type="button" className="plain is-gold" onClick={() => onTab('details')}>{t('sidebar.model_substitution')}</button>}
        </p>
        <dl className="totals">
          <div><dt>{t(made?.role === 'ratio' ? 'page.next_periods' : average ? 'page.average_next' : 'page.total_next', { horizon: periods(steps, forecastResultFrequency(data), t) })}</dt><dd className="is-gold">{total == null ? '—' : `${fmtValue(total, data.value_decimals, t.numberLocale)}${unitOf(data)}`}{change != null && <small title={t(points ? 'groups.points_note' : 'page.change_note')}>{changeText(change, points, t)}</small>}</dd></div>
          {(['wape', 'mape', 'rmse', 'mae'] as const).map((code) => <div key={code} className={code === metric ? 'is-judge' : undefined}><dt>{code.toUpperCase()}</dt><dd>{formatEvaluationValue(evaluationMetricValue(data, code), code, t.numberLocale)}</dd></div>)}
        </dl>
      </header>
      <Tabs label={t('sidebar.detail_views')} prefix="item" value={shown} options={tabs} onChange={onTab} />
      <div role="tabpanel" id={`item-panel-${shown}`} aria-labelledby={`item-tab-${shown}`} className="sheet-body">
        {shown === 'forecast' && <ItemForecast t={t} data={data} />}
        {shown === 'accuracy' && <ItemAccuracy t={t} data={data} />}
        {shown === 'drivers' && drivers && <ItemDrivers t={t} data={data} drivers={drivers} />}
        {shown === 'details' && (made ? <MadeOf t={t} data={made} ratios={ratios} onOpen={onOpen} /> : <Details t={t} data={data} validation={validation} />)}
      </div>
    </article>
  );
}

/** How a sum or a ratio is calculated, with a way to every line in it. */
function MadeOf({ t, data, ratios, onOpen }: { t: Translator; data: CalculatedResult; ratios?: SourceRatio[]; onOpen: (sku: string) => void }) {
  const n = (value: number) => fmtNumber(value, 0, 6, t.numberLocale);
  const ratio = ratios?.find((item) => item.name === data.ratio);
  const check = data.file_check;
  const name = data.file_line ?? '';
  // A result of a P&L names the rows right in it; other results among them open in turn.
  const parts = (sign: 1 | -1) => (data.parts || []).filter((part) => part.sign === sign).map((part) => part.line);
  const lists: Array<[string, string[]]> = data.role === 'difference' ? [[t('pnl.part_plus'), parts(1)], [t('pnl.part_minus'), parts(-1)]].filter(([, lines]) => lines.length) as Array<[string, string[]]>
    : data.role === 'sum' ? [[t('groups.made_of'), data.parts ? parts(1) : data.lines || []]]
    : data.top_line && data.bottom_line ? [[t('groups.part_top'), [data.top_line]], [t('groups.part_bottom'), [data.bottom_line]]]
    : [[`${t('groups.part_top')}${ratio ? `: ${ratio.top}` : ''}`, data.top || []], [`${t('groups.part_bottom')}${ratio ? `: ${ratio.bottom}` : ''}`, data.bottom || []]];
  return (
    <section className="block" aria-label={t('groups.how')}>
      <h3>{t('groups.how')}</h3>
      <p>{data.role === 'difference' ? t('pnl.how_difference') : data.role === 'sum' ? t('groups.how_sum') : t('groups.how_ratio', { top: ratio?.top ?? sumOf(t, data.top?.length || 0), bottom: ratio?.bottom ?? sumOf(t, data.bottom?.length || 0) })}</p>
      <p className="note">{t('groups.how_range')}</p>
      {check && <p className={`note ${check.different ? 'is-gold' : ''}`}>{check.different ? t('groups.check_off', { name, different: n(check.different), periods: n(check.periods), largest: n(check.largest) }) : t('groups.check_equal', { name, periods: n(check.periods) })}</p>}
      {lists.map(([title, lines]) => (
        <div key={title} className="made-of">
          <h4>{title}</h4>
          <ul>{lines.map((line) => <li key={line}><button type="button" className="plain" onClick={() => onOpen(line)}>{line}</button></li>)}</ul>
        </div>
      ))}
    </section>
  );
}

function Details({ t, data, validation }: { t: Translator; data: ForecastResult; validation: string | null }) {
  const summary = data.validation_summary || {};
  const frequency = forecastResultFrequency(data);
  const steps = futureForecastPoints(data.forecast_data).length;
  const calendar = data.preparation?.operating_calendar;
  const seasonal = data.model_configuration?.seasonal;
  const n = (value: unknown) => (value == null ? '—' : count(value, t));
  const requested = formatForecastModelList(data.requested_models, data.requested_model, t);
  const choice = data.model_choice;
  const fields: Array<[string, string]> = [
    [t('sidebar.models_requested'), requested],
    ...(data.fallback_reason && data.initially_selected_model ? [[t('sidebar.model_initial'), formatForecastModelLabel(data.initially_selected_model, t)] as [string, string]] : []),
    [t('sidebar.model_used'), data.best_ts_model ? formatForecastModelLabel(data.best_ts_model, t) : '—'],
    ...(choice?.applied ? [[t('sidebar.combined_of'), formatForecastModelList(choice.models, null, t)] as [string, string]] : []),
    ...(seasonal ? [[t('sidebar.model_variant'), t(`sidebar.seasonal_${seasonal}` as TextKey)] as [string, string]] : []),
    [t('sidebar.val_method'), formatValidationMethod(validation, t)],
    [t('sidebar.eval_metric'), data.evaluation_metric?.toUpperCase() || '—'],
    [t('sidebar.detected_frequency'), frequency === 'unsupported' ? '—' : t(`sidebar.freq_${frequency}` as TextKey)],
    [t('sidebar.train_h'), n(summary.training_window)],
    [t('sidebar.test_h'), n(summary.validation_period)],
    [t('sidebar.validation_final'), n(data.final_training_periods)],
    [t('sidebar.fc_h'), steps ? count(steps, t) : '—'],
    ...(data.value_domain ? [[t('sidebar.value_domain'), t(data.value_domain === 'signed' ? 'sidebar.value_domain_signed' : 'sidebar.value_domain_nonnegative')] as [string, string]] : []),
    ...(data.upper_limit != null ? [[t('page.upper_limit'), count(data.upper_limit, t)] as [string, string]] : []),
  ];
  return (
    <section className="block" aria-label={t('sidebar.detail_process')}>
      <h3>{t('sidebar.detail_process')}</h3>
      {data.fallback_reason && <p className="note is-gold"><strong>{t('sidebar.model_substitution')}.</strong> {t('sidebar.model_reason')}: {data.fallback_reason}</p>}
      {choice && !choice.applied && choice.reason && <p className="note">{t(`sidebar.combined_kept_${choice.reason}`)}</p>}
      {calendar?.enabled && <p className="note">{t('sidebar.calendar_forecast_note', { count: count(steps, t), end: formatForecastDate(calendar.end, t.numberLocale) })}</p>}
      <dl className="facts">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  );
}
