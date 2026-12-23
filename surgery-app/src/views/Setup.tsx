import type { ReactNode } from 'react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Choice } from '../../../app-shared/look/ui';
import { Word } from '../../../app-shared/look/Word';
import type { PlanState } from '../data/usePlan';
import { FROZEN_DAYS, GOALS, mostOf, patchPlanning, presetGoals, PRESET_IDS, presetOf, SOLVE_SECONDS, withOwn, type PresetId } from '../domain/goals';
import { absences, addDays, closuresInPeriod, nameOf } from '../domain/plan';
import type { RosterLink, Scenario } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

export type SetupPart = 'period' | 'given' | 'people' | 'goals';
const WEEKS = Array.from({ length: 8 }, (_, index) => (index + 1) * 7);

const lengthOf = (t: Translator, days: number) => (days % 7 ? t.count('day', days) : t.count('week', days / 7));

/** The run in one sentence. Every underlined part opens where it is set. */
export function RunSentence({ t, f, open, onOpen, onData }: { t: Translator; f: PlanState; open: SetupPart | null; onOpen: (part: SetupPart | null) => void; onData: () => void }) {
  const { scenario } = f;
  if (!scenario) return null;
  const word = (part: SetupPart, text: string, hint: TextKey) => <Word title={t(hint)} open={open === part} disabled={f.busy} onClick={() => onOpen(open === part ? null : part)}>{text}</Word>;
  // German bends these two inside the sentence: "mit 10 Operateuren".
  const said = (what: 'room' | 'surgeon', count: number) => t(`page.say_${what}${count === 1 ? '' : 's'}`, { count: t.number(count) });
  const frozen = scenario.planning.freeze_days;
  const given = scenario.cases.some((item) => item.planned);
  const parts: Record<string, ReactNode> = {
    name: <Word file title={`${t('page.change_data')}: ${f.filename ?? scenario.name}`} disabled={f.busy} onClick={onData}>{f.saved?.name ?? scenario.name}</Word>,
    cases: t.count('case', scenario.cases.length),
    rooms: word('people', said('room', scenario.rooms.length), 'page.change_people'),
    surgeons: word('people', said('surgeon', scenario.surgeons.length), 'page.change_people'),
    from: word('period', t.day(scenario.start_date, 'full'), 'page.change_period'),
    length: word('period', lengthOf(t, scenario.days), 'page.change_period'),
    kept: word('given', !given ? t('page.kept_nothing') : frozen === 0 ? t('page.kept_none') : frozen === 1 ? t('page.kept_one') : t('page.kept_many', { count: t.number(frozen) }), 'page.change_given'),
    goal: word('goals', t(`page.goal_${presetOf(scenario.goals) ?? 'custom'}` as TextKey), 'page.change_goals'),
  };
  return <Sentence text={t('page.say')} parts={parts} />;
}

function Slider({ id, name, value, shown, least = 0, most, step, disabled, onChange }: { id: string; name: string; value: number; shown: string; least?: number; most: number; step: number; disabled: boolean; onChange: (value: number) => void }) {
  return (
    <li>
      <label htmlFor={id}>{name}</label><output htmlFor={id}>{shown}</output>
      <input id={id} type="range" min={least} max={most} step={step} value={value} disabled={disabled} aria-valuetext={shown} style={{ '--at': `${(100 * (value - least)) / (most - least || 1)}%` } as Record<string, string>} onChange={(event) => onChange(Number(event.target.value))} />
    </li>
  );
}

/** The Workforce roster in use: what was read from it, and whom it does not know. */
function LinkedRoster({ t, link, scenario }: { t: Translator; link: RosterLink; scenario: Scenario }) {
  const name = (id: string) => nameOf(scenario.surgeons.find((item) => item.id === id), id);
  return (
    <div className="linked">
      <p><strong>{link.name}</strong></p>
      <p className="note">{t('roster.version', { number: t.number(link.version_number), date: t.dateTime(link.saved_at) })}</p>
      <p className="note">{[t('roster.ward_line', { name: link.ward_name ?? link.ward_id }), link.first_day && link.last_day ? t('roster.covers', { from: t.day(link.first_day, 'plain'), to: t.day(link.last_day, 'plain') }) : t('roster.covers_none')].join(' · ')}</p>
      <p className="note">{link.team.length ? t('roster.team_line', { team: link.team.map((role) => `${role.per_room} × ${role.name ?? role.skill_id}`).join(', ') }) : t('roster.no_team')}</p>
      <p className="note">{t('roster.matched', { count: t.number(link.matched.length), all: t.number(scenario.surgeons.length) })}</p>
      {link.unmatched.length > 0 && <p className="note is-gold">{t('roster.unmatched', { names: link.unmatched.map(name).join(', ') })}</p>}
    </div>
  );
}

