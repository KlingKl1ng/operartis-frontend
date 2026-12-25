import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { Plot, type PlotLine } from '../components/Plot';
import {
  driverEffectText, driverPlanGaps, driverRangeText, driverScenarioColumns, driverScenarioCsv, driverScenarioForecast, driverScenarioValue, driverSigned, FINE_EFFECT_DIGITS, type DriverEdits,
} from '../domain/drivers';
import { normalizeForecastType, showsAverage } from '../domain/forecastTypes';
import { fmtNumber, formatChartAxis, formatForecastDate } from '../domain/format';
import { formatForecastModelLabel } from '../domain/models';
import { futureForecastPoints } from '../domain/results';
import { forecastDriverType } from '../domain/source';
import type { DriverReport, ForecastResult } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** What the user tried for each result; it survives a change of tab or item, not a new run. */
const scenarios = new WeakMap<ForecastResult, DriverEdits>();

/** What moved the demand, what each driver adds to the forecast, and a what-if. */
export function ItemDrivers({ t, data, drivers }: { t: Translator; data: ForecastResult; drivers: DriverReport }) {
  const notice: TextKey = !drivers.used ? 'drivers.not_used' : drivers.method === 'learned' ? 'drivers.used_learned' : drivers.method === 'cleansed_history' ? 'drivers.used_cleansed' : 'drivers.used_joint';
  const contributions = drivers.contributions || [];
  const parts = Object.keys(contributions[0] || {}).filter((name) => name !== 'date');
  const locale = t.numberLocale;
  const decimals = Math.max(1, data.value_decimals ?? 0);
  const effectDigits = normalizeForecastType(data.forecast_type) === 'sales' ? undefined : FINE_EFFECT_DIGITS;
  return (
    <>
      <section className="block">
        <h3>{t('drivers.effects')}</h3>
        <p className={`note ${drivers.used ? '' : 'is-gold'}`} data-driver-notice={notice.slice(8)}>{t(notice, { model: formatForecastModelLabel(data.best_ts_model, t) })}</p>
        <Figures label={t('drivers.effects')} className="is-wrapping">
          <thead><tr>{(['driver', 'type', 'effect', 'range', 'evidence', 'plan'] as const).map((key) => <th key={key} scope="col">{t(`drivers.${key}`)}</th>)}</tr></thead>
          <tbody>{drivers.columns.map((column) => (
            <tr key={column.name}>
              <th scope="row">{column.name}</th>
              <td>{t(`drivers.type_${forecastDriverType(column.type)}` as TextKey)}</td>
              <td>{driverEffectText(column, t, effectDigits)}</td>
              <td>{driverRangeText(column, t, effectDigits)}</td>
              <td>{column.distinct_from_zero == null || column.status !== 'estimated' ? '—' : t(column.distinct_from_zero ? 'drivers.evidence_clear' : 'drivers.evidence_unclear')}</td>
              <td>{column.planned && column.future_planned?.includes(false)
                ? t('drivers.plan_file_part', { count: column.future_planned.filter(Boolean).length, total: column.future_planned.length })
                : t(column.planned ? 'drivers.plan_file' : `drivers.plan_none_${forecastDriverType(column.type)}` as TextKey)}</td>
            </tr>
          ))}</tbody>
        </Figures>
      </section>
      <WhatIf t={t} data={data} drivers={drivers} />
      {drivers.used && parts.length > 0 && (
        <section className="block">
          <h3>{t('drivers.parts')}</h3>
          <p className="note">{t('drivers.parts_note')}</p>
          <Figures label={t('drivers.parts')}>
            <thead><tr><th scope="col">{t('charts.period')}</th><th scope="col" className="num">{t('drivers.baseline')}</th>{parts.map((name) => <th key={name} scope="col" className="num">{name}</th>)}<th scope="col" className="num">{t('drivers.forecast')}</th></tr></thead>
            <tbody>{contributions.map((part, index) => {
              const base = drivers.baseline?.[index] || 0;
              const value = (name: string) => Number(part[name]) || 0;
              return (
                <tr key={part.date}>
                  <th scope="row">{formatForecastDate(String(part.date).replace(/T00:00:00$/, ''), locale)}</th>
                  <td className="num">{fmtNumber(drivers.baseline?.[index], 1, decimals, locale)}</td>
                  {parts.map((name) => <td key={name} className="num">{Math.abs(value(name)) < 0.5 * 10 ** -decimals ? '—' : driverSigned(value(name), locale, decimals, 1)}</td>)}
                  <td className="num"><strong>{fmtNumber(parts.reduce((sum, name) => sum + value(name), base), 1, decimals, locale)}</strong></td>
                </tr>
              );
            })}</tbody>
          </Figures>
        </section>
      )}
    </>
  );
}

