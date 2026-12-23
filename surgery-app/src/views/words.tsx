// Small pieces of text and marks that several parts of the page share.
import { urgencyColor } from '../domain/colors';
import { nameOf, urgencyRanks, type WaitingRow } from '../domain/plan';
import type { Finding, Scenario } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** A rule by its code, in the short words of the waiting list where there are some. */
export const ruleName = (t: Translator, code: string) => t.maybe(`reason.${code}`, t.maybe(`breach.${code}`, code));
/** The same for a session that is one day wide. */
export const shortRule = (t: Translator, code: string) => t.maybe(`short.${code}`, ruleName(t, code));
/** A difference with its sign: "+3", "−12", "±0". */
export function signed(t: Translator, value: number): string {
  const shown = t.number(Math.abs(value));
  return Math.round(value) === 0 ? `±${shown}` : value > 0 ? `+${shown}` : `−${shown}`;
}

const FIGURES: Record<string, (d: Record<string, unknown>, n: (value: unknown) => string) => Record<string, string>> = {
  room_time: (d, n) => ({ needed: n(d.needed), available: n(d.available) }), surgeon_time: (d, n) => ({ planned: n(d.planned), limit: n(d.limit) }),
  icu_beds: (d, n) => ({ planned: n(d.planned), free: n(d.free) }), ward_beds: (d, n) => ({ planned: n(d.planned), free: n(d.free) }),
  team_limit: (d, n) => ({ rooms: n(d.rooms_running), teams: n(d.teams), from: String(d.start), to: String(d.end) }),
};
/** The figures of a finding, for the rules that have any: "needs 510 minutes, has 480". */
export function figuresOf(t: Translator, { code, details }: Finding): string | null {
  const values = details && FIGURES[code]?.(details, (value) => (typeof value === 'number' ? t.number(value) : '–'));
  return values && !Object.values(values).some((value) => value === '–' || value === 'undefined') ? t(`finding.${code}` as TextKey, values) : null;
}

/** The urgency class of a case, on the grey that stands for it everywhere on the page. */
export function Urgency({ scenario, id, dark }: { scenario: Scenario; id: string | null; dark: boolean }) {
  const rank = urgencyRanks(scenario)(id);
  const item = scenario.urgency_classes[rank];
  return <span className="urgency" style={urgencyColor(rank, scenario.urgency_classes.length, dark)}>{nameOf(item, item.id)}</span>;
}

/** Why a case is still on the waiting list. `searched`: the plan is the one the search found; after a change by hand nobody has weighed the sessions that are open. */
export function WhyWaiting({ t, row, planned, searched }: { t: Translator; row: WaitingRow; planned: boolean; searched: boolean }) {
  if (!planned || !row.known) return <span className="note">{t('waiting.not_planned')}</span>;
  if (row.possible === 0) return <span className="is-wrong">{t('waiting.no_session')}</span>;
  if (row.free > 0) return <span>{t(searched ? (row.free === 1 ? 'waiting.costs_one' : 'waiting.costs_many') : row.free === 1 ? 'waiting.fits_one' : 'waiting.fits_many', { count: t.number(row.free) })}</span>;
  return <span className="whys">{row.reasons.slice(0, 3).map(([code, sessions]) => <span key={code} title={t('waiting.closes', { count: t.number(sessions), all: t.number(row.possible) })}>{ruleName(t, code)} <b>{t.number(sessions)}</b></span>)}</span>;
}
