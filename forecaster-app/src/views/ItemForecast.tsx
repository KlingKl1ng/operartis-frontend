import { useEffect, useMemo, useState } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { Lens, Plot, type PlotBand, type PlotLine, type PlotMiss, type PlotZone } from '../components/Plot';
import { whole, type Value } from '../../../app-shared/look/scale';
import { fmtNumber, formatChartAxis, formatForecastDate } from '../domain/format';
import { alignedValidationData, preparedActualChartData, segmentedValidationForecastData, withForecastBands } from '../domain/replay';
import { forecastCalendarStatus, forecastItemCalendar, futureForecastPoints } from '../domain/results';
import { unitOf } from '../domain/structure';
import type { ForecastResult } from '../domain/types';
import type { Translator } from '../i18n';

const from = (values: Value[], actual: Value[]): Value[] => {
  const start = values.findIndex((value) => value != null);
  return start > 0 && actual[start - 1] != null ? values.map((value, index) => (index === start - 1 ? actual[start - 1] : value)) : values;
};

/** All lines of a result on one time line. */
export function chartOf(data: ForecastResult, t: Translator) {
  const points = withForecastBands(preparedActualChartData(data.forecast_data || []));
  const aligned = alignedValidationData(data) || [];
  const segments = segmentedValidationForecastData(aligned);
  const actual = points.map((point) => point.actual_history ?? null);
  const future = points.map((point) => point.future_forecast ?? null);
  const testedFrom = aligned.findIndex((point) => point.val_forecast != null);
  const lines: PlotLine[] = [
    { id: 'actual', group: 'actual', label: t('charts.history'), labelAt: (index) => (points[index]?.prepared_actual_keys?.length ? t('charts.estimation') : null), values: actual, look: 'actual' },
  ];
  const misses: PlotMiss[] = [];
  const fitted = aligned.map((point) => point.fitted ?? null);
  const finalFit = points.map((point) => point.final_fit ?? null);
  if (fitted.some((value) => value != null)) lines.push({ id: 'fitted', group: 'fitted', label: t('charts.fitted'), values: fitted, look: 'fit' });
  if (finalFit.some((value) => value != null)) lines.push({ id: 'final_fit', group: 'final_fit', label: t('charts.final_fit'), values: finalFit, look: 'fit' });
  for (const { key } of segments.series) {
    const values = segments.data.map((point) => ((point as unknown as Record<string, Value>)[key] ?? null));
    lines.push({ id: key, group: 'tested', label: t('charts.val_fc'), values, drawn: from(values, actual), look: 'tested' });
    misses.push({ group: 'tested', first: actual.map((value, index) => (values[index] == null ? null : value)), second: values });
  }
  lines.push({ id: 'forecast', group: 'forecast', label: t('charts.future_fc'), values: future, drawn: from(future, actual), look: 'forecast' });
  const aside = points.map((point) => point.set_aside_actual ?? null);
  if (aside.some((value) => value != null)) lines.push({ id: 'aside', group: 'aside', label: t('charts.set_aside'), values: aside, look: 'aside' });
  const bands: PlotBand[] = points.some((point) => point.band_80) ? [
    { id: 'band_80', group: 'bands', label: t('charts.band_80'), values: points.map((point) => point.band_80 ?? null), look: 'wide' },
    { id: 'band_50', group: 'bands', label: t('charts.band_50'), values: points.map((point) => point.band_50 ?? null), look: 'narrow' },
  ] : [];
  const firstFuture = future.findIndex((value) => value != null);
  const pastEnd = firstFuture < 0 ? points.length - 1 : firstFuture - 1;
  // The test part of the history: where the evaluations looked, also between two of them.
  const testStart = aligned.findIndex((point) => Object.hasOwn(point, 'actual_test'));
  const zones: PlotZone[] = [];
  if (testStart > 0) zones.push({ from: 0, to: testStart - 1, label: t('page.zone_history'), look: 'train' });
  if (testStart >= 0) zones.push({ from: testStart, to: pastEnd, label: t('page.zone_test'), look: 'test' });
  if (firstFuture >= 0) zones.push({ from: firstFuture, to: points.length - 1, label: t('page.zone_forecast'), look: 'future' });
  return { dates: points.map((point) => formatForecastDate(point.date, t.numberLocale)), raw: points.map((point) => point.date), actual, future, lines, bands, misses, zones, tested: testedFrom >= 0 };
}

/** Switches the lines of the chart on and off; it is also their legend. */
export function Legend({ t, entries, hidden, onToggle }: { t: Translator; entries: Array<{ group: string; look: string; label: string }>; hidden: ReadonlySet<string>; onToggle: (group: string) => void }) {
  return (
    <div className="legend" role="group" aria-label={t('page.show')}>
      {entries.map((entry) => <button key={entry.group} type="button" aria-pressed={!hidden.has(entry.group)} onClick={() => onToggle(entry.group)}><i className={`key is-${entry.look}`} aria-hidden="true" />{entry.label}</button>)}
    </div>
  );
}

const hiddenAtFirst = new Set(['fitted', 'final_fit']);

