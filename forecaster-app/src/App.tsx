import { useEffect, useMemo, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { TopBar } from '../../app-shared/look/TopBar';
import { QuestionProvider } from './components/Questions';
import { Ask, Tabs } from '../../app-shared/look/ui';
import { useItemPlace, useOpenItem } from '../../app-shared/look/useOpenItem';
import { count } from './components/words';
import { buildTimeline } from './data/timeline';
import { useForecaster, type Forecaster } from './data/useForecaster';
import { readForecastType, writeForecastType } from './domain/forecastTypes';
import type { ForecastResult, ForecastType } from './domain/types';
import { AskLosses } from './components/AskLosses';
import { useTranslator, type TextKey, type Translator } from './i18n';
import { Board, FIRST_SORT, Totals, useBoardRows, type Sort } from './views/Board';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { Item, type ItemTab } from './views/Item';
import { StatementTable, StatementWaits } from './views/StatementTable';
import { StatementWhatIf } from './views/StatementWhatIf';
import { Settings } from './views/Settings';
import { RunSentence, SetupPanel, type SetupPart } from './views/Setup';
import { Start } from './views/Start';

/** What the overview of a P&L shows. */
type Overview = 'statement' | 'whatif' | 'lines';

/** What the line beside the button says: a run at work first, then what keeps a run from starting, then how the last one ended. */
function runLine(t: Translator, f: Forecaster): { text: string; tone: 'work' | 'wrong' | 'plain' } {
  const total = f.progress.total || f.selected.length || f.items.length;
  const done = f.status ? Math.min(f.progress.completed, total) : 0;
  if (f.busy) {
    if (f.cancelling || f.status === 'cancel_requested') return { text: t('job.canceling'), tone: 'work' };
    if (f.status === 'queued') return { text: f.progress.queuePosition > 0 ? `${t('job.status_queued')} · ${t('job.queue_position')}: ${count(f.progress.queuePosition, t)}` : t('job.status_queued'), tone: 'work' };
    return { text: t('page.at_work', { done: count(done, t), total: count(total, t) }), tone: 'work' };
  }
  if (f.blocked) return { text: t('job.check_settings'), tone: 'wrong' };
  if (!f.selected.length) return { text: t('dashboard.select_required'), tone: 'wrong' };
  if (f.status) return { text: `${t(`job.status_${f.status}` as TextKey)} · ${count(done, t)}/${count(total, t)}`, tone: f.status === 'failed' ? 'wrong' : 'plain' };
  return { text: t('job.selected_count', { count: count(f.selected.length, t) }), tone: 'plain' };
}

function RunRow({ t, f, onStartOver }: { t: Translator; f: Forecaster; onStartOver: () => void }) {
  const line = runLine(t, f);
  const total = f.progress.total || f.selected.length || 1;
  const share = f.busy ? Math.min(1, f.progress.completed / total) : 0;
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={f.busy || f.blocked || !f.selected.length} onClick={f.run}>{t(f.results?.length ? 'page.run_again' : 'page.run')}</button>
      {f.busy && <button type="button" className="btn line" disabled={!f.canCancel || f.cancelling} onClick={f.cancel}>{t('job.cancel')}</button>}
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        {!!f.results?.length && <button type="button" className="plain" disabled={f.busy || f.exporting} aria-busy={f.exporting} onClick={f.report}>{t('page.report')}</button>}
        <button type="button" className="plain" disabled={f.busy} onClick={onStartOver}>{t('page.start_over')}</button>
      </span>
      {f.busy && <div className={`run-line ${share ? '' : 'is-waiting'}`} role="progressbar" aria-label={t('job.progress')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={f.progress.completed}><i style={{ width: `${share * 100}%` }} /></div>}
    </div>
  );
}

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, setTheme } = useTheme();
  const [type, setTypeState] = useState(readForecastType);
  const setType = (next: ForecastType) => { setTypeState(next); writeForecastType(next); };
  const t = useTranslator(lang, type);
  return <QuestionProvider t={t}><Page t={t} type={type} setType={setType} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} /></QuestionProvider>;
}

