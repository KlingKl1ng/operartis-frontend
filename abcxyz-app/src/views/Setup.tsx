import { useMemo, type ReactNode } from 'react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Word } from '../../../app-shared/look/Word';
import { LimitBar } from '../components/LimitBar';
import type { Analyzer } from '../data/useAnalysis';
import { AXES } from '../domain/classes';
import type { TextKey, Translator } from '../i18n';

export type SetupPart = 'value' | 'steady';

/** The run in one sentence. Every underlined part opens where it is set. */
export function RunSentence({ t, f, open, onOpen, onData }: { t: Translator; f: Analyzer; open: SetupPart | null; onOpen: (part: SetupPart | null) => void; onData: () => void }) {
  if (!f.source) return null;
  const { limits, source } = f;
  const word = (part: SetupPart, content: ReactNode, hint: TextKey) => (
    <Word title={t(hint)} open={open === part} disabled={f.busy} onClick={() => onOpen(open === part ? null : part)}>{content}</Word>
  );
  const parts: Record<string, ReactNode> = {
    items: t.items(source.rows.length),
    file: <Word file title={`${t('page.change_data')}: ${source.fileName}`} disabled={f.busy} onClick={onData}>{source.mode === 'template' ? t('data.sample_name') : source.datasetName || source.fileName}</Word>,
    value: word('value', t('page.say_value', { a: t.percent(limits.a), b: t.percent(limits.b) }), 'page.change_value'),
    steady: word('steady', t('page.say_steady', { x: t.number(limits.x, 0, 2), y: t.number(limits.y, 0, 2) }), 'page.change_steady'),
  };
  return <Sentence text={t('page.say')} parts={parts} />;
}

/** Where the classes meet: the two limits of each axis, drawn on the data once it has been measured. */
export function SetupPanel({ t, f, part, onClose }: { t: Translator; f: Analyzer; part: SetupPart; onClose: () => void }) {
  const { limits, setLimits, measured } = f;
  const values = useMemo(() => measured?.map((item) => item.cumPct) ?? [], [measured]);
  const swings = useMemo(() => measured?.map((item) => item.cv) ?? [], [measured]);
  const beyond = swings.filter((swing) => swing > AXES.xyz.max).length;
  const swing = (value: number) => t.number(value, 0, 2);
  return (
    <section id="setup" className="setup" aria-label={t('setup.title')}>
      <div className="setup-part">
        <h3 className={part === 'value' ? 'is-asked' : undefined}>{t('setup.value')}</h3>
        <LimitBar axis={AXES.abc} limits={limits} onChange={setLimits} letters={['A', 'B', 'C']} names={[t('setup.limit_a'), t('setup.limit_b')]} write={(value) => t('setup.up_to', { value: t.percent(value) })} marks={values} presetsLabel={t('setup.presets')} presetName={(low, high) => `${low} / ${high - low} / ${100 - high}`} />
        <div className="note">
          <p>{t('setup.value_note', { a: t.percent(limits.a), b: t.percent(limits.b) })}</p>
          {values.length > 0 && <p>{t('setup.marks_value')}</p>}
        </div>
      </div>
      <div className="setup-part">
        <h3 className={part === 'steady' ? 'is-asked' : undefined}>{t('setup.steady')}</h3>
        <LimitBar axis={AXES.xyz} limits={limits} onChange={setLimits} letters={['X', 'Y', 'Z']} names={[t('setup.limit_x'), t('setup.limit_y')]} write={(value) => t('setup.up_to', { value: swing(value) })} marks={swings} presetsLabel={t('setup.presets')} presetName={(low, high) => `${swing(low)} / ${swing(high)}`} />
        <div className="note">
          <p>{t('setup.steady_note')}</p>
          {swings.length > 0 && <p>{beyond ? t('setup.marks_steady_over', { count: t.number(beyond) }) : t('setup.marks_steady')}</p>}
        </div>
      </div>
      <div className="setup-done">
        <button type="button" className="btn line small" onClick={onClose}>{t('setup.done')}</button>
        {measured && <p className="note">{t('setup.follow')}</p>}
      </div>
    </section>
  );
}
