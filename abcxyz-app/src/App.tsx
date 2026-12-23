import { useEffect, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { Appearance } from '../../app-shared/look/Appearance';
import { TopBar } from '../../app-shared/look/TopBar';
import { Ask, Drawer } from '../../app-shared/look/ui';
import { useAnalysis, type Analyzer } from './data/useAnalysis';
import { FIRST_SORT, type Sort } from './domain/list';
import type { ClassCode } from './domain/types';
import { useTranslator, type Translator } from './i18n';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { List, type Narrow } from './views/List';
import { Meaning } from './views/Meaning';
import { Results } from './views/Results';
import { RunSentence, SetupPanel, type SetupPart } from './views/Setup';
import { Start } from './views/Start';

const EVERYTHING: Narrow = { code: null, top: null };

/** The data in use in one line: its periods, and whether it is in the library. */
function facts(t: Translator, f: Analyzer): string {
  const source = f.source!;
  const names = source.mapping.data.map((index) => source.headers[index]);
  const periods = names.length === 1 ? t('page.facts_one', { first: names[0] }) : t('page.facts', { periods: t.number(names.length), first: names[0], last: names.at(-1)! });
  return source.mode === 'template' ? periods : `${periods} · ${t(source.versionId ? 'page.facts_saved' : 'page.facts_not_saved')}`;
}

function RunRow({ t, f, onStartOver }: { t: Translator; f: Analyzer; onStartOver: () => void }) {
  const line = f.busy ? { text: t('page.working'), tone: 'work' } : f.failed ? { text: t('page.failed'), tone: 'wrong' } : f.items.length ? { text: t('page.done', { count: t.number(f.items.length) }), tone: 'plain' } : { text: t('page.ready'), tone: 'plain' };
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={f.busy} onClick={f.run}>{t(f.items.length ? 'page.run_again' : 'page.run')}</button>
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        {f.items.length > 0 && <button type="button" className="plain" disabled={f.busy || f.exporting} aria-busy={f.exporting} onClick={f.report}>{t('page.report')}</button>}
        <button type="button" className="plain" disabled={f.busy} onClick={onStartOver}>{t('page.start_over')}</button>
      </span>
      {f.busy && <div className="run-line is-waiting" role="progressbar" aria-label={t('page.working')}><i /></div>}
    </div>
  );
}

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, setTheme } = useTheme();
  const t = useTranslator(lang);
  const f = useAnalysis(t);
  const [settings, setSettings] = useState(false);
  const [data, setData] = useState<{ view: DataView; file: File | null } | null>(null);
  const [part, setPart] = useState<SetupPart | null>(null);
  const [startingOver, setStartingOver] = useState(false);
  const [meaning, setMeaning] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>(FIRST_SORT);
  const [narrow, setNarrow] = useState<Narrow>(EVERYTHING);

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const open = () => setSettings(true);
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);

  // A choice in the picture narrows the list and leads there, for the eye and for the keyboard.
  const lead = () => requestAnimationFrame(() => {
    document.getElementById('items')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    document.getElementById('items-title')?.focus({ preventScroll: true });
  });
  const choose = (code: ClassCode | null) => { setNarrow({ code, top: null }); if (code) lead(); };
  const fresh = () => { setQuery(''); setSort(FIRST_SORT); setNarrow(EVERYTHING); };

  return (
    <div className="app">
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings(true)} />

      {!f.source ? <Start t={t} onData={(view, file) => setData({ view, file: file ?? null })} /> : (
        <main className="overview">
          <section className="ask" aria-label={t('setup.title')}>
            <RunSentence t={t} f={f} open={part} onOpen={setPart} onData={() => setData({ view: f.source!.mode, file: null })} />
            <p className="say-more">{facts(t, f)}</p>
            {part && !f.busy && <SetupPanel t={t} f={f} part={part} onClose={() => setPart(null)} />}
            <RunRow t={t} f={f} onStartOver={() => setStartingOver(true)} />
          </section>
          {f.items.length > 0 && <Results t={t} f={f} chosen={narrow.code} onChoose={choose} onCut={(cut) => { setNarrow({ code: null, top: cut.count }); setSort({ key: 'cumPct', down: false }); lead(); }} onMeaning={() => setMeaning(true)} />}
          <List t={t} f={f} narrow={narrow} onNarrow={setNarrow} query={query} setQuery={setQuery} sort={sort} setSort={setSort} />
        </main>
      )}

      {data && <DataWindow t={t} initial={f.source} view={data.view} file={data.file} onClose={() => setData(null)} onForget={f.forget} onConfirm={(source) => { f.confirmData(source); setData(null); fresh(); window.scrollTo(0, 0); }} />}
      {meaning && <Meaning t={t} limits={f.limits} onClose={() => setMeaning(false)} />}
      {settings && (
        <Drawer title={t('settings.title')} closeLabel={t('page.close')} onClose={() => setSettings(false)}>
          <Appearance words={{ language: t('settings.language'), appearance: t('settings.appearance'), light: t('settings.light'), dark: t('settings.dark'), system: t('settings.system') }} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
        </Drawer>
      )}
      {startingOver && <Ask title={t('page.start_over_title')} text={t('page.start_over_text')} yes={t('page.start_over')} no={t('page.go_back')} onYes={() => { setStartingOver(false); setPart(null); fresh(); f.startOver(); }} onClose={() => setStartingOver(false)} />}
      {f.notice && <Ask title={t('page.notice')} text={f.notice} yes={t('page.ok')} onYes={() => f.setNotice(null)} onClose={() => f.setNotice(null)} />}
    </div>
  );
}
