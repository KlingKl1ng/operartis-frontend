import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Info, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { Figures } from '../../../app-shared/look/Figures';
import { Plot, type PlotLine } from '../components/Plot';
import { Drawer, Tabs } from '../../../app-shared/look/ui';
import { count } from '../components/words';
import { fmtNumber, formatChartAxis, formatEvaluationValue, formatForecastDate } from '../domain/format';
import { evaluationMetricValue } from '../domain/models';
import { buildReplayChartData, buildValidationReplay, type ValidationReplay } from '../domain/replay';
import { calculatedOf, unitOf } from '../domain/structure';
import type { BandRecord, ForecastResult } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

const METRICS = ['rmse', 'mae', 'mape', 'wape'] as const;

/** Where the replay of each result was left. Kept outside so that it survives a change of tab or item. */
export interface ReplayPosition { index: number; phase: number; speed: number }
const positions = new WeakMap<ForecastResult, ReplayPosition>();
const FIRST: ReplayPosition = { index: 0, phase: 0, speed: 1 };

type Mode = 'evaluation' | 'distance' | 'planning';

/** How good the forecasts were: every evaluation to play, and the figures behind it. */
export function ItemAccuracy({ t, data }: { t: Translator; data: ForecastResult }) {
  const replay = useMemo(() => buildValidationReplay(data), [data]);
  const [position, setPositionState] = useState(() => positions.get(data) ?? FIRST);
  const shownData = useRef(data);
  useLayoutEffect(() => {
    // A new result is a new run: its replay starts at the beginning, not at the old place.
    if (shownData.current === data) return;
    shownData.current = data;
    setPositionState(positions.get(data) ?? FIRST);
  }, [data]);
  const setPosition = (next: ReplayPosition) => { positions.set(data, next); setPositionState(next); };
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const openEvaluation = (index: number) => {
    setPlaying(false);
    setPosition({ ...position, index, phase: 2 });
    stage.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    stage.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <section ref={stage} tabIndex={-1} className="replay" aria-label={t('sidebar.detail_replay')}>
        {replay ? <Player t={t} data={data} replay={replay} position={position} setPosition={setPosition} playing={playing} setPlaying={setPlaying} /> : <p className="none">{t('sidebar.replay_unavailable')}</p>}
      </section>
      <Breakdown t={t} data={data} replay={replay} current={replay ? Math.min(position.index, replay.folds.length - 1) : -1} onOpen={openEvaluation} />
    </>
  );
}

