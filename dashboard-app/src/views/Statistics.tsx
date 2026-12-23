import { useMemo } from 'react';
import type { Counts, Run, Statistics as Figures } from '../api/types';
import { stateOf } from '../domain/runs';
import type { Translator } from '../i18n';
import { State, stateName, States, ToolLink, When } from './Parts';
import { Table, type Column } from './Table';

type Row = Figures['modules'][number];
type Source = Figures['sources'][number];

const sourceName = (t: Translator, source: string) => t.maybe(`stats.source_${source}`, source);
const split = (t: Translator, sources: Record<string, number>) => t('stats.split', { app: t.number(sources.app ?? 0), api: t.number(sources.api ?? 0) });

const countOf = (statuses: Counts, state: string) => Object.entries(statuses).reduce((sum, [status, value]) => sum + (stateOf(status) === state ? value : 0), 0);
/** Runs, and how they ended. Waiting and running ones get their columns when there are any. */
function figureColumns<Item extends { total: number; statuses: Counts }>(t: Translator, all: Counts): Array<Column<Item>> {
  const states = ['queued', 'processing', 'completed', 'failed', 'canceled'].filter((state, index) => index > 1 || countOf(all, state) > 0);
  return [
    { id: 'total', head: t('stats.total'), num: true, by: (row) => row.total, cell: (row) => t.number(row.total) },
    ...states.map((state): Column<Item> => ({ id: state, head: t.maybe(`state.${state}`, state), num: true, by: (row) => countOf(row.statuses, state), cell: (row) => t.number(countOf(row.statuses, state)) })),
  ];
}

/** All stored runs of one person in figures: how they ended, by tool, and the latest ones. */
export function Statistics({ t, figures, title }: { t: Translator; figures: Figures; title: string }) {
  const [sourceColumns, tools, runs] = useMemo((): [Array<Column<Source>>, Array<Column<Row>>, Array<Column<Run>>] => [
    [{ id: 'source', head: t('table.source'), by: (row) => sourceName(t, row.source), cell: (row) => <b>{sourceName(t, row.source)}</b> }, ...figureColumns<Source>(t, figures.statuses)],
    [
      { id: 'tool', head: t('table.tool'), by: (row) => t.tool(row.module), cell: (row) => <ToolLink t={t} module={row.module} /> },
      ...figureColumns<Row>(t, figures.statuses),
      { id: 'app', head: sourceName(t, 'app'), num: true, by: (row) => row.sources.app ?? 0, cell: (row) => t.number(row.sources.app ?? 0) },
      { id: 'api', head: sourceName(t, 'api'), num: true, by: (row) => row.sources.api ?? 0, cell: (row) => t.number(row.sources.api ?? 0) },
      { id: 'last', head: t('table.last_used'), by: (row) => row.last_run_at, cell: (row) => <When t={t} at={row.last_run_at} /> },
    ],
    [
      { id: 'tool', head: t('table.tool'), by: (run) => t.tool(run.module), cell: (run) => <ToolLink t={t} module={run.module} /> },
      { id: 'source', head: t('table.source'), by: (run) => sourceName(t, run.source), cell: (run) => sourceName(t, run.source) },
      { id: 'status', head: t('table.status'), by: (run) => stateName(t, run.status), cell: (run) => <State t={t} status={run.status} /> },
      { id: 'progress', head: t('table.progress'), num: true, by: (run) => run.progress || 0, cell: (run) => t.percent(run.progress || 0) },
      { id: 'file', head: t('table.input'), long: true, by: (run) => run.input_filename, cell: (run) => run.input_filename || t('page.nothing') },
      { id: 'created', head: t('table.created'), by: (run) => run.created_at, cell: (run) => <When t={t} at={run.created_at} /> },
    ],
  ], [t, figures.statuses]);
  const { total } = figures;
  const sources = Object.fromEntries(figures.sources.map((source) => [source.source, source.total]));
  return (
    <>
      <section className="block" aria-label={title}>
        <h3>{title}</h3>
        {total > 0 && <p className="note">{t(total === 1 ? 'stats.runs_one' : 'stats.runs_many', { count: t.number(total), sources: split(t, sources) })}</p>}
        <States t={t} counts={figures.statuses} none={t('stats.none')} />
        {figures.sources.filter((source) => source.total > 0).length > 1 && <div className="by-source"><Table t={t} label={t('table.source')} rows={figures.sources} columns={sourceColumns} id={(row) => row.source} none={t('stats.none')} /></div>}
      </section>
      {total > 0 && (
        <>
          <section className="block" aria-label={t('stats.by_tool')}><h3>{t('stats.by_tool')}</h3><Table t={t} label={t('stats.by_tool')} rows={figures.modules} columns={tools} id={(row) => row.module} none={t('stats.none')} first={{ column: 'total', direction: 'descending' }} /></section>
          <section className="block" aria-label={t('stats.recent')}><h3>{t('stats.recent')}</h3><Table t={t} label={t('stats.recent')} rows={figures.recent_jobs} columns={runs} id={(run) => run.id} none={t('stats.none')} first={{ column: 'created', direction: 'descending' }} /></section>
        </>
      )}
    </>
  );
}
