import { useMemo } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import type { PlanState } from '../data/usePlan';
import { atLimit, nameOf, planningDates, weekday } from '../domain/plan';
import type { CostParts, Finding, Issue, Scenario } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { Lines } from './Run';
import { figuresOf, ruleName } from './words';

const COSTS: Array<Exclude<keyof CostParts, 'total'>> = ['waiting', 'late', 'unscheduled', 'overtime', 'ward_over_target', 'moved'];

/** What the check found, one heading for each kind. */
function Findings({ t, scenario, findings, onCase }: { t: Translator; scenario: Scenario; findings: Finding[]; onCase: (id: string) => void }) {
  const rooms = new Map(scenario.rooms.map((item) => [item.id, nameOf(item, item.id)]));
  const surgeons = new Map(scenario.surgeons.map((item) => [item.id, nameOf(item, item.id)]));
  const known = new Set(scenario.cases.map((item) => item.id));
  const kinds = new Map<string, Finding[]>();
  for (const finding of findings) kinds.set(finding.code, [...(kinds.get(finding.code) ?? []), finding]);
  return (
    <div className="findings">
      {[...kinds].map(([code, items]) => (
        <section key={code}>
          <h4>{t.maybe(`breach.${code}`, code)} <small>{t.number(items.length)}</small></h4>
          <Lines t={t} items={items} few={5} draw={(item, index) => {
            const where = [item.date && t.day(item.date), item.room_id && (rooms.get(item.room_id) ?? item.room_id), item.surgeon_id && (surgeons.get(item.surgeon_id) ?? item.surgeon_id), figuresOf(t, item)].filter(Boolean).join(' · ');
            return (
              <li key={index}>
                {item.case_id && (known.has(item.case_id) ? <button type="button" className="plain" onClick={() => onCase(item.case_id!)}>{item.case_id}</button> : <b>{item.case_id}</b>)}
                <span>{where || (!item.case_id && t.message(item.message))}</span>
              </li>
            );
          }} />
        </section>
      ))}
    </div>
  );
}

const Issues = ({ t, issues }: { t: Translator; issues: Issue[] }) => <Lines t={t} items={issues} few={8} draw={(issue, index) => <li key={index}><span><b>{t.maybe(`issue.${issue.code}`, issue.code)}.</b> {t.issue(issue)}</span></li>} />;

