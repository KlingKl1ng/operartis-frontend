import type { ReactNode } from 'react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Word } from '../../../app-shared/look/Word';
import { Choice, Switch } from '../../../app-shared/look/ui';
import type { Loading } from '../data/useLoading';
import type { Settings } from '../domain/types';
import { onWheels, type TextKey, type Translator } from '../i18n';

export type SetupPart = 'goal' | 'order' | 'weight';

export const TOLERANCES = [2, 5, 10, 15];
export const SEARCH_SECONDS = [5, 10, 20, 60];

/** The run in one sentence. Every underlined part opens where it is set. */
export function RunSentence({ t, f, open, onOpen, onData, onGoods, onVehicle }: { t: Translator; f: Loading; open: SetupPart | null; onOpen: (part: SetupPart | null) => void; onData: () => void; onGoods: () => void; onVehicle: () => void }) {
  if (!f.plan) return null;
  const { container, settings, name } = f.plan;
  const word = (part: SetupPart, text: TextKey, hint: TextKey) => <Word title={t(hint)} open={open === part} disabled={f.busy} onClick={() => onOpen(open === part ? null : part)}>{t(text)}</Word>;
  const goal = `page.goal_${settings.goal}_${onWheels(container) ? 'vehicles' : 'containers'}` as TextKey;
  const parts: Record<string, ReactNode> = {
    name: <Word file title={`${t('page.change_data')}: ${f.filename ?? name}`} disabled={f.busy} onClick={onData}>{name}</Word>,
    goods: <Word title={t('page.change_goods')} disabled={f.busy} wrong={!f.ticked.lines} onClick={onGoods}>{t.count('unit', f.ticked.units)}</Word>,
    container: <Word title={t('page.change_container')} disabled={f.busy} onClick={onVehicle}>{t.vehicle(container)}</Word>,
    goal: word('goal', goal, 'page.change_goal'),
    order: word('order', settings.unloading_order ? 'page.order_on' : 'page.order_off', 'page.change_order'),
    weight: word('weight', !settings.weight_rules ? 'page.weight_off' : container.axles ? 'page.weight_axles' : 'page.weight_middle', 'page.change_weight'),
  };
  return <Sentence text={t(settings.goal === 'fewest' ? 'page.say_fewest' : 'page.say_single')} parts={parts} />;
}

const withValue = (values: number[], value: number) => (values.includes(value) ? values : [...values, value].sort((a, b) => a - b));

/** The settings behind the sentence. */
export function SetupPanel({ t, f, part, onClose }: { t: Translator; f: Loading; part: SetupPart; onClose: () => void }) {
  const { settings, container } = f.plan!;
  const change = f.changeSettings;
  const heading = (name: TextKey, asked: boolean) => <h3 className={asked ? 'is-asked' : undefined}>{t(name)}</h3>;
  const middle = settings.weight_rules && !container.axles;
  return (
    <section id="setup" className="setup" aria-label={t('setup.title')}>
      <div className="setup-part">
        <div>
          {heading('setup.goal', part === 'goal')}
          <Choice<Settings['goal']> label={t('setup.goal')} value={settings.goal} disabled={f.busy} options={[{ value: 'fewest', label: t('setup.goal_fewest') }, { value: 'single', label: t('setup.goal_single') }]} onChange={(goal) => change({ goal })} />
          <p className="note">{t(settings.goal === 'fewest' ? 'setup.goal_fewest_hint' : 'setup.goal_single_hint')}</p>
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.order', part === 'order')}
          <Switch on={settings.unloading_order} disabled={f.busy} label={t('setup.order_switch')} note={t('setup.order_hint')} onChange={(on) => change({ unloading_order: on })} />
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.weight', part === 'weight')}
          <Switch on={settings.weight_rules} disabled={f.busy} label={t('setup.weight_switch')} note={t(container.axles ? 'setup.weight_hint_axles' : 'setup.weight_hint_middle')} onChange={(on) => change({ weight_rules: on })} />
          {middle && (
            <label className="field setup-more"><span>{t('setup.tolerance')}</span>
              <select value={settings.centre_tolerance_pct} disabled={f.busy} onChange={(event) => change({ centre_tolerance_pct: Number(event.target.value) })}>{withValue(TOLERANCES, settings.centre_tolerance_pct).map((value) => <option key={value} value={value}>± {t.percent(value)}</option>)}</select>
            </label>
          )}
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.time', false)}
          <select aria-label={t('setup.time')} value={settings.time_limit_seconds} disabled={f.busy} onChange={(event) => change({ time_limit_seconds: Number(event.target.value) })}>{withValue(SEARCH_SECONDS, settings.time_limit_seconds).map((value) => <option key={value} value={value}>{t('setup.seconds', { count: t.number(value) })}</option>)}</select>
        </div>
      </div>
      <button type="button" className="btn line small setup-done" onClick={onClose}>{t('page.done')}</button>
    </section>
  );
}
