import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { requests } from '../api/client';
import type { Run } from '../api/types';
import { link } from '../data/useRoute';
import { completion, nameOf } from '../domain/people';
import { at } from '../domain/route';
import { duration, isGoing, period, type Period } from '../domain/runs';
import { keepZone, zoneQuestion } from '../domain/time';
import { byUse, usageOf, type Tool, type Usage } from '../domain/tools';
import type { Translator } from '../i18n';
import { Loaded, State, stateName, ToolLink, When } from './Parts';
import { RunsChart } from './RunsChart';
import type { Page } from './shared';
import { Table, type Column } from './Table';

const RUNS = at('notifications', { filter: 'module-runs' });
const Go = ({ to, title, wrong, children }: { to: Parameters<typeof link>[0]; title: string; wrong?: boolean; children: ReactNode }) => <a className={`word ${wrong ? 'is-wrong' : ''}`} href={link(to)} title={title}>{children}</a>;

/** The last weeks in one sentence; its underlined words lead to what they speak of. */
function Say({ t, name, now }: { t: Translator; name: string; now: Period }) {
  if (!now.total && !now.files) return <Sentence text={t('overview.say_new')} parts={{ name }} />;
  const few = (count: number, words: 'active' | 'files') => t(`overview.${words}_${count === 0 ? 'none' : count === 1 ? 'one' : 'many'}`, { count: t.number(count) });
  const rate = now.rate === null ? t('overview.rate_none') : now.rate === 100 && !now.failed ? t('overview.rate_all') : t('overview.rate_some', { percent: t.percent(now.rate) });
  const showRuns = t('overview.open_runs');
  return (
    <Sentence
      text={t(now.runs ? 'overview.say' : 'overview.say_quiet')}
      parts={{
        name,
        days: t.number(now.days),
        runs: now.total ? <Go to={RUNS} title={showRuns}>{now.runs ? t.count('run', now.runs) : t('overview.no_runs')}</Go> : t('overview.no_runs'),
        // Only what there is something to see of is a link.
        rate: now.failed ? <Go to={RUNS} title={showRuns} wrong>{rate}</Go> : rate,
        active: now.active ? <Go to={RUNS} title={showRuns}>{few(now.active, 'active')}</Go> : few(0, 'active'),
        files: now.files ? <Go to={at('reports')} title={t('overview.open_files')}>{few(now.files, 'files')}</Go> : few(0, 'files'),
      }}
    />
  );
}

/** What stands behind the sentence, in one quiet line. */
export function behind(t: Translator, now: Period): string {
  const days = t.number(now.days);
  const facts = [
    now.change !== null && t(now.change > 0 ? 'overview.more' : now.change < 0 ? 'overview.fewer' : 'overview.same', { percent: t.percent(Math.abs(now.change)), days }),
    now.finished > 0 && t('overview.finished', { completed: t.number(now.completed), finished: t.number(now.finished) }),
    now.rateChange && t(now.rateChange > 0 ? 'overview.rate_up' : 'overview.rate_down', { points: t.number(Math.abs(now.rateChange)) }),
    t('overview.total', { count: t.number(now.total) }),
    t('overview.kept', { days: t.number(now.kept) }),
  ].filter((fact): fact is string => !!fact);
  return facts.join(' · ');
}

function ToolList({ t, tools, usage }: { t: Translator; tools: Tool[]; usage: Usage }) {
  return (
    <ul className="tool-list">
      {byUse(tools, usage, (tool) => t(`tool.${tool}`), t.lang).map((tool) => (
        <li key={tool.id}><a href={tool.href}><span><strong>{t(`tool.${tool.id}`)}</strong><Marks t={t} tool={tool} usage={usage} /></span><ArrowRight size={20} aria-hidden="true" /></a></li>
      ))}
    </ul>
  );
}
/** "Last used" and "Most used", where they say something: with one tool in use both would be the same. */
export function Marks({ t, tool, usage }: { t: Translator; tool: Tool; usage: Usage }) {
  return <>{usage.last === tool.id && <small className="mark is-last" title={t('tools.last_note')}>{t('tools.last')}</small>}{usage.most.has(tool.id) && <small className="mark" title={t('tools.most_note')}>{t('tools.most')}</small>}</>;
}