/** The check of the plan and of the input, the rules in force, and what the plan gives up. */
export function Rules({ t, f, onCase }: { t: Translator; f: PlanState; onCase: (id: string) => void }) {
  const scenario = f.scenario!;
  const { check, checked } = f;
  // Before a plan the page shows the dates already given; those are judged by the input check, not here.
  const result = f.planned ? checked : null;
  const verification = result?.verification;
  const limits = useMemo(() => (result ? atLimit(scenario, result) : null), [scenario, result]);
  const rows = useMemo(() => {
    const broken = (...codes: string[]) => (verification ? verification.findings.filter((item) => codes.includes(item.code)).length : null);
    const near = (key: TextKey, count: number | undefined) => (count ? t(key, { count: t.number(count) }) : null);
    const range = (values: Array<number | null>, text: TextKey) => {
      const known = values.filter((value): value is number => value !== null);
      if (!known.length) return null;
      const low = Math.min(...known);
      const high = Math.max(...known);
      return t(text, { count: low === high ? t.number(low) : `${t.number(low)}–${t.number(high)}` });
    };
    const beds = checked?.verification.beds ?? [];
    // Rows without a room are the hours in which a roster has nobody on duty, not a limit a planner would name. Only rows
    // that hold on a day of the period count: rows for an exact date win over rows for its weekday.
    const teams = planningDates(scenario).flatMap((date) => {
      const exact = scenario.team_limits.filter((item) => item.dates?.includes(date));
      return exact.length ? exact : scenario.team_limits.filter((item) => item.weekdays?.includes(weekday(date)));
    }).map((item) => item.rooms).filter((rooms) => rooms > 0 || !scenario.roster);
    const ward = range(beds.map((day) => day.ward_free), 'rules.beds_value');
    const join = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' · ');
    // Each rule: what holds in this input, how often the plan breaks it, and where the plan stands right at the limit.
    const list: Array<{ name: TextKey; value: string; broken: number | null; near?: string | null }> = [
      { name: 'rules.room_time', value: t('rules.room_time_value', { count: t.number(scenario.planning.turnover_minutes), reserve: t.number(scenario.planning.safety_level, 0, 2) }), broken: broken('room_time', 'session_not_open'), near: near('rules.near_overtime', limits?.sessions.length) },
      { name: 'rules.fit', value: t('rules.fit_value', { rooms: t.number(scenario.rooms.length), specialties: t.number(scenario.specialties.length) }), broken: broken('specialty_not_allowed', 'equipment_missing', 'room_not_allowed') },
      { name: 'rules.ready', value: t('rules.ready_value', { count: t.number(scenario.cases.filter((item) => item.ready_date).length) }), broken: broken('before_ready_date') },
      { name: 'rules.surgeon', value: join(t('rules.surgeon_value', { count: t.number(scenario.surgeons.length) }), scenario.roster?.first_day && t('rules.from_roster')), broken: broken('surgeon_time', 'surgeon_unavailable'), near: near('rules.near_surgeon', limits?.surgeonDays.length) },
      { name: 'rules.icu', value: checked ? range(beds.map((day) => day.icu_free), 'rules.beds_value') ?? t('rules.no_limit') : '–', broken: broken('icu_beds'), near: near('rules.near_icu', limits?.icuNights.length) },
      { name: 'rules.ward', value: !checked ? '–' : ward ? join(ward, t('rules.ward_target', { share: t.percent(100 * scenario.planning.ward_target) })) : t('rules.no_limit'), broken: broken('ward_beds'), near: near('rules.near_ward', limits?.wardNights.length) },
      { name: 'rules.teams', value: teams.length ? join(range(teams, 'rules.teams_value'), scenario.roster?.first_day && scenario.roster.team.length > 0 && t('rules.from_roster')) : t('rules.no_limit'), broken: broken('team_limit') },
      { name: 'rules.published', value: t('rules.published_value', { days: t.number(scenario.planning.freeze_days), locked: t.number(scenario.cases.filter((item) => item.locked).length) }), broken: broken('locked_case_moved', 'unknown_case', 'case_planned_twice'), near: near('rules.near_kept', result?.assignments.filter((item) => item.kept).length) },
    ];
    return list;
  }, [t, scenario, checked, result, verification, limits]);
  const cost = verification?.cost;
  const found = verification?.findings.length ?? 0;
  return (
    <>
      <section className="block">
        <h3>{t('rules.check')}</h3>
        <p className={found ? 'is-wrong' : undefined}>{!verification ? t('rules.before') : !found ? t('rules.valid') : t(found === 1 ? 'rules.broken_one' : 'rules.broken_many', { count: t.number(found) })}</p>
        {found > 0 && <Findings t={t} scenario={scenario} findings={verification!.findings} onCase={onCase} />}
      </section>
      {result && result.released_locks.length > 0 && (
        <section className="block">
          <h3>{t('rules.released')}</h3>
          <p className="note">{t('rules.released_text')}</p>
          <Lines t={t} items={result.released_locks} few={8} draw={(item) => <li key={item.case_id}><button type="button" className="plain" onClick={() => onCase(item.case_id)}>{item.case_id}</button><span>{ruleName(t, item.reason)}</span></li>} />
        </section>
      )}
      <section className="block">
        <h3>{t('rules.in_force')}</h3>
        <p className="note">{t('rules.in_force_hint')}</p>
        <Figures label={t('rules.in_force')} className="rule-table">
          <thead><tr><th scope="col">{t('rules.rule')}</th><th scope="col">{t('rules.holds')}</th><th scope="col">{t('rules.in_plan')}</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <th scope="row">{t(row.name)}</th><td>{row.value}</td>
                <td className={row.broken ? 'is-wrong' : undefined}>{row.broken === null ? '–' : row.broken ? t(row.broken === 1 ? 'rules.times_one' : 'rules.times_many', { count: t.number(row.broken) }) : t('rules.kept')}{row.near && <small>{row.near}</small>}</td>
              </tr>
            ))}
          </tbody>
        </Figures>
      </section>
      {cost && (
        <section className="block">
          <h3>{t('cost.title')}</h3>
          <p className="note">{t('cost.hint')}</p>
          <Figures label={t('cost.title')} className="costs">
            <thead><tr><th scope="col">{t('cost.part')}</th><th scope="col" className="num">{t('cost.points')}</th><th scope="col">{t('cost.share')}</th></tr></thead>
            <tbody>{COSTS.map((key) => { const share = cost.total > 0 ? (100 * cost[key]) / cost.total : 0; return <tr key={key}><th scope="row">{t(`cost.${key}` as TextKey)}</th><td className="num">{t.number(cost[key])}</td><td><span className="cost-share"><i style={{ width: `${share}%` }} /></span>{t.percent(share)}</td></tr>; })}</tbody>
            <tfoot><tr><th scope="row">{t('cost.total')}</th><td className="num">{t.number(cost.total)}</td><td /></tr></tfoot>
          </Figures>
        </section>
      )}
      <section className="block">
        <h3>{t('rules.input')}</h3>
        {!check ? <p className="note">{t('run.checking')}</p> : (
          <>
            {!check.errors.length && !check.warnings.length && <p>{t('rules.input_fine')}</p>}
            {check.errors.length > 0 && <><h4 className="is-wrong">{t('rules.errors')}</h4><Issues t={t} issues={check.errors} /></>}
            {check.warnings.length > 0 && <><h4>{t('rules.notes')}</h4><Issues t={t} issues={check.warnings} /></>}
          </>
        )}
      </section>
    </>
  );
}