/** The settings behind the sentence. */
export function SetupPanel({ t, f, part, onReport, onRoster, onClose }: { t: Translator; f: PlanState; part: SetupPart; onReport: () => void; onRoster: () => void; onClose: () => void }) {
  const scenario = f.scenario!;
  const { change, busy } = f;
  const { planning, solver, goals } = scenario;
  const given = scenario.cases.filter((item) => item.planned).length;
  const preset = presetOf(goals);
  const seconds = solver.time_limit_seconds;
  const plan = (patch: Partial<Scenario['planning']>) => f.edit(patchPlanning(scenario, patch));
  const heading = (name: TextKey, asked: boolean) => <h3 className={asked ? 'is-asked' : undefined}>{t(name)}</h3>;
  const range = (from: string, to: string) => (from === to ? t.day(from) : t('page.period', { from: t.day(from), to: t.day(to) }));
  const reported = [
    ...absences(scenario).map((row) => ({ key: `${row.surgeon_id}|${row.start}`, start: row.start, end: row.end, text: t('report.away_row', { name: nameOf(scenario.surgeons.find((item) => item.id === row.surgeon_id), row.surgeon_id) }) })),
    ...closuresInPeriod(scenario).map((row) => ({ key: `closure-${row.index}`, start: row.start, end: row.end, text: t('report.closed_row', { name: row.room_id === null ? t('report.all_rooms') : nameOf(scenario.rooms.find((item) => item.id === row.room_id), row.room_id) }) })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  return (
    <section id="setup" className="setup" aria-label={t('setup.title')}>
      <div className="setup-part">
        <div>
          {heading('setup.period', part === 'period')}
          <div className="setup-pair">
            <label className="field"><span>{t('setup.first_day')}</span>
              <input type="date" value={scenario.start_date} disabled={busy} onChange={(event) => { if (event.target.value) change({ start_date: event.target.value }); }} />
            </label>
            <label className="field"><span>{t('setup.length')}</span>
              <select value={scenario.days} disabled={busy} onChange={(event) => change({ days: Number(event.target.value) })}>
                {scenario.days % 7 !== 0 && <option value={scenario.days}>{lengthOf(t, scenario.days)}</option>}
                {WEEKS.map((days) => <option key={days} value={days}>{lengthOf(t, days)}</option>)}
              </select>
            </label>
          </div>
          <p className="note">{t('page.period', { from: t.day(scenario.start_date), to: t.day(addDays(scenario.start_date, scenario.days - 1)) })}</p>
        </div>
        <div>
          {heading('setup.given', part === 'given')}
          <label className="field setup-time"><span>{t('setup.frozen')}</span>
            <select value={planning.freeze_days} disabled={busy} onChange={(event) => plan({ freeze_days: Number(event.target.value) })}>
              {withOwn(FROZEN_DAYS, planning.freeze_days).map((days) => <option key={days} value={days}>{days ? t.count('day', days) : t('setup.frozen_none')}</option>)}
            </select>
          </label>
          <p className="note">{given ? t(given === 1 ? 'setup.frozen_hint_one' : 'setup.frozen_hint_many', { count: t.number(given) }) : t('setup.frozen_hint_none')}</p>
        </div>
        <div>
          {heading('setup.time', false)}
          <select className="setup-time" aria-label={t('setup.time')} value={seconds} disabled={busy} onChange={(event) => change({ solver: { ...solver, time_limit_seconds: Number(event.target.value) } })}>
            {withOwn(SOLVE_SECONDS, seconds).map((value) => <option key={value} value={value}>{value >= 120 && value % 60 === 0 ? t('setup.minutes', { count: t.number(value / 60) }) : t('setup.seconds', { count: t.number(value) })}</option>)}
          </select>
          <p className="note">{t('setup.time_hint')}</p>
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.people', part === 'people')}
          {reported.length ? <ul className="setup-reported">{reported.map((row) => <li key={row.key}><span>{row.text}</span><small>{range(row.start, row.end)}</small></li>)}</ul> : <p className="note">{t('setup.people_none')}</p>}
          <p><button type="button" className="btn line small" disabled={busy} onClick={onReport}>{t('report.open')}</button></p>
        </div>
        {(scenario.roster || f.rosters?.workforce_open) && (
          <div>
            {heading('setup.roster', false)}
            {scenario.roster ? <LinkedRoster t={t} link={scenario.roster} scenario={scenario} /> : <p className="note">{t('setup.roster_hint')}</p>}
            <p><button type="button" className="btn line small" disabled={busy} onClick={onRoster}>{t(scenario.roster ? 'setup.roster_other' : 'setup.roster_choose')}</button></p>
          </div>
        )}
        <div>
          {heading('setup.reserves', false)}
          <ul className="setup-goals">
            <Slider id="safety" name={t('setup.safety')} value={planning.safety_level} shown={t.number(planning.safety_level, 0, 2)} most={Math.max(2, planning.safety_level)} step={0.25} disabled={busy} onChange={(value) => plan({ safety_level: value })} />
          </ul>
          <p className="note">{t('setup.safety_hint')}</p>
          <ul className="setup-goals">
            <Slider id="ward-target" name={t('setup.ward_target')} value={Math.round(100 * planning.ward_target)} shown={t.percent(100 * planning.ward_target)} least={50} most={100} step={5} disabled={busy} onChange={(value) => plan({ ward_target: value / 100 })} />
          </ul>
          <p className="note">{t('setup.ward_target_hint')}</p>
        </div>
      </div>
      <div className="setup-part">
        <div>
          {heading('setup.goals', part === 'goals')}
          <Choice<PresetId | 'custom'> label={t('setup.goals')} value={preset ?? 'custom'} disabled={busy} onChange={(id) => { if (id !== 'custom') change({ goals: presetGoals(id) }); }}
            options={[...PRESET_IDS.map((id) => ({ value: id, label: t(`goal.${id}` as TextKey) })), ...(preset ? [] : [{ value: 'custom' as const, label: t('goal.custom') }])]} />
          <ul className="setup-goals">
            {GOALS.map(([key, step]) => <Slider key={key} id={`goal-${key}`} name={t(`goal.${key}` as TextKey)} value={goals[key]} shown={t.number(goals[key], 0, step < 1 ? 2 : 0)} most={mostOf(key, goals[key])} step={step} disabled={busy} onChange={(value) => change({ goals: { ...goals, [key]: value } })} />)}
          </ul>
          <p className="note">{t('setup.goals_hint')}</p>
        </div>
      </div>
      <button type="button" className="btn line small setup-done" onClick={onClose}>{t('page.done')}</button>
    </section>
  );
}
