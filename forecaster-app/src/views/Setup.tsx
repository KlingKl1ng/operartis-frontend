import { useEffect, useRef, type ReactNode } from 'react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Word } from '../../../app-shared/look/Word';
import { Choice, Switch } from '../../../app-shared/look/ui';
import { count, lastPeriods, periods } from '../components/words';
import type { Forecaster } from '../data/useForecaster';
import { forecastPlanNote } from '../domain/drivers';
import { COMBINED_FEWEST_MODELS, CONTEST_EVALUATION_METRIC_OPTIONS, FORECAST_MODEL_GROUPS, formatForecastModelLabel, MODEL_CHOICE_OPTIONS, VALIDATION_METHOD_OPTIONS, VALUE_DOMAIN_OPTIONS } from '../domain/models';
import type { ContestMetric } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

export type SetupPart = 'far' | 'check' | 'models' | 'best';

/** The run in one sentence. Every underlined part opens where it is set. */
export function RunSentence({ t, f, open, onOpen, onData }: { t: Translator; f: Forecaster; open: SetupPart | null; onOpen: (part: SetupPart | null) => void; onData: () => void }) {
  const word = (part: SetupPart, content: ReactNode, hint: TextKey, wrong = false) => (
    <Word title={t(hint)} open={open === part} wrong={wrong} disabled={f.busy} onClick={() => onOpen(open === part ? null : part)}>{content}</Word>
  );
  const one = f.selectedModels.length === 1;
  const chosen = f.selected.length;
  const parts: Record<string, ReactNode> = {
    type: <Word title={t('page.change_type')} disabled={f.busy} onClick={onData}>{t(`page.type_${f.type}`)}</Word>,
    horizon: word('far', periods(f.horizon, f.frequency, t), 'page.change_horizon', f.problems.simple || Number(f.horizon) > f.limits.horizon),
    items: <span className={chosen ? undefined : 'is-wrong'}>{!chosen ? t('page.items_none') : chosen < f.items.length ? t('page.items_some', { count: count(chosen, t), total: count(f.items.length, t) }) : chosen === 1 ? t('page.items_one') : t('page.items_all', { count: count(chosen, t) })}</span>,
    file: <Word file title={`${t('page.change_data')}: ${f.source?.file.name ?? ''}`} disabled={f.busy} onClick={onData}>{f.source?.file.name}</Word>,
    models: word('models', !f.selectedModels.length ? t('page.models_none') : one ? formatForecastModelLabel(f.selectedModels[0], t) : f.combining ? t('page.models_all', { count: count(f.combinable, t) }) : t('page.models_many', { count: count(f.selectedModels.length, t) }), 'page.change_models', !f.selectedModels.length),
    metric: word('best', f.metric.toUpperCase(), 'page.change_metric'),
    check: word('check', !f.adaptive ? lastPeriods(f.horizon, f.frequency, t) : f.evaluations === 1 ? t('page.check_one') : t(f.method === 'rolling_window' ? 'page.check_roll' : 'page.check_walk', { count: count(f.evaluations, t) }), 'page.change_check', f.problems.tooShort || f.problems.split),
  };
  return <Sentence text={t(one ? 'page.say_one' : f.combining ? 'page.say_combined' : 'page.say')} parts={parts} />;
}

/** What each evaluation learns from and is tested on, and the forecast itself, as bars on one time line. */
function SplitDrawing({ t, f }: { t: Translator; f: Forecaster }) {
  const steps = Math.max(1, Number(f.horizon) || 1);
  const train = Math.max(0, Number(f.train) || 0);
  const whole = f.total + steps;
  if (!f.total || !Number.isFinite(whole) || train + 1 > f.total) return null;
  const runs = Math.max(1, f.evaluations);
  const shown = Math.min(runs, 6);
  const room = Math.max(0, f.total - train - steps);
  const origins = Array.from({ length: shown }, (_, index) => train + (runs === 1 ? 0 : Math.round((index * room) / Math.max(1, shown - 1))));
  const at = (value: number) => `${(value / whole) * 100}%`;
  return (
    <figure className="split" aria-hidden="true">
      {origins.map((origin, index) => {
        const from = f.method === 'rolling_window' ? origin - train : 0;
        return (
          <div key={index} className="split-row">
            <i className="is-train" style={{ left: at(from), width: at(origin - from) }} />
            <i className="is-test" style={{ left: at(origin), width: at(steps) }} />
          </div>
        );
      })}
      {runs > shown && <small>{t('page.more_tests', { count: runs - shown })}</small>}
      <div className="split-row is-final"><i className="is-train" style={{ left: 0, width: at(f.total) }} /><i className="is-future" style={{ left: at(f.total), width: at(steps) }} /></div>
      <figcaption>
        <span><i className="is-train" />{t('page.draw_train')}</span><span><i className="is-test" />{t('page.draw_test')}</span><span><i className="is-future" />{t('page.draw_future')}</span>
      </figcaption>
    </figure>
  );
}

