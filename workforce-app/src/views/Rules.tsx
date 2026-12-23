import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { Figures } from '../../../app-shared/look/Figures';
import { personName } from '../domain/roster';
import type { Finding, Result, RuleSet, Scenario } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { Lines } from './Run';

/** The value of a rule in words. */
export function ruleValue(t: Translator, name: string, value: unknown): string {
  if (value === null || value === undefined) return t('rules.no_limit');
  if (typeof value === 'boolean') return t(value ? 'rules.yes' : 'rules.no');
  const minutes = (count: number) => t('unit.minutes', { count: t.number(count) });
  if (Array.isArray(value)) return value.map((tier: { from_minutes: number; break_minutes: number }) => t('rules.tier', { hours: t.hours(tier.from_minutes), minutes: minutes(tier.break_minutes) })).join(', ');
  if (typeof value !== 'number') return String(value);
  if (name === 'night_start' || name === 'night_end') return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  if (name.endsWith('_minutes')) return value >= 120 ? t.hours(value) : minutes(value);
  // Limits such as "most working days in a row" say in their name what they count.
  if (name.endsWith('_days') && !/^(max_consecutive|min_consecutive|rest_days)|_per_/.test(name)) return t.count('day', value);
  return t.number(value);
}

/** The check of the roster, and every rule in force with its source. */
export function Rules({ t, scenario, result, ruleSets, onPerson }: { t: Translator; scenario: Scenario; result: Result | null; ruleSets: RuleSet[]; onPerson: (id: string) => void }) {
  const check = result?.verification;
  const set = ruleSets.find((item) => item.id === scenario.rules.rule_set);
  const own = new Map(scenario.rules.overrides.map((item) => [item.rule, item]));
  return (
    <>
      <section className="block">
        <h3>{t('rules.check')}</h3>
        <p className={check && !check.legal ? 'is-wrong' : undefined}>{!check ? t('rules.check_before') : check.legal ? t('rules.legal') : t(check.breaches.length === 1 ? 'callout.broken_one' : 'callout.broken_many', { count: t.number(check.breaches.length) })}</p>
        {check && !check.legal && <Findings t={t} scenario={scenario} findings={check.breaches} onPerson={onPerson} />}
      </section>
      {check && check.open_points.length > 0 && (
        <section className="block">
          <h3>{t('rules.later')}</h3>
          <p className="note">{t('rules.later_hint')}</p>
          <Findings t={t} scenario={scenario} findings={check.open_points} onPerson={onPerson} />
        </section>
      )}
      {set && (
        <section className="block">
          <h3>{t('rules.in_force')}</h3>
          <p className="note">{t('rules.in_force_hint', { set: t(`rules.set_${set.id}` as TextKey) })}</p>
          <Figures label={t('rules.in_force')} className="rule-table">
            <thead><tr><th scope="col">{t('rules.rule')}</th><th scope="col">{t('rules.value')}</th><th scope="col">{t('rules.source')}</th></tr></thead>
            <tbody>
              {Object.entries(set.values).map(([name, value]) => {
                const changed = own.get(name);
                const source = set.sources[name];
                return (
                  <tr key={name}>
                    <th scope="row">{t.maybe(`rule.${name}`, name)}</th>
                    <td>{ruleValue(t, name, changed ? changed.value : value)}{changed && <small className="is-goldt">{t('rules.changed')}{changed.reason && `: ${changed.reason}`}</small>}</td>
                    <td>{source && <Source t={t} basis={source.basis}>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.reference}<ExternalLink size={13} aria-hidden="true" /></a> : t.message(source.reference)}</Source>}</td>
                  </tr>
                );
              })}
              {scenario.rules.forbidden_sequences.length > 0 && <tr><th scope="row">{t('rules.sequences')}</th><td colSpan={2}>{scenario.rules.forbidden_sequences.map(([first, second]) => `${first} → ${second}`).join(', ')}</td></tr>}
            </tbody>
          </Figures>
        </section>
      )}
    </>
  );
}

const Source = ({ t, basis, children }: { t: Translator; basis: string; children: ReactNode }) => <><span className="basis">{t(`basis.${basis}` as TextKey)}</span> {children}</>;

/** What the check found, one heading for each kind. */
function Findings({ t, scenario, findings, onPerson }: { t: Translator; scenario: Scenario; findings: Finding[]; onPerson: (id: string) => void }) {
  const people = new Map(scenario.staff.map((person) => [person.id, personName(person)]));
  const kinds = new Map<string, Finding[]>();
  for (const finding of findings) kinds.set(finding.code, [...(kinds.get(finding.code) ?? []), finding]);
  return (
    <div className="findings">
      {[...kinds].map(([code, items]) => (
        <section key={code}>
          <h4>{t.maybe(`breach.${code}`, code)} <small>{t.number(items.length)}</small></h4>
          <Lines t={t} items={items} few={5} draw={(item, index) => (
            <li key={index}>
              {item.staff_id && <button type="button" className="plain" onClick={() => onPerson(item.staff_id!)}>{people.get(item.staff_id) ?? item.staff_id}</button>}
              {item.date && <span>{t.day(item.date)}</span>}
              {item.actual !== null && item.limit !== null ? <span>{t('rules.limit', { actual: t.number(item.actual, 0, 1), limit: t.number(item.limit, 0, 1) })}</span> : !item.staff_id && !item.date && <span>{t.message(item.message)}</span>}
            </li>
          )} />
        </section>
      ))}
    </div>
  );
}
