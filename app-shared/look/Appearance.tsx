import type { LangCode, ThemeMode } from '../hooks';
import { Choice } from './ui';

const LANGUAGES: Array<{ value: LangCode; label: string }> = [{ value: 'en', label: 'English' }, { value: 'vi', label: 'Tiếng Việt' }, { value: 'de', label: 'Deutsch' }];

/** Language and light or dark: the settings every tool has, as the first sections of its settings drawer. */
export function Appearance({ words, lang, setLang, theme, setTheme }: {
  words: { language: string; appearance: string; light: string; dark: string; system: string };
  lang: LangCode; setLang: (lang: LangCode) => void; theme: ThemeMode; setTheme: (theme: ThemeMode) => void;
}) {
  return (
    <>
      <section>
        <h3>{words.language}</h3>
        <Choice label={words.language} value={lang} options={LANGUAGES} onChange={setLang} />
      </section>
      <section>
        <h3>{words.appearance}</h3>
        <Choice label={words.appearance} value={theme} options={[{ value: 'light', label: words.light }, { value: 'dark', label: words.dark }, { value: 'system', label: words.system }]} onChange={setTheme} />
      </section>
    </>
  );
}