function NumberField({ id, label, value, onChange, onLeave, min, max, disabled, wrong, title }: { id: string; label: string; value: string; onChange: (value: string) => void; onLeave: () => void; min: number; max: number; disabled?: boolean; wrong?: boolean; title?: string }) {
  return (
    <label className="field" htmlFor={id} title={title}>
      <span>{label}</span>
      <input id={id} type="number" inputMode="numeric" value={value} min={min} max={max} disabled={disabled} aria-invalid={wrong || undefined} onChange={(event) => onChange(event.target.value)} onBlur={onLeave} />
    </label>
  );
}

/** All settings of a run, under the sentence that sums them up. */
export function SetupPanel({ t, f, part, onClose, onSettings }: { t: Translator; f: Forecaster; part: SetupPart; onClose: () => void; onSettings: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const target = ref.current?.querySelector<HTMLElement>(`[data-part="${part}"]`);
    if (!target) return;
    target.querySelector<HTMLElement>('input:not(:disabled), button:not(:disabled)')?.focus({ preventScroll: true });
    const box = target.getBoundingClientRect();
    if (box.top < 70 || box.top > window.innerHeight * 0.75) target.scrollIntoView({ block: 'nearest' });
  }, [part]);
  const n = (value: unknown) => count(value, t);
  const { problems, limits } = f;
  const planNote = forecastPlanNote(f.source?.analysis?.plannedPeriods, f.horizon, t);
  const allTaken = f.offered.length > 0 && f.offered.every((code) => f.selectedModels.includes(code));
  const heading = (name: SetupPart, key: TextKey) => <h3 className={part === name ? 'is-asked' : undefined}>{t(key)}</h3>;
  return (
    <section
      id="setup"
      ref={ref}
      className="setup"
      aria-label={t('page.setup')}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } }}
    >
      <div className="setup-part is-time">
        <div data-part="far">
          {heading('far', 'page.setup_far')}
          <NumberField id="horizon" label={t('sidebar.fc_h')} value={f.horizon} min={1} max={limits.horizon} wrong={problems.simple || Number(f.horizon) > limits.horizon} onChange={f.setHorizon} onLeave={f.leaveHorizon} />
          {Number(f.horizon) > limits.horizon && <p className="note is-wrong" role="note">{t('sidebar.forecast_horizon_cap', { max: n(limits.horizon) })}</p>}
          {planNote && <p className="note is-gold" role="note">{planNote}</p>}
        </div>
        <div data-part="check">
          {heading('check', 'page.setup_check')}
          <Choice label={t('sidebar.val_method')} value={f.method} onChange={f.setMethod} options={VALIDATION_METHOD_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))} />
          <SplitDrawing t={t} f={f} />
          {f.adaptive && (
            <div className="field-pair">
              <NumberField id="train" label={t('sidebar.train_h')} value={f.train} min={4} max={limits.train} wrong={problems.mismatch || problems.split} onChange={f.typeTrain} onLeave={f.leaveTrain} />
              <NumberField id="test" label={t('sidebar.test_h')} value={f.test} min={1} max={limits.test} wrong={problems.mismatch || problems.split || problems.tooShort} onChange={f.typeTest} onLeave={f.leaveTest} />
            </div>
          )}
          {f.adaptive && Number(f.test) > limits.test && <p className="note is-wrong" role="note">{t('sidebar.test_horizon_cap', { max: n(limits.test) })}</p>}
          <div aria-live="polite" className={`note ${problems.simple || problems.tooShort || problems.split ? 'is-wrong' : ''}`}>
            {problems.simple ? t('sidebar.validation_simple_invalid') : problems.tooShort ? t('sidebar.validation_short') : problems.split ? f.wrongSplit : f.adaptive ? (
              <>
                <p>{t('sidebar.validation_plan', { count: n(f.evaluations), horizon: n(f.horizon), max: n(f.mostEvaluations) })}</p>
                {f.evaluations === 1 && <p>{t('sidebar.validation_single')}</p>}
                {f.automaticSplit && f.recommended && <p>{t('sidebar.validation_auto', { train: n(f.recommended.minimumTrain) })}</p>}
                {f.evaluations < f.mostEvaluations && <p>{t('sidebar.validation_limited', { max: n(f.mostEvaluations) })}</p>}
              </>
            ) : <p>{t('sidebar.validation_simple')}</p>}
            {f.adaptive && !f.automaticSplit && <p>{t('sidebar.validation_manual')}</p>}
          </div>
          {f.adaptive && !f.automaticSplit && f.recommended && <button type="button" className="plain" onClick={f.useRecommended}>{t('sidebar.validation_recommend')}</button>}
          <p className={`note ${problems.frequency || problems.history || problems.mismatch ? 'is-wrong' : ''}`}>
            {problems.frequency ? t('sidebar.frequency_unsupported') : problems.history ? f.longHistory() : problems.mismatch ? `${t('sidebar.horizon_mismatch')} ${n(f.total)}` : `${t('sidebar.total_periods')}: ${n(f.total)} · ${t('sidebar.detected_frequency')}: ${t(`sidebar.freq_${f.frequency}` as TextKey)}`}
          </p>
        </div>
      </div>

      <div className="setup-part is-models" data-part="models">
        {f.canCombine && (
          <div className="setup-choice">
            {heading('models', 'page.setup_choice')}
            <Choice label={t('page.setup_choice')} value={f.modelChoice} onChange={f.setModelChoice} options={MODEL_CHOICE_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))} />
            {f.modelChoice === 'best' ? <p className="note">{t('page.choice_best_note')}</p>
              : f.combinable < COMBINED_FEWEST_MODELS ? <p className="note is-wrong" role="note">{t('page.choice_combined_few')}</p>
              : <p className="note">{t('page.choice_combined_note')} {t('page.choice_combined_kept')}</p>}
          </div>
        )}
        <div className="setup-line">{heading('models', 'page.setup_models')}
          {f.offered.length > 0 && <button type="button" className="plain" disabled={allTaken} onClick={f.takeAllModels}>{t('sidebar.models_select_all')}</button>}
        </div>
        {!f.listedModels.length && <p className="note">{t('settings.models_empty')}</p>}
        {FORECAST_MODEL_GROUPS.map((group) => {
          const models = f.listedModels.filter((option) => option.group === group.id);
          if (!models.length) return null;
          return (
            <fieldset key={group.id} className="models">
              <legend title={group.noteKey ? t(group.noteKey) : undefined}>{t(group.labelKey)}</legend>
              {models.map((option) => {
                const available = f.isAvailable(option.value);
                return (
                  <label key={option.value} className="model">
                    <input type="checkbox" className="tickbox" checked={available && f.selectedModels.includes(option.value)} disabled={!available} onChange={() => f.toggleModel(option.value)} />
                    <span>{t(option.labelKey)}{!available && <small>{t('settings.models_checking')}</small>}</span>
                  </label>
                );
              })}
              {group.noteKey && <p className="note">{t(group.noteKey)}</p>}
            </fieldset>
          );
        })}
        <button type="button" className="plain" onClick={onSettings}>{t('settings.more_models')}</button>
      </div>

      <div className="setup-part is-best">
        <div data-part="best">
          {heading('best', 'page.setup_best')}
          <Choice<ContestMetric> label={t('sidebar.eval_metric')} value={f.metric} onChange={f.setMetric} options={CONTEST_EVALUATION_METRIC_OPTIONS.map((option) => ({ value: option.value as ContestMetric, label: t(option.labelKey) }))} />
          <p className="note">{t(f.metric === 'mae' ? 'sidebar.info_mae' : 'sidebar.info_rmse')}</p>
        </div>
        <div>
          <h3>{t('page.setup_values')}</h3>
          <Choice label={t('sidebar.value_domain')} value={f.valueDomain} onChange={f.setValueDomain} options={VALUE_DOMAIN_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))} />
          {f.valueDomain === 'auto' && <p className="note">{t('page.value_domain_auto_note')}</p>}
          {f.rates.size > 0 && (
            <fieldset className="models rates">
              <legend>{t('page.rates_title')}</legend>
              {[...f.rates].map(([line, limit]) => (
                <label key={line} className="model"><input type="checkbox" className="tickbox" checked={f.held.has(line)} onChange={() => f.toggleRate(line)} /><span>{line} <small>{t('page.rates_limit', { limit: n(limit) })}</small></span></label>
              ))}
              <p className="note">{t('page.rates_note')}</p>
            </fieldset>
          )}
          <Switch on={f.biasCorrection} onChange={f.setBiasCorrection} label={t('sidebar.bias_correction')} note={t('sidebar.bias_correction_note')} />
        </div>
      </div>
      <button type="button" className="btn line setup-done" onClick={onClose}>{t('page.setup_done')}</button>
    </section>
  );
}
