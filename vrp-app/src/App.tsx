import { useCallback, useEffect, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { Appearance } from '../../app-shared/look/Appearance';
import { TopBar } from '../../app-shared/look/TopBar';
import { Ask, Drawer } from '../../app-shared/look/ui';
import { useRouting } from './data/useRouting';
import type { DataKind } from './domain/types';
import { useTranslator } from './i18n';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { Desk } from './views/Desk';
import { Costs, Totals } from './views/Figures';
import { Callouts, ExportWindow, facts, RunRow, RunSentence, SaveWindow, Told, type OpenTables } from './views/Run';
import { Start } from './views/Start';
import { Tables } from './views/Tables';

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, dark, setTheme } = useTheme();
  const t = useTranslator(lang);
  const f = useRouting(t);
  const [settings, setSettings] = useState(false);
  const [data, setData] = useState<{ view: DataView; file: File | null } | null>(null);
  const [tables, setTables] = useState<{ kind: DataKind; row?: string } | null>(null);
  const [window_, setWindow] = useState<'save' | 'export' | 'startOver' | null>(null);

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const open = () => setSettings(true);
    window.addEventListener('operartis:open-settings', open);
    return () => window.removeEventListener('operartis:open-settings', open);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [f.shown]);

  const openTables: OpenTables = useCallback((kind, row) => setTables({ kind, row }), []);
  const showData = (view: DataView, file?: File) => setData({ view, file: file ?? null });
  /** From a list above the map: the map comes into view with the customer. */
  const showCustomer = (customer: string) => { f.pickCustomer(customer); document.querySelector('.desk')?.scrollIntoView({ block: 'start' }); };
  const told = f.notice?.kind === 'tell' ? <Told t={t} notice={f.notice} onClose={() => f.setNotice(null)} /> : null;

  return (
    <div className="app">
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings(true)} />

      {!f.scenario || !f.plan ? <>{told && <div className="overview is-told">{told}</div>}<Start t={t} onData={showData} /></> : (
        <main className="routing">
          <div className="overview">
            <section className="ask" aria-label={t('tables.title')}>
              <RunSentence t={t} f={f} onData={() => showData(f.saved ? 'saved' : 'own')} onTables={openTables} />
              <p className="say-more">{facts(t, f)}<span>{t('page.rules')}</span></p>
              <RunRow t={t} f={f} onTables={openTables} onSaveAs={() => setWindow('save')} onExport={() => setWindow('export')} onStartOver={() => setWindow('startOver')} />
              {told}
              <Callouts t={t} f={f} onTables={openTables} onCustomer={showCustomer} />
            </section>
            {f.solution && <Totals t={t} scenario={f.scenario} solution={f.solution} vehicles={f.vehicles.length} />}
          </div>
          <Desk t={t} f={f} dark={dark} onTables={openTables} />
          {f.solution && <Costs t={t} scenario={f.scenario} solution={f.solution} plan={f.plan} />}
        </main>
      )}

      {data && <DataWindow t={t} f={f} view={data.view} file={data.file} onClose={() => setData(null)} />}
      {tables && f.scenario && <Tables t={t} f={f} kind={tables.kind} row={tables.row} onClose={() => setTables(null)} />}
      {window_ === 'save' && <SaveWindow t={t} f={f} onClose={() => setWindow(null)} />}
      {window_ === 'export' && <ExportWindow t={t} f={f} onClose={() => setWindow(null)} />}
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
