import { useEffect, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { Appearance } from '../../app-shared/look/Appearance';
import { TopBar } from '../../app-shared/look/TopBar';
import { Ask, Drawer } from '../../app-shared/look/ui';
import { useLoading } from './data/useLoading';
import { useTranslator } from './i18n';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { Desk } from './views/Desk';
import { Goods, type GoodsTab } from './views/Goods';
import { GoodsTable } from './views/GoodsTable';
import { facts, LeftOver, RunRow, SaveWindow, Told, Totals } from './views/Run';
import { RunSentence, SetupPanel, type SetupPart } from './views/Setup';
import { Start } from './views/Start';
import { VehicleWindow } from './views/VehicleWindow';

type Window = { kind: 'data'; view: DataView; file: File | null } | { kind: 'goods'; own: boolean } | { kind: 'vehicle' | 'save' | 'startOver' };

const comeIntoView = (selector: string) => requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ block: 'start' }));

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, dark, setTheme } = useTheme();
  const t = useTranslator(lang);
  const f = useLoading(t, dark);
  const [settings, setSettings] = useState(false);
  const [open, setOpen] = useState<Window | null>(null);
  const [part, setPart] = useState<SetupPart | null>(null);
  const [tab, setTab] = useState<GoodsTab>('all');
  const close = () => setOpen(null);

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const show = () => setSettings(true);
    window.addEventListener('operartis:open-settings', show);
    return () => window.removeEventListener('operartis:open-settings', show);
  }, []);
  // Another plan, or none: the page begins at its top.
  useEffect(() => { window.scrollTo(0, 0); setPart(null); setTab('all'); }, [f.shown]);

  const showData = (view: DataView, file?: File) => setOpen({ kind: 'data', view, file: file ?? null });
  const told = f.notice?.kind === 'tell' ? <Told t={t} notice={f.notice} onClose={() => f.setNotice(null)} /> : null;

  return (
    <div className="app">
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings(true)} />

      {!f.plan ? <>{told && <div className="overview is-told">{told}</div>}<Start t={t} onData={showData} onOwn={() => setOpen({ kind: 'goods', own: true })} /></> : (
        <main className="loading">
          <div className="overview">
            <section className="ask" aria-label={t('setup.title')}>
              <RunSentence t={t} f={f} open={part} onOpen={setPart} onData={() => showData(f.saved ? 'saved' : 'own')} onGoods={() => setOpen({ kind: 'goods', own: false })} onVehicle={() => setOpen({ kind: 'vehicle' })} />
              <p className="say-more">{facts(t, f)}</p>
              {part && <SetupPanel t={t} f={f} part={part} onClose={() => setPart(null)} />}
              <RunRow t={t} f={f} onGoods={() => setOpen({ kind: 'goods', own: false })} onSaveAs={() => setOpen({ kind: 'save' })} onStartOver={() => setOpen({ kind: 'startOver' })} />
              {told}
              <LeftOver t={t} f={f} onShow={() => { setTab('left'); comeIntoView('#goods'); }} />
            </section>
            <Totals t={t} f={f} />
          </div>
          <Desk t={t} f={f} dark={dark} />
          <Goods t={t} f={f} tab={tab} onTab={setTab} onJump={(item, number) => { if (f.number !== number) f.show(number); if (f.selected !== item) f.select(item); comeIntoView('.desk'); }} />
        </main>
      )}

      {open?.kind === 'data' && <DataWindow t={t} f={f} view={open.view} file={open.file} onOwn={() => setOpen({ kind: 'goods', own: true })} onClose={close} />}
      {open?.kind === 'goods' && <GoodsTable t={t} f={f} own={open.own} onClose={close} />}
      {open?.kind === 'vehicle' && f.plan && <VehicleWindow t={t} f={f} onClose={close} />}
      {open?.kind === 'save' && f.plan && <SaveWindow t={t} f={f} onClose={close} />}
      {open?.kind === 'startOver' && <Ask title={t('page.start_over_title')} text={t('page.start_over_text')} yes={t('page.start_over')} no={t('page.go_back')} onYes={() => { close(); f.startOver(); }} onClose={close} />}
      {settings && (
        <Drawer title={t('settings.title')} closeLabel={t('page.close')} onClose={() => setSettings(false)}>
          <Appearance words={{ language: t('settings.language'), appearance: t('settings.appearance'), light: t('settings.light'), dark: t('settings.dark'), system: t('settings.system') }} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
        </Drawer>
      )}
      {f.question && <Ask title={t('page.discard_title')} text={t('page.discard_text')} yes={t('page.discard_yes')} no={t('page.go_back')} onYes={() => f.question!.answer(true)} onClose={() => f.question!.answer(false)} />}
      {f.notice?.kind === 'alert' && <Ask title={f.notice.title} text={f.notice.text ?? ''} yes={t('page.ok')} onYes={() => f.setNotice(null)} onClose={() => f.setNotice(null)} />}
    </div>
  );
}
