import { useEffect, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { Appearance } from '../../app-shared/look/Appearance';
import { TopBar } from '../../app-shared/look/TopBar';
import { Ask, Drawer, Tabs } from '../../app-shared/look/ui';
import { useDesk, type Section } from './data/useDesk';
import { useRoster } from './data/useRoster';
import { useTranslator, type TextKey } from './i18n';
import { AbsenceWindow, Changes } from './views/Absence';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { Desk } from './views/Desk';
import { Fairness } from './views/Fairness';
import { Open } from './views/Open';
import { Rotation } from './views/Rotation';
import { Rules } from './views/Rules';
import { Callouts, facts, RunRow, SaveWindow, Told } from './views/Run';
import { RunSentence, SetupPanel, type SetupPart } from './views/Setup';
import { Closed, Start } from './views/Start';
import { Totals } from './views/Totals';

type Window = { kind: 'data'; view: DataView; file: File | null } | { kind: 'save' | 'startOver' | 'absence' };

const SECTIONS: Section[] = ['open', 'fairness', 'rotation', 'rules'];
const comeIntoView = (selector: string) => requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ block: 'start' }));

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, dark, setTheme } = useTheme();
  const t = useTranslator(lang);
  const f = useRoster(t);
  const desk = useDesk(f.effective, f.shown);
  const [settings, setSettings] = useState(false);
  const [open, setOpen] = useState<Window | null>(null);
  const [part, setPart] = useState<SetupPart | null>(null);
  const close = () => setOpen(null);

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const show = () => setSettings(true);
    window.addEventListener('operartis:open-settings', show);
    return () => window.removeEventListener('operartis:open-settings', show);
  }, []);
  // Another input, or none: the page begins at its top.
  useEffect(() => { window.scrollTo(0, 0); setPart(null); }, [f.shown]);

  const showData = (view: DataView, file?: File) => setOpen({ kind: 'data', view, file: file ?? null });
  const showSection = (section: Section) => { desk.setSection(section); comeIntoView('#lists'); };
  const showPerson = (id: string) => { f.closeCell(); desk.showPerson(id); };
  const told = f.notice?.kind === 'tell' ? <Told t={t} notice={f.notice} onClose={() => f.setNotice(null)} /> : null;
  const { effective, roster } = f;
  const result = roster?.result ?? null;

  return (
    <div className="app">
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings(true)} />

      {f.unavailable ? <Closed t={t} /> : !effective ? <>{told && <div className="overview is-told">{told}</div>}<Start t={t} onData={showData} /></> : (
        <main className="roster">
          <div className="overview">
            <section className="ask" aria-label={t('setup.title')}>
              <RunSentence t={t} f={f} open={part} onOpen={setPart} onData={() => showData(f.saved ? 'saved' : 'own')} />
              <p className="say-more">{facts(t, f)}</p>
              {part && <SetupPanel t={t} f={f} part={part} onRules={() => showSection('rules')} onClose={() => setPart(null)} />}
              <RunRow t={t} f={f} onSaveAs={() => setOpen({ kind: 'save' })} onStartOver={() => setOpen({ kind: 'startOver' })} />
              {told}
              <Callouts t={t} f={f} onSection={showSection} />
            </section>
            {result && <Totals t={t} result={result} onSection={showSection} />}
            {roster && result?.repair && f.showChanges && !f.busy && <Changes t={t} roster={roster} dark={dark} onPerson={showPerson} onClose={() => f.setShowChanges(false)} />}
          </div>
          <Desk t={t} f={f} desk={desk} dark={dark} onAbsence={() => setOpen({ kind: 'absence' })} />
          <section id="lists" className="lists" aria-label={t('desk.lists')}>
            <Tabs<Section> label={t('desk.lists')} prefix="list" value={desk.section} onChange={desk.setSection} options={SECTIONS.map((value) => ({ value, label: t(`desk.section_${value}` as TextKey) }))} />
            <div role="tabpanel" id={`list-panel-${desk.section}`} aria-labelledby={`list-tab-${desk.section}`}>
              {desk.section === 'open' && (result ? <Open t={t} scenario={effective} result={result} onDay={desk.showDay} /> : <p className="none">{t('open.before')}</p>)}
              {desk.section === 'fairness' && <Fairness t={t} scenario={effective} result={result} onPerson={showPerson} />}
              {desk.section === 'rotation' && <Rotation t={t} scenario={effective} result={result} dark={dark} onPerson={showPerson} />}
              {desk.section === 'rules' && <Rules t={t} scenario={effective} result={result} ruleSets={f.ruleSets} onPerson={showPerson} />}
            </div>
          </section>
        </main>
      )}

      {open?.kind === 'data' && <DataWindow t={t} f={f} view={open.view} file={open.file} onClose={close} />}
      {open?.kind === 'save' && f.scenario && <SaveWindow t={t} f={f} onClose={close} />}
      {open?.kind === 'absence' && roster && <AbsenceWindow t={t} f={f} roster={roster} person={f.cell?.staffId ?? desk.person.id} onClose={close} />}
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
