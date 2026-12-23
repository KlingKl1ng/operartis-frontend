import { useEffect, useRef } from 'react';
import type { LangCode, ThemeMode } from '../../../app-shared/hooks';
import { Appearance } from '../../../app-shared/look/Appearance';
import { Drawer, Switch } from '../../../app-shared/look/ui';
import type { Forecaster } from '../data/useForecaster';
import { FORECAST_MODEL_GROUPS, SELECTABLE_FORECAST_MODELS } from '../domain/models';
import type { Translator } from '../i18n';

export function Settings({ t, f, theme, setTheme, lang, setLang, toModels, onClose }: { t: Translator; f: Forecaster; theme: ThemeMode; setTheme: (theme: ThemeMode) => void; lang: LangCode; setLang: (lang: LangCode) => void; toModels: boolean; onClose: () => void }) {
  const models = useRef<HTMLElement>(null);
  useEffect(() => { if (toModels) models.current?.scrollIntoView({ block: 'start' }); }, [toModels]);
  return (
    <Drawer title={t('settings.title')} closeLabel={t('settings.close')} onClose={onClose}>
      <Appearance words={{ language: t('page.language'), appearance: t('page.appearance'), light: t('settings.light'), dark: t('settings.dark'), system: t('settings.system') }} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
      <section ref={models}>
        <h3>{t('page.shown_models')}</h3>
        <p className="note">{t('page.shown_models_hint')}</p>
        {f.busy && <p className="note is-gold" role="status">{t('settings.models_running')}</p>}
        {FORECAST_MODEL_GROUPS.map((group) => (
          <fieldset key={group.id} className="offer">
            <legend>{t(group.labelKey)}</legend>
            {group.noteKey && <p className="note">{t(group.noteKey)}</p>}
            {SELECTABLE_FORECAST_MODELS.filter((option) => option.group === group.id).map((option) => {
              const available = f.isAvailable(option.value);
              const checking = !option.disabled && option.advanced && f.capabilities.status === 'loading';
              const state = option.disabled ? t('sidebar.model_temporarily_disabled') : checking ? t('settings.models_checking') : !available ? t('settings.models_unavailable') : option.optIn ? t(option.optInNoteKey || 'settings.models_opt_in') : null;
              return <Switch key={option.value} on={f.visibleModels.includes(option.value) && available} disabled={f.busy || !available} onChange={() => f.toggleVisible(option.value)} label={t(option.labelKey)} note={state} />;
            })}
          </fieldset>
        ))}
      </section>
    </Drawer>
  );
}
