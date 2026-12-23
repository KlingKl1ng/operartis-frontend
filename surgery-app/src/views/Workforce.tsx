// The link to Workforce Scheduling: choosing a saved roster, and the theatre staff a plan needs in return.
import { useEffect, useMemo, useState } from 'react';
import { Drawer } from '../../../app-shared/look/ui';
import { previewRoster, saveDemand, theatreDemand } from '../api/surgery';
import type { PlanState, Team } from '../data/usePlan';
import { clock, demandLines, nameOf, unlinkRoster, weekday } from '../domain/plan';
import type { RosterPreview, TheatreDemand } from '../domain/types';
import type { Translator } from '../i18n';

const WORKFORCE_PAGE = '/workforce';
const MOST_PER_ROOM = 20;

/** Chooses the saved roster to read, the theatre ward in it and the team of one room, and shows what the roster says before it is used. */
export function RosterWindow({ t, f, onClose }: { t: Translator; f: PlanState; onClose: () => void }) {
  const scenario = f.scenario!;
  const link = scenario.roster;
  const { rosters: list, explain } = f;
  // The roster is read against the input's own limits, whatever is linked now.
  const own = useMemo(() => unlinkRoster(scenario), [scenario]);
  const [chosen, setChosen] = useState<string | null>(link?.roster_id ?? null);
  // `null`: the server proposes the ward with most of the plan's surgeons, and the team from the usual head counts.
  const [ward, setWard] = useState<string | null>(link?.ward_id ?? null);
  const [team, setTeam] = useState<Team | null>(link ? link.team.map(({ skill_id, per_room }) => ({ skill_id, per_room })) : null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);

  const rosters = list?.rosters ?? [];
  // Without a choice yet, the newest roster is looked at first.
  const current = chosen ?? rosters[0]?.roster_id ?? null;
  const pick = (rosterId: string) => {
    if (rosterId === current) return;
    const input = (id: string | null) => rosters.find((item) => item.roster_id === id)?.input_id;
    // Another version of the same input has the same wards and skills; another input starts from the server's proposal.
    if (input(rosterId) !== input(current)) { setWard(null); setTeam(null); }
    setChosen(rosterId);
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
    if (shown) setTeam(shown.skills.map((item) => ({ skill_id: item.id, per_room: item.id === skill ? value : perRoom(item.id) })).filter((role) => role.per_room > 0));
  };
  const surgeonName = (id: string) => nameOf(scenario.surgeons.find((item) => item.id === id), id);
  const use = async () => { if (shown && await f.useRoster(shown.roster.roster_id, shown.ward_id, team ?? shown.team)) onClose(); };

  return (
    <Drawer wide title={t('roster.title')} closeLabel={t('page.close')} onClose={onClose}>
      <p className="drawer-lead">{t('roster.lead')}</p>
      {!list ? <p className={`none ${f.rostersFailed ? 'is-wrong' : ''}`} role="status">{t(f.rostersFailed ? 'notice.connection' : 'roster.loading')}</p>
        : !list.workforce_open ? <p className="none">{t('roster.closed')}</p>
          : !rosters.length ? <div className="none"><p>{t('roster.none')}</p><p><a href={WORKFORCE_PAGE}>{t('roster.open_workforce')}</a></p></div> : (
            <>
              <section>
                <h3 id="roster-list">{t('roster.saved')}</h3>
                <div className="pick" role="radiogroup" aria-labelledby="roster-list">
                  {rosters.map((item) => (
                    <label key={item.roster_id} className={item.roster_id === current ? 'is-on' : undefined}>
                      <input type="radio" name="roster" value={item.roster_id} checked={item.roster_id === current} onChange={() => pick(item.roster_id)} />
                      <span>
                        <strong>{item.name}{item.roster_id === link?.roster_id && <small className="is-goldt"> · {t('roster.in_use')}</small>}</strong>
                        <small>{[t('roster.version', { number: t.number(item.version_number), date: t.dateTime(item.saved_at) }), item.start_date && item.end_date && t('page.period', { from: t.day(item.start_date, 'plain'), to: t.day(item.end_date, 'plain') })].filter(Boolean).join(' · ')}</small>
                        <small><span className={item.legal ? undefined : 'is-wrong'}>{t(item.legal ? 'roster.keeps' : 'roster.breaks')}</span>{item.missing_staff > 0 && ` · ${t('roster.missing', { count: t.number(item.missing_staff) })}`}</small>
                      </span>
                    </label>
                  ))}
                </div>
                {trouble && <div className="callout is-wrong" role="alert"><p><strong>{t('notice.roster_error')}</strong></p><p>{trouble}</p></div>}
              </section>
              {shown && (
                <>
                  <section>
                    <label className="field"><span>{t('roster.ward')}</span>
                      <select value={shown.ward_id} onChange={(event) => { setWard(event.target.value); setTeam(null); }}>
                        {shown.wards.map((item) => <option key={item.id} value={item.id}>{t('roster.ward_option', { name: nameOf(item, item.id), count: t.number(item.surgeons) })}</option>)}
                      </select>
                    </label>
                  </section>
                  <section>
                    <h3>{t('roster.team')}</h3>
                    <ul className="team">
                      {shown.skills.map((skill) => (
                        <li key={skill.id}>
                          <label htmlFor={`team-${skill.id}`}><strong>{nameOf(skill, skill.id)}</strong><small>{skill.surgeons > 0 && perRoom(skill.id) === 0 ? t('roster.team_surgeons') : t('roster.team_usual', { count: t.number(skill.people) })}</small></label>
                          <input id={`team-${skill.id}`} type="number" min={0} max={MOST_PER_ROOM} step={1} value={perRoom(skill.id)} onChange={(event) => setRole(skill.id, Math.max(0, Math.min(MOST_PER_ROOM, Math.round(Number(event.target.value) || 0))))} />
                        </li>
                      ))}
                    </ul>
                    <p className="note">{t('roster.team_hint')}</p>
                  </section>
                  <section>
                    <h3>{t('roster.says')}</h3>
                    <p className={shown.unmatched.length ? 'is-goldt' : undefined}>{shown.unmatched.length ? t('roster.matched_some', { count: t.number(shown.matched.length), all: t.number(scenario.surgeons.length), names: shown.unmatched.map(surgeonName).join(', ') }) : t('roster.matched_all', { count: t.number(shown.matched.length) })}</p>
                    <p className={shown.days_covered ? undefined : 'is-goldt'}>{!shown.days_covered ? t('roster.days_none') : shown.days_outside ? t('roster.days_some', { count: t.number(shown.days_covered), all: t.number(scenario.days), from: t.day(shown.first_day!, 'plain'), to: t.day(shown.last_day!, 'plain') }) : t('roster.days_all', { count: t.number(shown.days_covered) })}</p>
                    {shown.days.length > 0 && (
                      <div className="scroll">
                        <table className="figures roster-days">
                          <thead><tr><td />{shown.days.map((day) => <th key={day.date} scope="col" className={`num ${weekday(day.date) >= 5 ? 'is-weekend' : ''}`}>{t.day(day.date, 'weekday')}<br />{t.day(day.date, 'plain')}</th>)}</tr></thead>
                          <tbody>
                            <tr><th scope="row">{t('roster.on_duty')}</th>{shown.days.map((day) => <td key={day.date} className={`num ${weekday(day.date) >= 5 ? 'is-weekend' : ''}`}>{t.number(day.surgeons)}</td>)}</tr>
                            <tr><th scope="row">{t('roster.rooms')}</th>{shown.days.map((day) => <td key={day.date} className={`num ${weekday(day.date) >= 5 ? 'is-weekend' : ''}`}>{day.rooms === null ? '–' : t.number(day.rooms)}</td>)}</tr>
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          )}
      <div className="acts drawer-acts">
        <button type="button" className="btn dark" disabled={f.busy || !shown} aria-busy={f.linking} onClick={() => { void use(); }}>{t('roster.use')}</button>
        {link && <button type="button" className="btn line" disabled={f.busy} onClick={() => { onClose(); f.removeRoster(); }}>{t('roster.remove')}</button>}
      </div>
    </Drawer>
  );
}

type Saved = { version_number: number; created: boolean; lines: number };

/** The theatre staff the plan on the page needs, and the way to hand it to Workforce Scheduling as a new version of the input. */
export function DemandWindow({ t, f, onClose }: { t: Translator; f: PlanState; onClose: () => void }) {
  const { explain } = f;
  const [demand, setDemand] = useState<TheatreDemand | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  // Read once, for the plan as it stood when the window opened.
  useEffect(() => {
    let live = true;
    theatreDemand(f.scenario!, f.rows).then((answer) => { if (live) setDemand(answer); }).catch((problem) => { if (live) setTrouble(explain(problem)); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = useMemo(() => (demand ? demandLines(demand) : []), [demand]);
  const save = async () => {
    if (!demand || saving) return;
    setSaving(true);
    setTrouble(null);
    try { setSaved(await saveDemand(demand)); } catch (problem) { setTrouble(explain(problem)); } finally { setSaving(false); }
  };
  return (
    <Drawer wide title={t('demand.title')} closeLabel={t('page.close')} onClose={onClose}>
      <p>{t('demand.lead')}</p>
      {saved && (
        <div className={`callout ${saved.lines ? 'is-gold' : 'is-wrong'}`} role="status">
          {!saved.lines ? <p>{t('demand.outside')}</p> : (
            <>
              <p><strong>{t(saved.created ? 'demand.saved' : 'demand.same', { number: t.number(saved.version_number), name: demand?.name ?? '' })}</strong></p>
              <p>{t('demand.saved_text', { count: t.number(saved.lines) })}</p>
              <p><a href={WORKFORCE_PAGE}>{t('roster.open_workforce')}</a></p>
            </>
          )}
        </div>
      )}
      {trouble && <div className="callout is-wrong" role="alert"><p><strong>{t(demand ? 'notice.demand_error' : 'notice.roster_error')}</strong></p><p>{trouble}</p></div>}
      {!demand && !trouble && <p className="none" role="status">{t('demand.loading')}</p>}
      {demand && (
        <>
          <div className="acts"><button type="button" className="btn dark" disabled={saving || saved !== null} aria-busy={saving} onClick={() => { void save(); }}>{t(saving ? 'demand.saving' : 'demand.save')}</button></div>
          <div className="scroll">
            <table className="figures demand">
              <thead><tr><th scope="col">{t('demand.day')}</th><th scope="col">{t('demand.time')}</th><th scope="col" className="num">{t('demand.rooms')}</th>{demand.team.map((role) => <th key={role.skill_id} scope="col" className="num">{role.name || role.skill_id}</th>)}</tr></thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={`${line.date}|${line.start}`} className={lines[index + 1]?.date === line.date ? 'is-more' : undefined}>
                    <th scope="row">{lines[index - 1]?.date === line.date ? <span className="sr">{t.day(line.date)}</span> : t.day(line.date)}</th>
                    <td>{line.rooms ? `${clock(line.start)}–${clock(line.end)}` : t('demand.no_cases')}</td>
                    <td className="num">{line.rooms ? t.number(line.rooms) : ''}</td>
                    {line.people.map((people, role) => <td key={demand.team[role].skill_id} className="num">{line.rooms ? t.number(people) : ''}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Drawer>
  );
}