function Page({ t, type, setType, lang, setLang, theme, setTheme }: { t: Translator; type: ForecastType; setType: (type: ForecastType) => void } & ReturnType<typeof useLang> & Pick<ReturnType<typeof useTheme>, 'theme' | 'setTheme'>) {
  const f = useForecaster(t);
  const [settings, setSettings] = useState<'open' | 'models' | null>(null);
  const [data, setData] = useState<{ view: DataView; file: File | null } | null>(null);
  const [part, setPart] = useState<SetupPart | null>(null);
  const [startingOver, setStartingOver] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>(FIRST_SORT);
  const [tab, setTab] = useState<ItemTab>('forecast');
  const item = useOpenItem('fcItem');

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const open = () => setSettings('open');
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);

  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  // A P&L stands first as soon as it is there. Until then the accounts show how far the run is.
  const [overview, setOverview] = useState<Overview | null>(null);
  const shownView = overview === 'whatif' && !f.statement ? 'statement' : overview ?? (f.statement ? 'statement' : 'lines');
  const line = useMemo(() => buildTimeline(f.histories, f.results), [f.histories, f.results]);
  const groups = useMemo(() => ({ plan: f.plan, above: f.boardAbove, closed }), [f.plan, f.boardAbove, closed]);
  const { rows, lines } = useBoardRows(f.board, f.type, query, sort, groups);
  // The page of a sum or a ratio opens like that of an item.
  const results = useMemo(() => new Map([...(f.results || []), ...f.calculated].map((result) => [String(result.sku), result])), [f.results, f.calculated]);
  const known = useMemo(() => new Set(results.keys()), [results]);
  const open: ForecastResult | null = (item.sku != null && results.get(item.sku)) || null;
  // Previous and next follow the board as it stands: its order and its search.
  const ready = rows.filter((entry) => results.has(entry.row.sku)).map((entry) => entry.row.sku);
  const place = open ? ready.indexOf(open.sku) : -1;

  const keepPlace = useItemPlace(open?.sku ?? null);
  const openItem = (sku: string) => { keepPlace(); item.open(sku); };

  const board = <Board t={t} f={f} rows={rows} lines={lines} closed={closed} setClosed={setClosed} line={line} openSku={open?.sku ?? null} onOpen={openItem} sort={sort} setSort={setSort} compact={!!open} query={query} setQuery={setQuery} />;
  return (
    <div className={`app ${open ? 'has-item' : ''}`}>
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings('open')} />

      {!f.source ? <Start t={t} type={type} setType={setType} onData={(view, file) => setData({ view, file: file ?? null })} /> : open ? (
        <main className="open-item">
          <aside>{board}</aside>
          <Item t={t} data={open} ratios={f.source.structure?.ratios} method={f.method} tab={tab} onTab={setTab} onBack={item.close} onOpen={openItem} previous={ready[place - 1] ?? null} next={place >= 0 ? ready[place + 1] ?? null : null} place={place >= 0 ? `${count(place + 1, t)} / ${count(ready.length, t)}` : ''} />
        </main>
      ) : (
        <main className="overview">
          <section className="ask" aria-label={t('page.setup')}>
            <RunSentence t={t} f={f} open={part} onOpen={setPart} onData={() => setData({ view: f.source?.mode === 'template' ? 'template' : 'custom', file: null })} />
            {f.drivers.length > 0 && <p className="say-more">{t('sidebar.drivers_used')}: {f.drivers.join(', ')}</p>}
            {f.plan && !!f.source.structure?.groups.length && <p className="say-more">{t('groups.used', { groups: f.source.structure.groups.join(', ') })}</p>}
            {f.heldRates.length > 0 && <p className="say-more">{t('page.rates_held', { lines: f.heldRates.join(', ') })}</p>}
            {t('page.type_note') && <p className="say-more">{t('page.type_note')}</p>}
            {part && !f.busy && <SetupPanel t={t} f={f} part={part} onClose={() => setPart(null)} onSettings={() => setSettings('models')} />}
            <RunRow t={t} f={f} onStartOver={() => setStartingOver(true)} />
          </section>
          <Totals t={t} f={f} />
          {f.isStatement && !!f.results?.length ? (
            <>
              <div className="overview-tabs"><Tabs<Overview> label={t('pnl.views')} prefix="overview" value={shownView} onChange={setOverview} options={[{ value: 'statement', label: t('pnl.tab') }, ...(f.statement ? [{ value: 'whatif' as const, label: t('drivers.whatif') }] : []), { value: 'lines', label: t('pnl.tab_lines') }]} /></div>
              <div role="tabpanel" id={`overview-panel-${shownView}`} aria-labelledby={`overview-tab-${shownView}`}>
                {shownView === 'lines' ? board : shownView === 'whatif' && f.statement ? <StatementWhatIf t={t} table={f.statement} calculated={f.calculated} /> : f.statement ? <StatementTable t={t} table={f.statement} ready={known} onOpen={openItem} /> : <StatementWaits t={t} busy={f.busy || f.totalsOpen} missing={f.statementMissing} failed={f.totalsFailed} />}
              </div>
            </>
          ) : board}
        </main>
      )}

      {data && (
        <DataWindow
          t={t}
          baseUrl={f.baseUrl}
          initial={f.source}
          type={type}
          view={data.view}
          file={data.file}
          onClose={() => setData(null)}
          onConfirm={(source, records) => { f.confirmData(source, records); if (source.forecastType) setType(source.forecastType); setData(null); setQuery(''); setSort(FIRST_SORT); setClosed(new Set()); setOverview(null); window.scrollTo(0, 0); }}
        />
      )}
      {settings && <Settings t={t} f={f} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} toModels={settings === 'models'} onClose={() => setSettings(null)} />}
      {startingOver && <Ask title={t('page.start_over_title')} text={t('page.start_over_text')} yes={t('page.start_over')} no={t('page.confirm_cancel')} onYes={() => { setStartingOver(false); setPart(null); setQuery(''); f.startOver(); }} onClose={() => setStartingOver(false)} />}
      {f.losses && <AskLosses t={t} losses={f.losses} total={f.selected.length} onAnswer={f.settleLosses} onClose={() => f.setLosses(null)} />}
      {f.confirmRerun && <Ask title={t('page.rerun_title')} text={t('dashboard.select_already_run')} yes={t('page.confirm_ok')} no={t('page.confirm_cancel')} onYes={() => { f.setConfirmRerun(false); void f.start(f.selected); }} onClose={() => f.setConfirmRerun(false)} />}
      {f.notice && <Ask title={t('page.notice')} text={f.notice} yes={t('page.ok')} onYes={() => f.setNotice(null)} onClose={() => f.setNotice(null)} />}
    </div>
  );
}
