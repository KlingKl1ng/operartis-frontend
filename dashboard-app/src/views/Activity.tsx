import { useEffect, useMemo } from 'react';
import { Choice } from '../../../app-shared/look/ui';
import { entries, type Entry } from '../domain/notices';
import { at, FILTERS } from '../domain/route';
import { duration, isGoing } from '../domain/runs';
import { noticeLink, noticeWords } from './notice';
import { Head, Loaded, State, stateName, ToolLink, When } from './Parts';
import type { Page } from './shared';
import { Table, type Column } from './Table';
import type { Translator } from '../i18n';

/** What kind of run it was: "Routes", "Forecast". */
export const jobName = (t: Translator, type: string) => t.maybe(`job.${type}`, type.replace(/_/g, ' '));

function columnsFor(t: Translator): Array<Column<Entry>> {
  return [
    { id: 'what', head: t('table.type'), by: ({ run, notice }) => (run ? t('activity.run') : t.maybe(`kind.${notice.category}`, t('activity.message'))), cell: ({ run, notice }) => (run ? t('activity.run') : t.maybe(`kind.${notice.category}`, t('activity.message'))) },
    { id: 'subject', head: t('table.event'), long: true, by: ({ run, notice }) => (run ? t.tool(run.module) : noticeWords(t, notice).title), cell: ({ run, notice }) => (run ? <b><ToolLink t={t} module={run.module} /></b> : <b>{noticeWords(t, notice).title}</b>) },
    { id: 'status', head: t('table.status'), by: ({ run, notice }) => (run ? stateName(t, run.status) : t.maybe(`severity.${notice.severity}`, notice.severity)), cell: ({ run, notice }) => (run ? <State t={t} status={run.status} /> : <span className={`state is-${notice.severity}`}><i aria-hidden="true" />{t.maybe(`severity.${notice.severity}`, notice.severity)}</span>) },
    {
      id: 'details', head: t('table.details'), long: true,
      by: ({ run, notice }) => (run ? `${jobName(t, run.job_type)} ${run.input_filename ?? ''}` : noticeWords(t, notice).text),
      cell: ({ run, notice }) => {
        if (!run) {
          const to = noticeLink(notice);
          return <>{noticeWords(t, notice).text}{to && <> <a className="plain" href={to} {...(to.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{t('activity.link')}</a></>}</>;
        }
        const took = duration(run);
        return <>{jobName(t, run.job_type)}, {run.input_filename || t('activity.no_input')}{isGoing(run) ? ` (${t.percent(run.progress || 0)})` : took !== null && ` (${t.duration(took)})`}{run.error_text && <small className="is-wrong">{run.error_text}</small>}</>;
      },
    },
    { id: 'when', head: t('table.when'), by: ({ time }) => time, cell: ({ run, notice }) => <When t={t} at={run ? run.updated_at || run.created_at : notice.created_at} /> },
  ];
}

/** Runs and messages in one list. An entry named in the address is shown and marked. */
export function Activity({ t, account, route, swap }: Page) {
  const { runs, notices } = account.data;
  const list = useMemo(() => (runs && notices ? entries(runs, notices.notifications, route.filter) : null), [runs, notices, route.filter]);
  const columns = useMemo(() => columnsFor(t), [t]);
  const { focus } = route;
  const there = !!list?.some((entry) => entry.key === focus);
  useEffect(() => { if (focus && there) document.getElementById(`row-${focus}`)?.scrollIntoView({ block: 'center' }); }, [focus, there, route]);
  return (
    <>
      <Head title={t('activity.title')}>{t('activity.lead')}</Head>
      <Choice label={t('activity.filter')} value={route.filter} options={FILTERS.map((value) => ({ value, label: t(`activity.filter_${value}`) }))} onChange={(filter) => swap(at('notifications', { filter }))} />
      {focus && list && !there && <p className="callout" role="status">{t('activity.gone')}</p>}
      {list ? <Table t={t} label={t('activity.title')} rows={list} columns={columns} id={(entry) => entry.key} none={t(`activity.none_${route.filter}`)} marked={focus} />
        : <Loaded t={t} account={account} part={account.failed.runs ? 'runs' : 'notices'}>{() => <p className="none is-loading">{t('page.loading')}</p>}</Loaded>}
    </>
  );
}
