import { useMemo } from 'react';
import type { AuditEvent, Run } from '../../api/types';
import { DELETED } from '../../domain/notices';
import type { Translator } from '../../i18n';
import { jobName } from '../Activity';
import { Exactly, Head, Loaded, State, stateName, ToolLink, When } from '../Parts';
import type { Page } from '../shared';
import { Table, type Column } from '../Table';

const who = (t: Translator, email?: string | null) => (email === DELETED ? t('users.deleted') : email || t('page.nothing'));

/** The latest runs of everybody. */
export function Runs({ t, account }: Page) {
  const columns = useMemo((): Array<Column<Run>> => [
    { id: 'tool', head: t('table.tool'), by: (run) => `${t.tool(run.module)} ${jobName(t, run.job_type)}`, cell: (run) => <><ToolLink t={t} module={run.module} /><small>{jobName(t, run.job_type)}</small></> },
    { id: 'source', head: t('table.source'), by: (run) => t.maybe(`stats.source_${run.source}`, run.source), cell: (run) => t.maybe(`stats.source_${run.source}`, run.source) },
    { id: 'person', head: t('table.person'), long: true, by: (run) => run.user_email, cell: (run) => who(t, run.user_email) },
    { id: 'status', head: t('table.status'), by: (run) => stateName(t, run.status), cell: (run) => <State t={t} status={run.status} /> },
    { id: 'progress', head: t('table.progress'), num: true, by: (run) => run.progress || 0, cell: (run) => t.percent(run.progress || 0) },
    { id: 'file', head: t('table.input'), long: true, by: (run) => run.input_filename, cell: (run) => run.input_filename || t('page.nothing') },
    { id: 'created', head: t('table.created'), by: (run) => run.created_at, cell: (run) => <Exactly t={t} at={run.created_at} /> },
    { id: 'expires', head: t('table.expires'), by: (run) => run.expires_at, cell: (run) => <When t={t} at={run.expires_at} /> },
  ], [t]);
  return (
    <>
      <Head title={t('runs.title')}>{t('runs.lead')}</Head>
      <Loaded t={t} account={account} part="allRuns">{(runs) => <Table t={t} label={t('runs.title')} rows={runs} columns={columns} id={(run) => run.id} none={t('runs.none')} />}</Loaded>
    </>
  );
}

/** What was noted about an event, as "name: value". */
export function detailText(t: Translator, details: AuditEvent['details']): string {
  const value = (one: unknown): string => (one === DELETED ? t('users.deleted') : Array.isArray(one) ? one.map(value).join(', ') : one && typeof one === 'object' ? JSON.stringify(one) : String(one));
  return Object.entries(details ?? {}).filter(([, one]) => one !== null && one !== '').map(([name, one]) => `${name.replace(/_/g, ' ')}: ${value(one)}`).join('; ');
}

export function Audit({ t, account }: Page) {
  const columns = useMemo((): Array<Column<AuditEvent>> => {
    const name = (event: AuditEvent) => t.maybe(`event.${event.event_type}`, event.event_type.replace(/_/g, ' '));
    return [
      { id: 'event', head: t('table.event'), by: name, cell: (event) => <b>{name(event)}</b> },
      { id: 'person', head: t('table.person'), long: true, by: (event) => event.user_email, cell: (event) => who(t, event.user_email) },
      { id: 'details', head: t('table.details'), long: true, by: (event) => detailText(t, event.details), cell: (event) => detailText(t, event.details) || t('page.nothing') },
      { id: 'when', head: t('table.when'), by: (event) => event.created_at, cell: (event) => <Exactly t={t} at={event.created_at} /> },
    ];
  }, [t]);
  return (
    <>
      <Head title={t('audit.title')}>{t('audit.lead')}</Head>
      <Loaded t={t} account={account} part="audit">{(events) => <Table t={t} label={t('audit.title')} rows={events} columns={columns} id={(event) => event.id} none={t('audit.none')} />}</Loaded>
    </>
  );
}