function Player({ t, data, replay, position, setPosition, playing, setPlaying }: { t: Translator; data: ForecastResult; replay: ValidationReplay; position: ReplayPosition; setPosition: (next: ReplayPosition) => void; playing: boolean; setPlaying: (playing: boolean) => void }) {
  const { history, folds } = replay;
  const index = Math.min(position.index, folds.length - 1);
  const { phase, speed } = position;
  const fold = folds[index];
  const last = folds.length - 1;

  useEffect(() => { setPlaying(false); }, [replay]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [setPlaying]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (phase < 2) setPosition({ index, phase: phase + 1, speed });
      else if (index < last) setPosition({ index: index + 1, phase: 0, speed });
      else setPlaying(false);
    }, 1400 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, phase, index, speed, last]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => buildReplayChartData(history, fold, phase), [history, fold, phase]);
  const end = fold.end + fold.points.length;
  const date = (at: number) => formatForecastDate(history[at]?.date ?? '', t.numberLocale);
  const dates = useMemo(() => history.map((point) => formatForecastDate(point.date, t.numberLocale)), [history, t]);
  const training = rows.map((row) => row.training ?? null);
  const actual = rows.map((row) => row.actual ?? null);
  const forecast = rows.map((row) => row.forecast ?? null);
  const start = training[fold.end];
  const lead = (values: Array<number | null>) => (start != null && values[fold.end + 1] != null ? values.map((value, at) => (at === fold.end ? start : value)) : values);
  const estimated = (key: string) => (at: number) => (rows[at]?.prepared_actual_keys?.includes(key) ? t(key === 'training' ? 'charts.est_train' : 'charts.est_test') : null);
  const lines: PlotLine[] = [
    { id: 'training', group: 'training', label: t('charts.act_train'), labelAt: estimated('training'), values: training, look: 'actual' },
    { id: 'actual', group: 'actual', label: t('charts.act_test'), labelAt: estimated('actual'), values: actual, drawn: lead(actual), look: 'actual' },
    { id: 'forecast', group: 'forecast', label: t('charts.val_fc'), values: forecast, drawn: lead(forecast), look: 'tested' },
  ];
  const select = (next: number) => { setPlaying(false); setPosition({ index: next, phase: 2, speed }); };
  const stage = t(`sidebar.replay_stage_${phase}` as TextKey);
  return (
    <>
      <div className="replay-head">
        <h3 className="big">{t('sidebar.replay_evaluation')} {count(index + 1, t)} / {count(folds.length, t)}</h3>
        <p role="status">{stage}</p>
        <dl>
          <div><dt>{t('sidebar.replay_training')}</dt><dd>{date(fold.start)} → {date(fold.end)} ({count(fold.end - fold.start + 1, t)})</dd></div>
          <div><dt>{t('sidebar.replay_targets')}</dt><dd>{date(fold.end + 1)}{end > fold.end + 1 ? ` → ${date(end)}` : ''} ({count(fold.points.length, t)})</dd></div>
        </dl>
      </div>
      <Plot
        t={t}
        label={`${t('sidebar.replay_evaluation')} ${index + 1}: ${stage}`}
        dates={dates}
        lines={lines}
        misses={phase >= 2 ? [{ group: 'forecast', first: actual, second: forecast }] : []}
        zones={[{ from: fold.start, to: fold.end, label: t('sidebar.replay_training_short'), look: 'train' }, { from: fold.end + 1, to: end, label: t('sidebar.replay_targets_short'), look: 'test' }]}
        domain={replay.domain}
        format={(value) => `${fmtNumber(value, 0, Math.max(2, data.value_decimals ?? 0), t.numberLocale)}${unitOf(data)}`}
        formatAxis={(value) => `${formatChartAxis(value, t.numberLocale, true)}${unitOf(data)}`}
        drawKey={`${index}-${phase >= 1}`}
        height={340}
      />
      <div className="replay-bar">
        <button type="button" className="btn dark round" onClick={() => {
          if (!playing && index === last && phase === 2) setPosition({ index: 0, phase: 0, speed });
          setPlaying(!playing);
        }}>{playing ? <Pause size={18} /> : <Play size={18} />}{t(playing ? 'sidebar.replay_pause' : 'sidebar.replay_play')}</button>
        <button type="button" className="square" aria-label={t('sidebar.replay_reset')} title={t('sidebar.replay_reset')} disabled={index === 0 && phase === 0 && !playing} onClick={() => { setPlaying(false); setPosition({ index: 0, phase: 0, speed }); }}><RotateCcw size={18} /></button>
        <button type="button" className="square" aria-label={t('sidebar.replay_previous')} title={t('sidebar.replay_previous')} disabled={index === 0} onClick={() => select(index - 1)}><SkipBack size={18} /></button>
        <input type="range" min={0} max={last} step={1} value={index} disabled={!last} aria-label={t('sidebar.replay_evaluation')} aria-valuetext={`${index + 1} / ${folds.length}`} onChange={(event) => select(Number(event.target.value))} style={{ '--at': `${last ? (index / last) * 100 : 0}%` } as React.CSSProperties} />
        <button type="button" className="square" aria-label={t('sidebar.replay_next')} title={t('sidebar.replay_next')} disabled={index === last} onClick={() => select(index + 1)}><SkipForward size={18} /></button>
        <label className="speed"><span>{t('sidebar.replay_speed')}</span><select value={speed} onChange={(event) => setPosition({ index, phase, speed: Number(event.target.value) })}>{[0.5, 1, 2].map((value) => <option key={value} value={value}>{fmtNumber(value, 0, 1, t.numberLocale)}×</option>)}</select></label>
      </div>
      <div className="scroll" tabIndex={0} role="region" aria-label={t('sidebar.replay_saved')}>
        <table className="figures is-scores">
          <thead><tr><td />{METRICS.map((code) => <th key={code} scope="col" className="num">{code.toUpperCase()}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">{t('sidebar.replay_current')}</th>{METRICS.map((code) => <td key={code} className="num">{phase < 2 ? '—' : formatEvaluationValue(fold.metrics[code], code, t.numberLocale)}</td>)}</tr>
            <tr><th scope="row">{t('sidebar.replay_overall')}</th>{METRICS.map((code) => <td key={code} className="num"><strong>{formatEvaluationValue(evaluationMetricValue(data, code), code, t.numberLocale)}</strong></td>)}</tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

function Breakdown({ t, data, replay, current, onOpen }: { t: Translator; data: ForecastResult; replay: ValidationReplay | null; current: number; onOpen: (index: number) => void }) {
  const [view, setView] = useState<Mode>('evaluation');
  const [explained, setExplained] = useState<Mode | null>(null);
  const summary = data.validation_summary;
  if (!summary) return null;
  // The errors for planning: only runs that write a forecast export have them.
  const modes: Mode[] = data.error_backtest ? ['evaluation', 'distance', 'planning'] : ['evaluation', 'distance'];
  const shown = modes.includes(view) ? view : 'evaluation';
  const n = (value: unknown) => count(value, t);
  const one = (value: unknown) => fmtNumber(value, 1, 1, t.numberLocale);
  const share = (value: unknown, code: string) => formatEvaluationValue(value, code, t.numberLocale);
  return (
    <section className="block" aria-label={t('sidebar.validation_details')}>
      <h3>{t('sidebar.validation_details')}</h3>
      <p>{t('sidebar.validation_counts', { count: n(summary.evaluations), horizon: n(summary.forecast_horizon), pairs: n(summary.scored_pairs) })}{data.final_training_periods != null && <> · {t('sidebar.validation_final')}: {n(data.final_training_periods)}</>}</p>
      {summary.metrics_scope === 'observed_open_days' && <p className="note">{t('sidebar.validation_open_day_scope', { open: n(summary.open_day_scored_pairs), closed: n(summary.closed_pairs) })}</p>}
      {(summary.unscored_missing_pairs || 0) > 0 && <p className="note is-gold">{t((data.set_aside_count || 0) > 0 ? 'sidebar.validation_unscored_scope' : 'sidebar.validation_missing_scope', { count: n(summary.unscored_missing_pairs) })}</p>}
      {summary.scheme === 'fixed_horizon' && (summary.evaluations || 0) < (summary.max_evaluations || 0) && <p className="note">{t('sidebar.validation_limited', { max: n(summary.max_evaluations) })}</p>}
      <Tabs<Mode>
        label={t('sidebar.validation_breakdown')}
        prefix="breakdown"
        value={shown}
        onChange={setView}
        options={modes.map((mode) => ({ value: mode, label: t(`sidebar.validation_by_${mode}` as TextKey) }))}
        extra={(mode) => {
          const about = `${t('sidebar.info_about')} ${t(`sidebar.validation_by_${mode}` as TextKey)}`;
          return <button type="button" className="hint" aria-haspopup="dialog" aria-label={about} title={about} onClick={() => setExplained(mode)}><Info size={16} /></button>;
        }}
      />
      <div role="tabpanel" id={`breakdown-panel-${shown}`} aria-labelledby={`breakdown-tab-${shown}`}>
        <p className="note">{t(`sidebar.validation_${shown}_description` as TextKey)}</p>
        {shown === 'planning' ? <Planning t={t} data={data} /> : shown === 'evaluation' ? (replay ? (
          <Figures label={t('sidebar.validation_by_evaluation')}>
            <thead><tr><th scope="col">{t('sidebar.replay_evaluation')}</th><th scope="col">{t('sidebar.validation_cutoff')}</th><th scope="col">{t('sidebar.validation_forecast_range')}</th>{METRICS.map((code) => <th key={code} scope="col" className="num">{code.toUpperCase()}</th>)}</tr></thead>
            <tbody>{replay.folds.map((fold, index) => {
              const day = (at: number) => formatForecastDate(replay.history[at].date, t.numberLocale);
              return (
                <tr key={replay.history[fold.end].date} className={index === current ? 'is-current' : undefined}>
                  <th scope="row"><button type="button" className="plain" onClick={() => onOpen(index)} title={t('sidebar.validation_open_replay')} aria-label={`${t('sidebar.replay_evaluation')} ${index + 1}: ${t('sidebar.validation_open_replay')}`}>{index + 1}<ArrowUpRight size={14} /></button></th>
                  <td>{day(fold.end)}</td><td>{day(fold.end + 1)} → {day(fold.end + fold.points.length)}</td>
                  <td className="num">{one(fold.metrics.rmse)}</td><td className="num">{one(fold.metrics.mae)}</td><td className="num">{share(fold.metrics.mape, 'mape')}</td><td className="num">{share(fold.metrics.wape, 'wape')}</td>
                </tr>
              );
            })}</tbody>
          </Figures>
        ) : <p className="none">{t('sidebar.validation_evaluation_unavailable')}</p>) : (
          <Figures label={t('sidebar.validation_by_distance')}>
            <thead><tr><th scope="col">{t('sidebar.validation_lead')}</th>{METRICS.map((code) => <th key={code} scope="col" className="num">{code.toUpperCase()}</th>)}</tr></thead>
            <tbody>{(summary.metrics_by_lead || []).map((metric) => <tr key={metric.lead}><th scope="row">{metric.lead}</th><td className="num">{one(metric.rmse)}</td><td className="num">{one(metric.mae)}</td><td className="num">{share(metric.mape, 'mape')}</td><td className="num">{share(metric.wape, 'wape')}</td></tr>)}</tbody>
          </Figures>
        )}
      </div>
      {explained && <Explanation t={t} mode={explained} onClose={() => setExplained(null)} />}
    </section>
  );
}

/** The errors the inventory optimizer reads: how far off past forecasts were, period by period ahead. */
function Planning({ t, data }: { t: Translator; data: ForecastResult }) {
  const backtest = data.error_backtest!;
  const decimals = Math.max(1, data.value_decimals ?? 0);
  const n = (value: unknown) => count(value, t);
  const one = (value: unknown) => fmtNumber(value, 1, 1, t.numberLocale);
  const own = (value: unknown) => fmtNumber(value, 1, decimals, t.numberLocale);
  const signed = (value: number | null | undefined) => (value == null ? '—' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${own(Math.abs(value))}`);
  const bias = data.bias_correction;
  const found = !!bias && (bias.shifts || []).some((value) => value);
  const biasLine: TextKey | null = !bias ? null : bias.applied ? 'sidebar.planning_bias_applied' : found ? 'sidebar.planning_bias_found' : bias.stretches < 4 ? 'sidebar.planning_bias_short' : bias.pairs < 10 ? 'sidebar.planning_bias_few' : 'sidebar.planning_bias_none';
  const bands = data.quantile_bands;
  const share = (value: number) => `${fmtNumber(100 * value, 0, 1, t.numberLocale)}%`;
  const bandTest = (key: TextKey, record: BandRecord) => {
    const below = record.below[0];
    const above = record.above[record.above.length - 1];
    return t(key, { inside: share(Math.max(0, 1 - below - above)), pairs: n(record.pairs), products: n(record.products), below: share(below), above: share(above) });
  };
  // A cutoff at midnight is a day, not a time of day.
  const cutoff = (value: string) => formatForecastDate(String(value).replace(/T00:00:00(\.0+)?$/, ''), t.numberLocale);
  const classOf = (code: string) => t(`sidebar.demand_class_${code}` as TextKey);
  const runTest = bias?.run_test;
  return (
    <div className="planning">
      <p><strong>{t('sidebar.planning_counts', { origins: n(backtest.origins), first: cutoff(backtest.first_origin), last: cutoff(backtest.last_origin), complete: n(backtest.complete_origins), horizon: n(backtest.horizon), pairs: n(backtest.pairs) })}</strong></p>
      <p>{t('sidebar.planning_overall', { spread: own(backtest.spread), bias: signed(backtest.bias) })}</p>
      {data.demand_class?.demand_class && <p title={t('sidebar.planning_class_note')}>{t('sidebar.planning_class', { class: classOf(data.demand_class.demand_class), sales: n(data.demand_class.sale_periods), periods: n(data.demand_class.periods) })}</p>}
      {bands?.group === 'own' && <p>{t('groups.range_own', { stretches: fmtNumber(bands.stretches ?? 0, 0, 1, t.numberLocale) })}{calculatedOf(data)?.role !== 'ratio' && ` ${t('groups.range_size')}`}</p>}
      {bands && bands.group !== 'own' && <p title={t('sidebar.planning_band_note')}>{bands.group === 'all' ? t('sidebar.planning_band_all') : t('sidebar.planning_band_class', { class: classOf(bands.group) })}</p>}
      {bands && bands.group !== 'own' && (bands.calibration ? <p title={t('sidebar.planning_band_note')}>{bandTest('sidebar.planning_band_tested', bands.calibration)}</p> : <p>{t('sidebar.planning_band_untested')}</p>)}
      {bands?.calibration?.totals && <p>{bandTest('sidebar.planning_band_totals', bands.calibration.totals)}</p>}
      {backtest.time_limited && <p className="note is-gold">{t('sidebar.planning_time_limited', { origins: n(backtest.origins), planned: n(backtest.planned_origins) })}</p>}
      {backtest.skipped_origins > 0 && <p className="note is-gold">{t('sidebar.planning_skipped', { count: n(backtest.skipped_origins) })}</p>}
      <Figures label={t('sidebar.validation_by_planning')}>
        <thead><tr><th scope="col">{t('sidebar.validation_lead')}</th><th scope="col" className="num">{t('sidebar.planning_past_forecasts')}</th><th scope="col" className="num">{t('sidebar.planning_spread')}</th><th scope="col" className="num">{t('sidebar.planning_bias')}</th>{bias && <th scope="col" className="num">{t('sidebar.planning_shift')}</th>}</tr></thead>
        <tbody>{(backtest.by_lead || []).map((row) => <tr key={row.lead}><th scope="row">{row.lead}</th><td className="num">{n(row.pairs)}</td><td className="num">{own(row.spread)}</td><td className="num">{signed(row.bias)}</td>{bias && <td className="num">{signed(bias.shifts?.[row.lead - 1] || 0)}</td>}</tr>)}</tbody>
      </Figures>
      <p className="note">{t('sidebar.planning_bias_note')}</p>
      {bias && biasLine && <p title={t('sidebar.bias_correction_note')}>{t(biasLine, { pairs: n(bias.pairs || 0), weight: `${fmtNumber(100 * (bias.weight || 0), 0, 0, t.numberLocale)}%`, stretches: n(bias.stretches || 0) })}</p>}
      {!!bias?.test?.shifted && <p>{t('sidebar.planning_bias_test', { before: own(bias.test.rmse), after: own(bias.test.rmse_corrected), pairs: n(bias.test.pairs) })}</p>}
      {runTest && runTest.shifted_products > 0 && runTest.rmse_ratio_shifted != null && <p>{t('sidebar.planning_bias_run_test', { shifted: n(runTest.shifted_products), products: n(runTest.products), change: `${runTest.rmse_ratio_shifted > 1 ? '+' : runTest.rmse_ratio_shifted < 1 ? '−' : ''}${one(Math.abs(100 * (runTest.rmse_ratio_shifted - 1)))}%` })}</p>}
    </div>
  );
}

/** What a table means and how to read it, with a small worked example. */
function Explanation({ t, mode, onClose }: { t: Translator; mode: Mode; onClose: () => void }) {
  const evaluation = mode === 'evaluation';
  const planning = mode === 'planning';
  const scores = evaluation ? [['1', '15', '15.81', '15%', '15%'], ['2', '25', '29.15', '25%', '25%']] : [['1', '10', '10', '10%', '10%'], ['2', '30', '31.62', '30%', '30%']];
  const two = (value: unknown) => fmtNumber(value, 0, 2, t.numberLocale);
  const by = (key: string) => t(`sidebar.${key}_${mode}` as TextKey);
  return (
    <Drawer title={by('validation_by')} closeLabel={t('sidebar.info_close')} onClose={onClose} wide>
      <section><h3>{t('sidebar.info_meaning')}</h3><p>{by('info_meaning')}</p></section>
      <section><h3>{t('sidebar.info_purpose')}</h3><p>{by('info_purpose')}</p></section>
      <section>
        <h3>{t('sidebar.info_reading')}</h3><p>{by('info_reading')}</p>
        <dl className="terms">{planning
          ? (['past_forecasts', 'spread', 'bias', 'shift'] as const).map((key) => <div key={key}><dt>{t(`sidebar.planning_${key}`)}</dt><dd>{t(`sidebar.info_planning_${key}`)}</dd></div>)
          : (['mae', 'rmse', 'mape', 'wape'] as const).map((key) => <div key={key}><dt>{key.toUpperCase()}</dt><dd>{t(`sidebar.info_${key}`)}</dd></div>)}</dl>
      </section>
      <section>
        <h3>{t('sidebar.info_example')}</h3>
        {planning ? (
          <>
            <p>{t('sidebar.info_planning_example_setup')}</p>
            <Figures label={t('sidebar.info_example_predictions')}>
              <thead><tr><th scope="col">{t('sidebar.info_planning_cutoff')}</th><th scope="col" className="num">{t('sidebar.info_planning_forecast')}</th><th scope="col" className="num">{t('sidebar.info_planning_actual')}</th><th scope="col" className="num">{t('sidebar.info_planning_error')}</th></tr></thead>
              <tbody>{[['1', '100', '110', '+10'], ['2', '100', '90', '−10'], ['3', '100', '130', '+30']].map(([row, ...cells]) => <tr key={row}><th scope="row">{row}</th>{cells.map((cell, index) => <td key={index} className="num">{cell}</td>)}</tr>)}</tbody>
            </Figures>
            <div className="sums" role="group" aria-label={t('sidebar.info_planning_calculation')}>
              <p>{t('sidebar.planning_spread')} = √[(10² + 10² + 30²) ÷ 3] ≈ {fmtNumber(19.1, 1, 1, t.numberLocale)}</p>
              <p>{t('sidebar.planning_bias')} = (10 − 10 + 30) ÷ 3 = +10</p>
            </div>
            <p>{t('sidebar.info_interpretation_planning')}</p>
          </>
        ) : (
          <>
            <p>{t('sidebar.info_example_setup')}</p>
            <h4>{t('sidebar.info_example_predictions')}</h4>
            <Figures label={t('sidebar.info_example_predictions')}>
              <thead><tr><th scope="col">{t('sidebar.replay_evaluation')}</th><th scope="col" className="num">{t('sidebar.info_lead_one')}</th><th scope="col" className="num">{t('sidebar.info_lead_two')}</th></tr></thead>
              <tbody><tr><th scope="row">1</th><td className="num">90</td><td className="num">80</td></tr><tr><th scope="row">2</th><td className="num">110</td><td className="num">140</td></tr></tbody>
            </Figures>
            <p>{by('info_grouping')}</p>
            <div className="sums" role="group" aria-label={t('sidebar.info_calculation')}>
              <p>MAE = {evaluation ? '(10 + 20) ÷ 2 = 15' : '(10 + 10) ÷ 2 = 10'}</p>
              <p>RMSE = {evaluation ? `√[(10² + 20²) ÷ 2] ≈ ${two(15.81)}` : '√[(10² + 10²) ÷ 2] = 10'}</p>
              <p>MAPE = {evaluation ? '(10% + 20%) ÷ 2 = 15%' : '(10% + 10%) ÷ 2 = 10%'}</p>
              <p>WAPE = {evaluation ? '(10 + 20) ÷ (100 + 100) = 15%' : '(10 + 10) ÷ (100 + 100) = 10%'}</p>
            </div>
            <h4>{t('sidebar.info_example_scores')}</h4>
            <Figures label={t('sidebar.info_example_scores')}>
              <thead><tr><th scope="col">{t(evaluation ? 'sidebar.replay_evaluation' : 'sidebar.validation_lead')}</th>{['MAE', 'RMSE', 'MAPE', 'WAPE'].map((name) => <th key={name} scope="col" className="num">{name}</th>)}</tr></thead>
              <tbody>{scores.map(([row, mae, rmse, mape, wape]) => <tr key={row}><th scope="row">{row}</th><td className="num">{two(mae)}</td><td className="num">{two(rmse)}</td><td className="num">{mape}</td><td className="num">{wape}</td></tr>)}</tbody>
            </Figures>
            <p>{by('info_interpretation')}</p>
          </>
        )}
      </section>
      <section><h3>{t('sidebar.info_overall')}</h3>{planning ? <p>{t('sidebar.info_planning_overall')}</p> : <><p>{t('sidebar.info_overall_body')}</p><p>{t('sidebar.info_cautions')}</p></>}</section>
    </Drawer>
  );
}
