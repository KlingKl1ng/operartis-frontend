import type { ReactNode } from 'react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Tick } from '../../../app-shared/look/ui';
import { Word } from '../../../app-shared/look/Word';
import type { RosterState } from '../data/useRoster';
import { firstGoal, goalsOf, sliderOf, SOLVE_SECONDS, weightOf } from '../domain/goals';
import { addDays } from '../domain/roster';
import type { RuleSetId } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

export type SetupPart = 'period' | 'wards' | 'rules' | 'goals';
const RULE_SETS: RuleSetId[] = ['DE', 'VN', 'NEUTRAL'];
const WEEKS = Array.from({ length: 12 }, (_, index) => (index + 1) * 7);

const lengthOf = (t: Translator, days: number) => (days % 7 ? t.count('day', days) : t.count('week', days / 7));

/** The run in one sentence. Every underlined part opens where it is set. */
export function RunSentence({ t, f, open, onOpen, onData }: { t: Translator; f: RosterState; open: SetupPart | null; onOpen: (part: SetupPart | null) => void; onData: () => void }) {
  const { scenario, effective } = f;
  if (!scenario || !effective) return null;
  const word = (part: SetupPart, text: string, hint: TextKey) => <Word title={t(hint)} open={open === part} disabled={f.busy} onClick={() => onOpen(open === part ? null : part)}>{text}</Word>;
  const goal = firstGoal(effective);
  const wards = t.count('ward', effective.wards.length);
  const parts: Record<string, ReactNode> = {
    name: <Word file title={`${t('page.change_data')}: ${f.filename ?? scenario.name}`} disabled={f.busy} onClick={onData}>{f.saved?.name ?? scenario.name}</Word>,
    people: t.count('person', effective.staff.length),
    wards: scenario.wards.length > 1 ? word('wards', wards, 'page.change_wards') : wards,
    from: word('period', t.day(scenario.start_date, 'full'), 'page.change_period'),
    length: word('period', lengthOf(t, scenario.days), 'page.change_period'),
    rules: word('rules', t(`page.rules_${scenario.rules.rule_set}` as TextKey), 'page.change_rules'),
    goal: word('goals', t(goal ? `page.goal_${goal}` as TextKey : 'page.goal_none'), 'page.change_goals'),
  };
  return <Sentence text={t('page.say')} parts={parts} />;
}

/** The settings behind the sentence. */
export function SetupPanel({ t, f, part, onRules, onClose }: { t: Translator; f: RosterState; part: SetupPart; onRules: () => void; onClose: () => void }) {
  const scenario = f.scenario!;
  const { change } = f;
  const seconds = scenario.solver.time_limit_seconds;
  const heading = (name: TextKey, asked: boolean) => <h3 className={asked ? 'is-asked' : undefined}>{t(name)}</h3>;
  return (
    <section id="setup" className="setup" aria-label={t('setup.title')}>
      <div className="setup-part">
        <div>
          {heading('setup.period', part === 'period')}
          <div className="setup-pair">
            <label className="field"><span>{t('setup.first_day')}</span>
              <input type="date" value={scenario.start_date} disabled={f.busy} onChange={(event) => { if (event.target.value) change({ start_date: event.target.value }); }} />
            </label>
            <label className="field"><span>{t('setup.length')}</span>
              <select value={scenario.days} disabled={f.busy} onChange={(event) => change({ days: Number(event.target.value) })}>
                {scenario.days % 7 !== 0 && <option value={scenario.days}>{lengthOf(t, scenario.days)}</option>}
                {WEEKS.map((days) => <option key={days} value={days}>{lengthOf(t, days)}</option>)}
              </select>
            </label>
          </div>
          <p className="note">{t('page.period', { from: t.day(scenario.start_date), to: t.day(addDays(scenario.start_date, scenario.days - 1)) })}</p>
        </div>
        <div>
          {heading('setup.time', false)}
          <select className="setup-time" aria-label={t('setup.time')} value={seconds} disabled={f.busy} onChange={(event) => change({ solver: { ...scenario.solver, time_limit_seconds: Number(event.target.value) } })}>
            {!SOLVE_SECONDS.includes(seconds) && <option value={seconds}>{t('setup.seconds', { count: t.number(seconds) })}</option>}
            {SOLVE_SECONDS.map((value) => <option key={value} value={value}>{value >= 120 ? t('setup.minutes', { count: t.number(value / 60) }) : t('setup.seconds', { count: t.number(value) })}</option>)}
          </select>
          <p className="note">{t('setup.time_hint')}</p>
        </div>
      </div>
      <div className="setup-part">
        {scenario.wards.length > 1 && (
          <div>
            {heading('setup.wards', part === 'wards')}
            <ul className="setup-wards">
              {scenario.wards.map((ward) => {
                const on = f.wardIds.includes(ward.id);
                return (
                  <li key={ward.id}>
                    <label><Tick on={on} label={ward.name} disabled={f.busy || (on && f.wardIds.length === 1)} onChange={() => f.toggleWard(ward.id)} /><span>{ward.name}</span></label>
                    <small>{t.count('person', scenario.staff.filter((person) => person.home_ward_id === ward.id).length)}</small>
                  </li>
                );
              })}
            </ul>
            <p className="note">{t('setup.wards_hint')}</p>
          </div>
        )}
        <div>
          {heading('setup.rules', part === 'rules')}
          <select aria-label={t('setup.rules')} value={scenario.rules.rule_set} disabled={f.busy} onChange={(event) => change({ rules: { ...scenario.rules, rule_set: event.target.value as RuleSetId } })}>
            {RULE_SETS.map((id) => <option key={id} value={id}>{t(`rules.set_${id}` as TextKey)}</option>)}
          </select>
          <p className="note">{t('setup.rules_hint')} <button type="button" className="plain" onClick={onRules}>{t('setup.rules_link')}</button></p>
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.goals', part === 'goals')}
          <p className="note">{t('setup.goals_hint')}</p>
          <ul className="setup-goals">
            {goalsOf(f.effective ?? scenario).map(([key, base]) => {
              const value = weightOf(scenario, key);
              const { max, step } = sliderOf(base, value);
              return (
                <li key={key}>
                  <label htmlFor={`goal-${key}`}>{t(`goal.${key}` as TextKey)}</label><output htmlFor={`goal-${key}`}>{t.number(value)}</output>
                  <input id={`goal-${key}`} type="range" min={0} max={max} step={step} value={value} disabled={f.busy} style={{ '--at': `${(100 * value) / max}%` } as Record<string, string>} onChange={(event) => f.setGoal(key, Number(event.target.value))} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <button type="button" className="btn line small setup-done" onClick={onClose}>{t('page.done')}</button>
    </section>
  );
}
