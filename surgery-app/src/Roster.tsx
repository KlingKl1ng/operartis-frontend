// The link to Workforce Scheduling: choosing a saved roster, and the theatre staff a plan needs in return.
import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, Check, ExternalLink, Save, Unlink, Users } from 'lucide-react';
import { previewRoster, saveDemand, theatreDemand } from './api';
import { Dialog } from './Dialogs';
import type { Translator } from './i18n';
import { clock, demandLines, nameOf, unlinkRoster, weekday } from './model';
import type { RosterList, RosterPreview, Row, Scenario, TheatreDemand } from './types';

type Team = Array<{ skill_id: string; per_room: number }>;
const WORKFORCE_PAGE = '/workforce';
const stamp = (iso: string, t: Translator) =>
  new Date(iso).toLocaleString({ en: 'en-GB', vi: 'vi-VN', de: 'de-DE' }[t.lang] || 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const savedAt = stamp;

/** Chooses the saved Workforce roster to read, the theatre ward in it and the team of one room, and shows what the roster says before it is used. */
export function RosterDialog({ scenario, list, failed, busy, explain, onUse, onRemove, onClose, t }: {
  scenario: Scenario; list: RosterList | null; failed: boolean; busy: boolean; explain: (problem: unknown) => string;
  onUse: (rosterId: string, wardId: string, team: Team) => void; onRemove: () => void; onClose: () => void; t: Translator;
}) {
  const link = scenario.roster;
  // The roster is read against the input's own limits, whatever is linked now.
  const own = useMemo(() => unlinkRoster(scenario), [scenario]);
  const [chosen, setChosen] = useState<string | null>(link?.roster_id ?? null);
  // ``null``: the server proposes the ward with most of the plan's surgeons, and the team from the usual head counts.
  const [ward, setWard] = useState<string | null>(link?.ward_id ?? null);
  const [team, setTeam] = useState<Team | null>(link ? link.team.map(({ skill_id, per_room }) => ({ skill_id, per_room })) : null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);

  const rosters = list?.rosters ?? [];
  // Without a choice yet, the newest roster is looked at first.
  const current = chosen ?? rosters[0]?.roster_id ?? null;
  const pick = (rosterId: string) => {
    if (rosterId === current) return;
    const same = rosters.find((item) => item.roster_id === rosterId)?.input_id === rosters.find((item) => item.roster_id === current)?.input_id;
    setChosen(rosterId);
    // Another version of the same input has the same wards and skills; another input starts from the server's proposal.
    if (!same) { setWard(null); setTeam(null); }
  };

  useEffect(() => {
    if (!current) return;
    let live = true;
    setTrouble(null);
    const timer = window.setTimeout(() => {
      previewRoster(own, current, ward, team)
        .then((answer) => { if (live) setPreview(answer); })
        .catch((problem) => { if (live) { setPreview(null); setTrouble(explain(problem)); } });
    }, 200);
    return () => { live = false; window.clearTimeout(timer); };
  }, [own, current, ward, team, explain]);

  const shown = preview && preview.roster.roster_id === current ? preview : null;
  const perRoom = (skill: string) => (team ?? shown?.team ?? []).find((role) => role.skill_id === skill)?.per_room ?? 0;
  const setRole = (skill: string, value: number) => {
    if (!shown) return;
    const next = shown.skills.map((item) => ({ skill_id: item.id, per_room: item.id === skill ? value : perRoom(item.id) })).filter((role) => role.per_room > 0);
    setTeam(next);
  };
  const surgeonName = (id: string) => nameOf(scenario.surgeons.find((entry) => entry.id === id), id);
  const short = (iso: string) => t.day(iso, { day: 'numeric', month: 'short' });
  const footer = (
    <>
      {link && <button type="button" className="sgs-button" disabled={busy} onClick={onRemove}><Unlink size={15} />{t('removeRoster')}</button>}
      <span className="sgs-dialog-gap" />
      <button type="button" className="sgs-button" onClick={onClose}>{t('cancel')}</button>
      <button type="button" className="sgs-button is-primary" disabled={busy || !shown} onClick={() => shown && onUse(shown.roster.roster_id, shown.ward_id, team ?? shown.team)}>
        <Check size={15} />{t('useRoster')}
      </button>
    </>
  );
  return (
    <Dialog icon={<Users size={19} />} title={t('rosterTitle')} subtitle={t('rosterSubtitle')} onClose={onClose} footer={footer} t={t} width={640}>
      <p className="sgs-dialog-hint sgs-first">{t('rosterDialogHint')}</p>
      {!list ? <p className="sgs-none">{t(failed ? 'connectionFailed' : 'rosterLoading')}</p>
        : !list.workforce_open ? <p className="sgs-none">{t('rosterClosed')}</p>
          : !rosters.length ? (
            <div className="sgs-none">
              <p>{t('rosterNone')}</p>
              <a className="sgs-link" href={WORKFORCE_PAGE}><ExternalLink size={13} />{t('openWorkforce')}</a>
            </div>
          ) : (
            <>
              <h3 className="sgs-dialog-label">{t('savedRosters')}</h3>
              <div className="sgs-rosters" role="radiogroup" aria-label={t('savedRosters')}>
                {rosters.map((item) => (
                  <button key={item.roster_id} type="button" role="radio" aria-checked={item.roster_id === current} className={item.roster_id === current ? 'is-chosen' : ''} onClick={() => pick(item.roster_id)}>
                    <i aria-hidden="true" />
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {t('rosterVersion', item.version_number, stamp(item.saved_at, t))}
                        {item.start_date && item.end_date && ` · ${t('dayRange', short(item.start_date), short(item.end_date))}`}
                      </small>
                    </span>
                    {item.roster_id === link?.roster_id && <em className="ops-pill sgs-pill">{t('rosterInUse')}</em>}
                    {item.missing_staff > 0 && <em className="ops-pill sgs-pill is-warn">{t('rosterMissing', t.n(item.missing_staff))}</em>}
                    <em className={`ops-pill sgs-pill ${item.legal ? 'is-good' : 'is-bad'}`}>{t(item.legal ? 'rosterLegal' : 'rosterNotLegal')}</em>
                  </button>
                ))}
              </div>
              {trouble && <div className="sgs-trouble" role="alert"><strong>{t('rosterFailed')}</strong><p>{trouble}</p></div>}
              {shown && (
                <>
                  <div className="sgs-roster-form">
                    <label className="ops-field"><span>{t('theatreWard')}</span>
                      <select className="ops-select" value={shown.ward_id} onChange={(event) => { setWard(event.target.value); setTeam(null); }}>
                        {shown.wards.map((item) => <option key={item.id} value={item.id}>{t('wardOption', nameOf(item, item.id), t.n(item.surgeons))}</option>)}
                      </select>
                    </label>
                  </div>
                  <h3 className="sgs-dialog-label">{t('teamTitle')}</h3>
                  <ul className="sgs-team">
                    {shown.skills.map((skill) => (
                      <li key={skill.id}>
                        <span><strong>{nameOf(skill, skill.id)}</strong><small>{skill.surgeons > 0 && perRoom(skill.id) === 0 ? t('teamSurgeons') : t('teamUsual', t.n(skill.people))}</small></span>
                        <input className="ops-input" type="number" min={0} max={20} step={1} value={perRoom(skill.id)} aria-label={`${t('teamTitle')}: ${nameOf(skill, skill.id)}`}
                          onChange={(event) => setRole(skill.id, Math.max(0, Math.min(20, Math.round(Number(event.target.value) || 0))))} />
                      </li>
                    ))}
                  </ul>
                  <p className="sgs-dialog-hint">{t('teamHint')}</p>
                  <h3 className="sgs-dialog-label">{t('rosterSays')}</h3>
                  <ul className="sgs-roster-says">
                    <li className={shown.unmatched.length ? 'is-warn' : ''}>
                      {shown.unmatched.length
                        ? t('rosterMatchedSome', t.n(shown.matched.length), t.n(scenario.surgeons.length), shown.unmatched.map(surgeonName).join(', '))
                        : t('rosterMatchedAll', t.n(shown.matched.length))}
                    </li>
                    <li className={shown.days_covered ? '' : 'is-warn'}>
                      {!shown.days_covered ? t('rosterDaysNone')
                        : shown.days_outside ? t('rosterDaysSome', t.n(shown.days_covered), t.n(scenario.days), short(shown.first_day!), short(shown.last_day!))
                          : t('rosterDaysAll', t.n(shown.days_covered))}
                    </li>
                  </ul>
                  {shown.days.length > 0 && (
                    <div className="sgs-table-scroll ops-scroller">
                      <table className="sgs-table sgs-roster-days">
                        <thead>
                          <tr><th />{shown.days.map((day) => <th key={day.date} className={weekday(day.date) >= 5 ? 'is-weekend' : ''}>{t.day(day.date, { weekday: 'short' })}<br />{t.day(day.date, { day: 'numeric', month: 'numeric' })}</th>)}</tr>
                        </thead>
                        <tbody>
                          <tr><th>{t('rowSurgeonsOnDuty')}</th>{shown.days.map((day) => <td key={day.date} className={`is-number ${day.surgeons ? '' : 'is-none'}`}>{t.n(day.surgeons)}</td>)}</tr>
                          <tr><th>{t('rowRooms')}</th>{shown.days.map((day) => <td key={day.date} className={`is-number ${day.rooms ? '' : 'is-none'}`}>{day.rooms === null ? '–' : t.n(day.rooms)}</td>)}</tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </>
          )}
    </Dialog>
  );
}

type Saved = { version_number: number; created: boolean; lines: number };

/** The theatre staff the plan on the page needs, and the way to hand it to Workforce Scheduling as a new version of the input. */
export function DemandDialog({ scenario, rows, explain, onClose, t }: { scenario: Scenario; rows: Row[]; explain: (problem: unknown) => string; onClose: () => void; t: Translator }) {
  const [demand, setDemand] = useState<TheatreDemand | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => {
    let live = true;
    theatreDemand(scenario, rows).then((answer) => { if (live) setDemand(answer); }).catch((problem) => { if (live) setTrouble(explain(problem)); });
    return () => { live = false; };
    // Read once, for the plan as it stood when the popup opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lines = useMemo(() => (demand ? demandLines(demand) : []), [demand]);
  const save = async () => {
    if (!demand || saving) return;
    setSaving(true);
    setTrouble(null);
    try { setSaved(await saveDemand(demand)); } catch (problem) { setTrouble(explain(problem)); } finally { setSaving(false); }
  };
  const footer = (
    <>
      {saved && saved.lines > 0 && <a className="sgs-button" href={WORKFORCE_PAGE}><ExternalLink size={15} />{t('openWorkforce')}</a>}
      <span className="sgs-dialog-gap" />
      <button type="button" className="sgs-button" onClick={onClose}>{t('close')}</button>
      <button type="button" className="sgs-button is-primary" disabled={!demand || saving || Boolean(saved)} onClick={() => void save()}><Save size={15} />{t(saving ? 'demandSaving' : 'demandSave')}</button>
    </>
  );
  return (
    <Dialog icon={<CalendarCheck2 size={19} />} title={t('demandTitle')} subtitle={t('demandSubtitle')} onClose={onClose} footer={footer} t={t} width={640}>
      <p className="sgs-dialog-hint sgs-first">{t('demandHint')}</p>
      {saved && (
        <div className={`sgs-saved ${saved.lines ? '' : 'is-warn'}`} role="status">
          {saved.lines === 0 ? <p>{t('demandOutside')}</p> : (
            <>
              <strong>{t(saved.created ? 'demandSavedTitle' : 'demandSameTitle', saved.version_number, demand?.name ?? '')}</strong>
              <p>{t('demandSavedText', t.n(saved.lines))}</p>
            </>
          )}
        </div>
      )}
      {trouble && <div className="sgs-trouble" role="alert"><strong>{t(demand ? 'demandFailed' : 'rosterFailed')}</strong><p>{trouble}</p></div>}
      {!demand && !trouble && <p className="sgs-none">{t('rosterLoading')}</p>}
      {demand && (
        <div className="sgs-table-scroll ops-scroller sgs-demand">
          <table className="sgs-table">
            <thead>
              <tr>
                <th>{t('colDay')}</th><th>{t('colTime')}</th><th className="is-number">{t('colRooms')}</th>
                {demand.team.map((role) => <th key={role.skill_id} className="is-number">{role.name || role.skill_id}</th>)}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => {
                const first = index === 0 || lines[index - 1].date !== line.date;
                return (
                  <tr key={`${line.date}|${line.start}`} className={`${first ? 'is-first' : ''} ${line.rooms ? '' : 'is-none'}`}>
                    <td>{first && <strong>{t.day(line.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>}</td>
                    <td className="sgs-mono">{line.rooms ? `${clock(line.start)}–${clock(line.end)}` : t('demandNoCases')}</td>
                    <td className="is-number">{t.n(line.rooms)}</td>
                    {line.people.map((people, role) => <td key={demand.team[role].skill_id} className="is-number">{t.n(people)}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}