export function ItemForecast({ t, data }: { t: Translator; data: ForecastResult }) {
  const chart = useMemo(() => chartOf(data, t), [data, t]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(hiddenAtFirst);
  const length = chart.dates.length;
  const line = chart.raw.join('|');
  const [shown, setShown] = useState(() => whole(length));
  // The part shown stays while results of the same dates arrive, and starts over on another time line.
  useEffect(() => { setShown(whole(length)); }, [line]); // eslint-disable-line react-hooks/exhaustive-deps
  const view = shown.end < length ? shown : whole(length);
  const toggle = (group: string) => setHidden((current) => { const next = new Set(current); if (!next.delete(group)) next.add(group); return next; });
  const has = (group: string) => chart.lines.some((entry) => entry.group === group);
  const entries = [
    { group: 'actual', look: 'actual', label: t('charts.history') },
    ...(has('tested') ? [{ group: 'tested', look: 'miss', label: t('charts.val_fc') }] : []),
    { group: 'forecast', look: 'forecast', label: t('charts.future_fc') },
    ...(chart.bands.length ? [{ group: 'bands', look: 'wide', label: `${t('charts.band_50')}, ${t('charts.band_80')}` }] : []),
    ...(has('aside') ? [{ group: 'aside', look: 'aside', label: t('charts.set_aside') }] : []),
    ...(has('fitted') ? [{ group: 'fitted', look: 'fit', label: t('charts.fitted') }] : []),
    ...(has('final_fit') ? [{ group: 'final_fit', look: 'fit', label: t('charts.final_fit') }] : []),
  ];
  return (
    <>
      <Legend t={t} entries={entries} hidden={hidden} onToggle={toggle} />
      <Plot
        t={t}
        label={`${data.sku}: ${t('sidebar.detail_forecast_chart')}`}
        dates={chart.dates}
        lines={chart.lines}
        bands={chart.bands}
        misses={chart.misses}
        zones={chart.zones}
        hidden={hidden}
        shown={view}
        onShown={setShown}
        format={(value) => `${fmtNumber(value, 0, Math.abs(value) >= 100 ? 1 : Math.max(2, data.value_decimals ?? 0), t.numberLocale)}${unitOf(data)}`}
        formatAxis={(value) => `${formatChartAxis(value, t.numberLocale)}${unitOf(data)}`}
        drawKey={data.sku}
        height={420}
      />
      <Lens t={t} dates={chart.dates} values={chart.actual} future={chart.future} shown={view} onShown={setShown} />
      <Values t={t} data={data} />
    </>
  );
}

/** The forecast period by period, with the ranges on one common scale. */
function Values({ t, data }: { t: Translator; data: ForecastResult }) {
  const forecasts = futureForecastPoints(data.forecast_data);
  if (!forecasts.length) return null;
  const calendar = !!forecastItemCalendar(data.preparation, data.sku);
  const five = (point: { quantiles?: number[] }) => (Array.isArray(point.quantiles) && point.quantiles.length === 5 ? point.quantiles : null);
  const banded = forecasts.some(five);
  const decimals = Math.max(1, data.value_decimals ?? 0);
  const all = forecasts.flatMap((point) => [point.future_forecast, ...(five(point) || [])]);
  const low = Math.min(0, ...all);
  const high = Math.max(...all, low + 1e-9);
  const at = (value: number) => `${((value - low) / (high - low)) * 100}%`;
  const range = (quantiles: number[] | null, first: number, last: number) => (quantiles ? `${fmtNumber(quantiles[first], 0, decimals, t.numberLocale)} – ${fmtNumber(quantiles[last], 0, decimals, t.numberLocale)}` : '—');
  return (
    <section className="block">
      <h3>{t('charts.forecast_values')}</h3>
      <Figures label={t('charts.forecast_values')} className="is-values">
        <thead>
          <tr>
            <th scope="col">{t('charts.period')}</th>
            {calendar && <th scope="col">{t('charts.calendar_status')}</th>}
            <td className="reach" aria-hidden="true" />
            <th scope="col" className="num">{t('charts.future_fc')}</th>
            {banded && <th scope="col" className="num">{t('charts.band_50')}</th>}
            {banded && <th scope="col" className="num">{t('charts.band_80')}</th>}
          </tr>
        </thead>
        <tbody>
          {forecasts.map((point) => {
            const quantiles = five(point);
            const status = calendar ? forecastCalendarStatus(point, data.preparation, data.sku, t) : '';
            return (
              <tr key={point.date}>
                <th scope="row">{formatForecastDate(point.date, t.numberLocale)}</th>
                {calendar && <td title={status}>{status}</td>}
                <td className="reach" aria-hidden="true">
                  <span>
                    {quantiles && <i className="is-wide" style={{ left: at(quantiles[0]), right: `calc(100% - ${at(quantiles[4])})` }} />}
                    {quantiles && <i className="is-narrow" style={{ left: at(quantiles[1]), right: `calc(100% - ${at(quantiles[3])})` }} />}
                    {!quantiles && <i className="is-bar" style={{ left: at(Math.min(0, point.future_forecast)), right: `calc(100% - ${at(Math.max(0, point.future_forecast))})` }} />}
                    <b style={{ left: at(point.future_forecast) }} />
                  </span>
                </td>
                <td className="num"><strong>{fmtNumber(point.future_forecast, 0, 6, t.numberLocale)}{unitOf(data)}</strong></td>
                {banded && <td className="num">{range(quantiles, 1, 3)}</td>}
                {banded && <td className="num">{range(quantiles, 0, 4)}</td>}
              </tr>
            );
          })}
        </tbody>
      </Figures>
    </section>
  );
}
