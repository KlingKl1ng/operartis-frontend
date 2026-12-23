import { useLang, useTheme } from '../../../app-shared/hooks';
import { Appearance } from '../../../app-shared/look/Appearance';
import { Head } from './Parts';
import type { Page } from './shared';

/** Language and light or dark. operartis-lang.js and operartis-theme.js keep them for the whole site and the account. */
export function Settings({ t }: Page) {
  const { lang, setLang } = useLang();
  const { theme, setTheme } = useTheme();
  return (
    <>
      <Head title={t('settings.title')}>{t('settings.lead')}</Head>
      <div className="settings"><Appearance words={{ language: t('settings.language'), appearance: t('settings.appearance'), light: t('settings.light'), dark: t('settings.dark'), system: t('settings.system') }} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} /></div>
    </>
  );
}