function WhatIf({ t, data, drivers }: { t: Translator; data: ForecastResult; drivers: DriverReport }) {
  const locale = t.numberLocale;
  const decimals = Math.max(1, data.value_decimals ?? 0);
  const least = 0.5 * 10 ** -decimals;
  // A yield does not add up over the months: its what-if is compared by the average.
  const average = useMemo(() => showsAverage(normalizeForecastType(data.forecast_type), data), [data]);
  const forecasts = useMemo(() => futureForecastPoints(data.forecast_data), [data.forecast_data]);
  const columns = useMemo(() => driverScenarioColumns(drivers), [drivers]);
  const [edits, setEditsState] = useState<DriverEdits>(() => scenarios.get(data) || {});
  const shownData = useRef(data);
  useLayoutEffect(() => {
    if (shownData.current === data) return;
    shownData.current = data;
    setEditsState(scenarios.get(data) || {});
  }, [data]);
  const setEdits = (next: DriverEdits) => { scenarios.set(data, next); setEditsState(next); };
  const [bulk, setBulk] = useState({ name: '', percent: '' });
  const rows = useMemo(() => driverScenarioForecast(drivers, forecasts, edits, data.value_domain, { decimals: data.value_decimals, upperLimit: data.upper_limit }), [drivers, forecasts, edits, data.value_domain, data.value_decimals, data.upper_limit]);
  const gaps = useMemo(() => driverPlanGaps(drivers, forecasts.length), [drivers, forecasts.length]);
  const levels = columns.filter((column) => column.type !== 'event');
  const edited = columns.some((column) => forecasts.some((_, index) => driverScenarioValue(column, index, edits).edited));
  const share = average ? 1 / Math.max(1, rows.length) : 1;
  const total = rows.reduce((sum, row) => ({ planned: sum.planned + row.planned * share, scenario: sum.scenario + row.scenario * share }), { planned: 0, scenario: 0 });
  const bulkName = levels.some((column) => column.name === bulk.name) ? bulk.name : levels[0]?.name || '';
  const percent = Number(bulk.percent);
  const bulkReady = bulk.percent !== '' && Number.isFinite(percent);
  const edit = (name: string, index: number, value: string | number) => setEdits({ ...edits, [name]: { ...edits[name], [index]: value } });
  const applyBulk = () => {
    const column = levels.find((item) => item.name === bulkName);
    if (!column || !bulkReady) return;
    setEdits({ ...edits, [column.name]: Object.fromEntries(forecasts.map((_, index) => {
      const planned = column.future[index];
      return [index, planned == null ? '' : String(Number((planned * (1 + percent / 100)).toFixed(4)))];
    })) });
  };
  const download = () => window.OperartisSecurity?.downloadBlob(
    new Blob(['\uFEFF', driverScenarioCsv(columns, rows, edits, { period: t('charts.period'), plan: t('drivers.plan_forecast'), scenario: t('drivers.scenario_forecast'), change: t('drivers.change') })], { type: 'text/csv' }),
    `${String(data.sku).replace(/[^\w.-]+/g, '_')}-what-if.csv`);
  const way = (value: number) => (value > 0 ? 'up' : value < 0 ? 'down' : 'none');
  // The end of the history stands before the forecast, so that a change can be judged.
  const past = useMemo(() => (data.forecast_data || []).filter((point) => point.future_forecast == null).slice(-Math.max(12, forecasts.length)), [data.forecast_data, forecasts.length]);
  const lines = useMemo<PlotLine[]>(() => {
    const blank = past.map(() => null);
    const history = [...past.map((point) => point.actual_history ?? point.prepared_actual ?? null), ...rows.map(() => null)];
    const end = history[past.length - 1] ?? null;
    const drawn = (values: number[]) => (end == null ? [...blank, ...values] : [...blank.slice(1), end, ...values]);
    const plan = rows.map((row) => row.planned);
    const scenario = rows.map((row) => row.scenario);
    return [
      { id: 'history', group: 'history', label: t('charts.history'), values: history, look: 'actual' },
      { id: 'plan', group: 'plan', label: t('drivers.plan_forecast'), values: [...blank, ...plan], drawn: drawn(plan), look: 'plan' },
      { id: 'scenario', group: 'scenario', label: t('drivers.scenario_forecast'), values: [...blank, ...scenario], drawn: drawn(scenario), look: 'forecast' },
    ];
  }, [past, rows, t]);
  const dates = useMemo(() => [...past, ...rows].map((point) => formatForecastDate(point.date, locale)), [past, rows, locale]);
  const difference = total.scenario - total.planned;
  return (
    <section className="block whatif" aria-label={t('drivers.whatif')}>
      <h3>{t('drivers.whatif')}</h3>
      {!columns.length ? <p className="note">{t('drivers.whatif_unavailable')}</p> : (
        <>
          <p className="note">{t('drivers.whatif_note')}{gaps.size > 0 && ` ${t('drivers.no_plan_note')}`}</p>
          <div className="whatif-sum" aria-live="polite">
            <p className="big">{fmtNumber(total.scenario, 0, decimals, locale)}{average && <small> {t('page.average_mark')}</small>}</p>
            <p data-change={way(difference)}>{Math.abs(difference) < least ? t(edited ? 'drivers.scenario_forecast' : 'drivers.plan_forecast') : `${driverSigned(difference, locale, decimals)}${total.planned ? ` (${driverSigned((difference / Math.abs(total.planned)) * 100, locale)} %)` : ''}`}</p>
          </div>
          <Plot t={t} label={t('drivers.whatif')} dates={dates} lines={lines} height={300} format={(value) => fmtNumber(value, 0, decimals, locale)} formatAxis={(value) => formatChartAxis(value, locale)} zones={[{ from: past.length, to: past.length + rows.length - 1, label: t('page.zone_forecast'), look: 'future' }]} />
          <div className="whatif-bar">
            {levels.length > 0 && (
              <div className="bulk">
                <span>{t('drivers.bulk_label')}</span>
                <select aria-label={t('drivers.driver')} value={bulkName} onChange={(event) => setBulk({ ...bulk, name: event.target.value })}>{levels.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}</select>
                <span>{t('drivers.bulk_by')}</span>
                <input type="number" step="any" inputMode="decimal" aria-label="%" value={bulk.percent} onChange={(event) => setBulk({ ...bulk, percent: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') applyBulk(); }} /><span>%</span>
                <button type="button" className="btn line small" disabled={!bulkReady} onClick={applyBulk}>{t('drivers.bulk_apply')}</button>
              </div>
            )}
            <button type="button" className="plain" disabled={!edited} onClick={() => setEdits({})}>{t('drivers.reset')}</button>
            <button type="button" className="plain" onClick={download}>{t('drivers.download')}</button>
          </div>
          <Figures label={t('drivers.whatif')} className="is-entry">
            <thead><tr><th scope="col">{t('charts.period')}</th>{columns.map((column) => <th key={column.name} scope="col" className="num">{column.name}</th>)}<th scope="col" className="num">{t('drivers.plan_forecast')}</th><th scope="col" className="num">{t('drivers.scenario_forecast')}</th><th scope="col" className="num">{t('drivers.change')}</th></tr></thead>
            <tbody>{rows.map((row, index) => (
              <tr key={row.date} data-no-plan={gaps.has(index) || undefined}>
                <th scope="row">{formatForecastDate(row.date, locale)}{gaps.has(index) && <small>{t('drivers.no_plan')}</small>}</th>
                {columns.map((column) => {
                  const cell = driverScenarioValue(column, index, edits);
                  const label = `${column.name} · ${formatForecastDate(row.date, locale)}`;
                  return (
                    <td key={column.name} className="num" data-edited={cell.edited || undefined}>{column.type === 'event'
                      ? <input type="checkbox" className="tickbox" aria-label={label} checked={cell.value === 1} onChange={(event) => edit(column.name, index, event.target.checked ? 1 : 0)} />
                      : <input type="number" step="any" inputMode="decimal" aria-label={label} aria-invalid={!cell.valid || undefined} value={edits[column.name]?.[index] ?? (cell.planned == null ? '' : String(cell.planned))} onChange={(event) => edit(column.name, index, event.target.value)} />}</td>
                  );
                })}
                <td className="num">{fmtNumber(row.planned, 0, decimals, locale)}</td>
                <td className="num"><strong>{fmtNumber(row.scenario, 0, decimals, locale)}</strong></td>
                <td className="num" data-change={way(row.change)}>{Math.abs(row.change) < least ? '—' : driverSigned(row.change, locale, decimals)}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr>
              <th scope="row" colSpan={columns.length + 1}>{t(average ? 'drivers.average' : 'drivers.total')}</th>
              <td className="num">{fmtNumber(total.planned, 0, decimals, locale)}</td><td className="num"><strong>{fmtNumber(total.scenario, 0, decimals, locale)}</strong></td>
              <td className="num" data-change={way(difference)}>{Math.abs(difference) < least ? '—' : driverSigned(difference, locale, decimals)}</td>
            </tr></tfoot>
          </Figures>
        </>
      )}
    </section>
  );
}
