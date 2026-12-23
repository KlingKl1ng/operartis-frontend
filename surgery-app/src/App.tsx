import { useEffect, useState } from 'react';
import { useLang, useTheme } from '../../app-shared/hooks';
import { Appearance } from '../../app-shared/look/Appearance';
import { TopBar } from '../../app-shared/look/TopBar';
import { Ask, Drawer, Tabs } from '../../app-shared/look/ui';
import { useDesk, type Section } from './data/useDesk';
import { usePlan } from './data/usePlan';
import { useTranslator, type TextKey } from './i18n';
import { Beds } from './views/Beds';
import { Changes } from './views/Changes';
import { DataWindow, type DataView } from './views/data/DataWindow';
import { Desk } from './views/Desk';
import { ReportWindow } from './views/Report';
import { Rules } from './views/Rules';
import { Callouts, facts, RunRow, SaveWindow, Told } from './views/Run';
import { RunSentence, SetupPanel, type SetupPart } from './views/Setup';
import { Closed, Start } from './views/Start';
import { Surgeons } from './views/Surgeons';
import { Totals } from './views/Totals';
import { Waiting } from './views/Waiting';
import { DemandWindow, RosterWindow } from './views/Workforce';

type Window = { kind: 'data'; view: DataView; file: File | null } | { kind: 'save' | 'startOver' | 'report' | 'roster' | 'demand' };

const SECTIONS: Section[] = ['waiting', 'changes', 'beds', 'surgeons', 'rules'];
const comeIntoView = (selector: string) => requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ block: 'start' }));

export default function App() {
  const { lang, setLang } = useLang();
  const { theme, dark, setTheme } = useTheme();
  const t = useTranslator(lang);
  const f = usePlan(t);
  const desk = useDesk(f.scenario, f.shown);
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
  const showCase = (id: string) => { f.openCase(id); desk.showCase(id); comeIntoView('#desk'); };
  const told = f.notice?.kind === 'tell' ? <Told t={t} notice={f.notice} onClose={() => f.setNotice(null)} /> : null;
  const { scenario, checked, planned } = f;
  const counts: Partial<Record<Section, number>> = planned && checked ? { waiting: checked.verification.summary.waiting, changes: checked.changes.filter((item) => item.kind !== 'new').length, rules: checked.verification.findings.length } : {};
  const label = (section: Section) => { const name = t(`desk.section_${section}` as TextKey); return counts[section] ? `${name} (${t.number(counts[section])})` : name; };

  return (
    <div className="app">
      <TopBar name={t('page.name')} settings={t('settings.title')} onSettings={() => setSettings(true)} />

      {f.unavailable ? <Closed t={t} /> : !scenario ? <>{told && <div className="overview is-told">{told}</div>}<Start t={t} onData={showData} /></> : (
        <main className="theatre">
          <div className="overview">
            <section className="ask" aria-label={t('setup.title')}>
              <RunSentence t={t} f={f} open={part} onOpen={setPart} onData={() => showData(f.saved ? 'saved' : 'own')} />
              <p className="say-more">{facts(t, f)}</p>
              {part && <SetupPanel t={t} f={f} part={part} onReport={() => setOpen({ kind: 'report' })} onRoster={() => setOpen({ kind: 'roster' })} onClose={() => setPart(null)} />}
              <RunRow t={t} f={f} onSaveAs={() => setOpen({ kind: 'save' })} onStartOver={() => setOpen({ kind: 'startOver' })} onDemand={() => setOpen({ kind: 'demand' })} />
              {told}
              <Callouts t={t} f={f} onSection={showSection} />
            </section>
            {planned && checked && <Totals t={t} checked={checked} given={scenario.cases.some((item) => item.planned)} onSection={showSection} />}
          </div>
          <Desk t={t} f={f} desk={desk} dark={dark} />
          <section id="lists" className="lists" aria-label={t('desk.lists')}>
            <Tabs<Section> label={t('desk.lists')} prefix="list" value={desk.section} onChange={desk.setSection} options={SECTIONS.map((value) => ({ value, label: label(value) }))} />
            <div role="tabpanel" id={`list-panel-${desk.section}`} aria-labelledby={`list-tab-${desk.section}`}>
              {desk.section === 'rules' ? <Rules t={t} f={f} onCase={showCase} /> : !checked ? <p className="none">{t(f.check && !f.check.valid ? 'desk.fix_first' : 'desk.checking')}</p> : (
                <>
                  {desk.section === 'waiting' && <Waiting t={t} scenario={scenario} checked={checked} planned={planned} searched={f.seconds !== null} dark={dark} onCase={showCase} />}
                  {desk.section === 'changes' && <Changes t={t} f={f} dark={dark} onCase={showCase} />}
                  {desk.section === 'beds' && <Beds t={t} scenario={scenario} checked={checked} />}
                  {desk.section === 'surgeons' && <Surgeons t={t} scenario={scenario} checked={checked} />}
                </>
              )}
            </div>
          </section>
        </main>
      )}

      {open?.kind === 'data' && <DataWindow t={t} f={f} view={open.view} file={open.file} onClose={close} />}
      {scenario && open?.kind === 'save' && <SaveWindow t={t} f={f} onClose={close} />}
      {scenario && open?.kind === 'report' && <ReportWindow t={t} f={f} onClose={close} />}
      {scenario && open?.kind === 'roster' && <RosterWindow t={t} f={f} onClose={close} />}
      {scenario && open?.kind === 'demand' && <DemandWindow t={t} f={f} onClose={close} />}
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
