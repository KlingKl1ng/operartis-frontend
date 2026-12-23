import { useEffect, useMemo, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { Appearance } from '../../app-shared/look/Appearance';
import { TopBar } from '../../app-shared/look/TopBar';
import { Ask, Drawer } from '../../app-shared/look/ui';
import { useItemPlace, useOpenItem } from '../../app-shared/look/useOpenItem';
import { useOptimizer, type Optimizer } from './data/useOptimizer';
import { shownProducts, type Sort } from './domain/products';
import type { HelpTopic } from './i18n/help';
import { useTranslator, type Translator } from './i18n';
import { Board, Totals } from './views/Board';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { Help } from './views/Help';
import { Item } from './views/Item';
import type { RunView } from './views/ItemRun';
import { Parameters } from './views/Parameters';
import { Callouts, RunRow, SaveWindow, Told, UpdateWindow } from './views/Run';
import { RunSentence, SetupPanel, type SetupPart } from './views/Setup';
import { Start } from './views/Start';

/** The input in one line: how far its forecast reaches, whether it is saved, and what it assumes about the errors. */
function facts(t: Translator, f: Optimizer): string {
  const days = Math.max(0, ...f.products.map((product) => product.forecastDays));
  const { params, mixed } = f.settings;
  return [
    t('page.forecast_days', { days: t.days(days) }),
    !f.saved ? t('page.not_saved') : t(f.dirty ? 'page.saved_changed' : 'page.saved', { number: t.number(f.saved.versionNumber) }),
    ...(!mixed.errorPersistence && params.errorPersistence > 0 ? [t('page.persistence', { value: t.number(params.errorPersistence, 0, 2) })] : []),
  ].join(' · ');
}

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, setTheme } = useTheme();
  const t = useTranslator(lang);
  const item = useOpenItem('ivItem');
  const f = useOptimizer(t, item.sku);
  const [settings, setSettings] = useState(false);
  const [data, setData] = useState<{ view: DataView; file: File | null } | null>(null);
  const [part, setPart] = useState<SetupPart | null>(null);
  const [window_, setWindow] = useState<'save' | 'update' | 'startOver' | null>(null);
  const [help, setHelp] = useState<HelpTopic | null>(null);
  const [fromProduct, setFromProduct] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort | null>(null);
  const [onlyBelow, setOnlyBelow] = useState(false);
  const [view, setView] = useState<RunView>('chart');
  const [speed, setSpeed] = useState(2);

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const open = () => setSettings(true);
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);

  // A new input starts with its board, unsorted and whole.
  const [input, setInput] = useState(f.shownInput);
  if (input !== f.shownInput) { setInput(f.shownInput); setQuery(''); setSort(null); setOnlyBelow(false); setPart(null); }
  const single = f.skus.length === 1;
  const open = !single && item.sku !== null && f.skus.includes(item.sku) ? item.sku : null;
  useEffect(() => { if (item.sku !== null) item.close(); window.scrollTo(0, 0); }, [f.shownInput]); // eslint-disable-line react-hooks/exhaustive-deps

  // The filter ends by itself when no product is below its target any more.
  const anyBelow = f.products.some((product) => product.row && !product.row.reached);
  const narrowed = onlyBelow && anyBelow;
  const shown = useMemo(() => shownProducts(f.products, sort, narrowed, query), [f.products, sort, narrowed, query]);
  // Previous and next follow the board as it stands, unless the open product is not on it.
  const onBoard = shown.map((product) => product.sku);
  const line = open && onBoard.includes(open) ? onBoard : f.skus;
  const at = open ? line.indexOf(open) : -1;
  const place = `${t.number(at + 1)} / ${t.number(line.length)}`;

  const keepPlace = useItemPlace(open);
  const openItem = (sku: string) => { if (single) return; keepPlace(); item.open(sku); };
  const openParameters = (sku: string | null) => { setFromProduct(sku); f.openParameters(); };
  const showData = (viewToOpen: DataView, file?: File) => setData({ view: viewToOpen, file: file ?? null });
  const source = f.saved ? 'saved' : f.inputSource?.kind === 'forecast_run' ? 'run' : f.inputSource?.kind === 'template' ? 'sample' : 'own';

  const told = f.notice?.kind === 'tell' ? <Told t={t} notice={f.notice} onClose={() => f.setNotice(null)} /> : null;
  const ask = (
    <section className="ask" aria-label={t('setup.title')}>
      <RunSentence t={t} f={f} open={part} onOpen={setPart} onData={() => showData(source)} />
      {!open && <p className="say-more">{facts(t, f)}</p>}
      {part && !f.busy && <SetupPanel t={t} f={f} part={part} onClose={() => setPart(null)} onHelp={setHelp} />}
      <RunRow t={t} f={f} whole={!open} onParameters={() => openParameters(f.product)} onSaveAs={() => setWindow('save')} onUpdate={() => { if (f.canUpdateForecast()) setWindow('update'); }} onStartOver={() => setWindow('startOver')} />
      {!f.parametersOpen && told}
      <Callouts t={t} f={f} onParameters={() => openParameters(f.product)} />
    </section>
  );
  const board = <Board t={t} f={f} shown={shown} openSku={open} onOpen={openItem} sort={sort} setSort={setSort} compact={!!open} query={query} setQuery={setQuery} onlyBelow={narrowed} onOnlyBelow={setOnlyBelow} onStock={openParameters} />;
  const page = (sku: string) => (
    <Item
      t={t}
      f={f}
      sku={sku}
      neighbours={single ? null : { previous: line[at - 1] ?? null, next: line[at + 1] ?? null, place: narrowed && line === onBoard ? t('item.below_only', { place }) : place }}
      onOpen={openItem}
      onBack={item.close}
      onParameters={() => openParameters(sku)}
      settings={single ? null : ask}
      view={view}
      onView={setView}
      speed={speed}
      onSpeed={setSpeed}
    />
  );

  return (
    <div className={`app ${open ? 'has-item' : ''}`}>
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings(true)} />

      {!f.skus.length ? <>{told && <div className="overview is-told">{told}</div>}<Start t={t} onData={showData} /></> : open ? (
        <main className="open-item"><aside>{board}</aside>{page(open)}</main>
      ) : (
        <main className="overview">
          {ask}
          {single ? page(f.skus[0]) : <><Totals t={t} products={f.products} onlyBelow={narrowed} onOnlyBelow={setOnlyBelow} />{board}</>}
        </main>
      )}

      {data && <DataWindow t={t} f={f} view={data.view} file={data.file} onClose={() => setData(null)} />}
      {f.parametersOpen && (
        <Parameters t={t} f={f} from={fromProduct} onHelp={setHelp} onOpenProduct={async (sku) => { if (await f.leaveParameters()) openItem(sku); }}>{told}</Parameters>
      )}
      {window_ === 'save' && <SaveWindow t={t} f={f} onClose={() => setWindow(null)} />}
      {window_ === 'update' && <UpdateWindow t={t} f={f} onClose={() => setWindow(null)} />}
      {help && <Help t={t} topic={help} onClose={() => setHelp(null)} />}
      {settings && (
        <Drawer title={t('settings.title')} closeLabel={t('page.close')} onClose={() => setSettings(false)}>
          <Appearance words={{ language: t('settings.language'), appearance: t('settings.appearance'), light: t('settings.light'), dark: t('settings.dark'), system: t('settings.system') }} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
        </Drawer>
      )}
      {window_ === 'startOver' && <Ask title={t('page.start_over_title')} text={t('page.start_over_text')} yes={t('page.start_over')} no={t('page.go_back')} onYes={() => { setWindow(null); f.startOver(); }} onClose={() => setWindow(null)} />}
      {f.question && <Ask title={t('page.discard_title')} text={t('page.discard_text')} yes={t('page.discard_yes')} no={t('page.go_back')} onYes={() => f.question!.answer(true)} onClose={() => f.question!.answer(false)} />}
      {f.notice?.kind === 'alert' && <Ask title={f.notice.title} text={f.notice.text ?? ''} yes={t('page.ok')} onYes={() => f.setNotice(null)} onClose={() => f.setNotice(null)} />}
    </div>
  );
}