export function recentColumns(t: Translator): Array<Column<Run>> {
  return [
    { id: 'tool', head: t('table.tool'), by: (run) => t.tool(run.module), cell: (run) => <ToolLink t={t} module={run.module} /> },
    { id: 'status', head: t('table.status'), by: (run) => stateName(t, run.status), cell: (run) => <State t={t} status={run.status} /> },
    { id: 'duration', head: t('table.duration'), num: true, by: (run) => duration(run), cell: (run) => (isGoing(run) ? t.percent(run.progress || 0) : duration(run) === null ? t('page.nothing') : t.duration(duration(run)!)) },
    { id: 'input', head: t('table.input'), long: true, by: (run) => run.input_filename, cell: (run) => run.input_filename || t('page.nothing') },
    { id: 'created', head: t('table.created'), by: (run) => run.created_at, cell: (run) => <When t={t} at={run.created_at} /> },
    { id: 'expires', head: t('table.expires'), by: (run) => run.expires_at, cell: (run) => <When t={t} at={run.expires_at} /> },
  ];
}

/** The time zone of the profile and the one of the device disagree. */
function ZoneQuestion({ t, account, tell }: Page) {
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState(false);
  const question = zoneQuestion(account.data.me ?? null);
  if (kept || !question) return null;
  const change = async () => {
    setBusy(true);
    tell('');
    try { account.put('me', await requests.saveProfile({ timezone: '' })); void account.reload(['overview']); } catch (error) { tell(t.error(error, 'profile.not_saved'), true); }
    setBusy(false);
  };
  return (
    <div className="callout" role="note">
      <p>{t('overview.zone', question)}</p>
      <div className="acts">
        <button type="button" className="btn dark small" disabled={busy} onClick={change}>{t('overview.zone_device')}</button>
        <button type="button" className="plain" onClick={() => { keepZone(question); setKept(true); }}>{t('overview.zone_keep', { saved: question.saved })}</button>
      </div>
    </div>
  );
}

export function Overview(page: Page) {
  const { t, account, go } = page;
  const { me, overview, statistics, runs } = account.data;
  const usage = useMemo(() => usageOf(statistics), [statistics]);
  const columns = useMemo(() => recentColumns(t), [t]);
  if (!me) return null;
  const now = overview && period(overview);
  const fresh = now && !now.total && !now.files;
  const profile = completion(me);
  return (
    <>
      <div className="hello" data-title tabIndex={-1}>
        {now ? <Say t={t} name={nameOf(me)} now={now} /> : <Sentence text={t('overview.say_name')} parts={{ name: nameOf(me) }} />}
        {now ? !fresh && <p className="say-more">{behind(t, now)}</p> : <Loaded t={t} account={account} part="overview">{() => null}</Loaded>}
        <ZoneQuestion {...page} />
      </div>
      <div className={`hello-cols ${fresh ? 'is-fresh' : ''}`}>
        <section className="block" aria-label={t('overview.tools')}>
          <div className="setup-line"><h3>{t('overview.tools')}</h3><a className="plain" href={link(at('modules'))}>{t('overview.all_tools')}</a></div>
          <ToolList t={t} tools={account.tools} usage={usage} />
        </section>
        {!fresh && (
          <section className="block" aria-label={t('overview.chart')}>
            <h3>{t('overview.chart')}</h3>
            <Loaded t={t} account={account} part="overview">{(value) => <RunsChart t={t} overview={value} />}</Loaded>
          </section>
        )}
      </div>
      {!(fresh && runs && !runs.length) && (
        <section className="block" aria-label={t('overview.recent')}>
          <div className="setup-line"><h3>{t('overview.recent')}</h3><a className="plain" href={link(RUNS)}>{t('overview.all_runs')}</a></div>
          <Loaded t={t} account={account} part="runs">{(value) => (
            <Table t={t} label={t('overview.recent')} rows={value.slice(0, 5)} columns={columns} id={(run) => run.id} none={t('activity.none_module-runs')} onRow={(run) => go(at('notifications', { filter: 'module-runs', focus: `job:${run.id}` }))} />
          )}</Loaded>
        </section>
      )}
      {profile.missing.length > 0 && (
        <p className="nudge">
          {t('overview.profile', { percent: t.percent(profile.percent), fields: profile.missing.map((field) => t(`profile.${field}`)).join(', ') })}
          {' '}<a className="plain" href={link(at('profile'))}>{t('overview.profile_open')}</a>
        </p>
      )}
    </>
  );
}
