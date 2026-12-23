import { Drawer } from '../../../app-shared/look/ui';
import { CLASSES } from '../domain/classes';
import type { Limits } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** What A to C, X to Z and the nine pairs stand for, with the limits as they are set. */
export function Meaning({ t, limits, onClose }: { t: Translator; limits: Limits; onClose: () => void }) {
  const values = { a: t.percent(limits.a), b: t.percent(limits.b), rest: t.percent(100 - limits.b), x: t.number(limits.x, 0, 2), y: t.number(limits.y, 0, 2) };
  const terms = (letters: string[]) => (
    <dl className="terms">{letters.map((letter) => <div key={letter}><dt>{t(`meaning.${letter}` as TextKey)}</dt><dd>{t(`meaning.${letter}_text` as TextKey, values)}</dd></div>)}</dl>
  );
  return (
    <Drawer title={t('field.meaning')} closeLabel={t('page.close')} onClose={onClose} wide>
      <p className="meaning-intro">{t('meaning.intro')}</p>
      <section><h3>{t('meaning.abc')}</h3><p>{t('meaning.abc_text')}</p>{terms(['a', 'b', 'c'])}</section>
      <section><h3>{t('meaning.xyz')}</h3><p>{t('meaning.xyz_text')}</p>{terms(['x', 'y', 'z'])}</section>
      <section>
        <h3>{t('meaning.combos')}</h3>
        <dl className="terms">{CLASSES.map((code) => <div key={code}><dt><i className={`mark is-${code[1]}`} />{code}: {t(`meaning.${code}` as TextKey)}</dt><dd>{t(`meaning.${code}_text` as TextKey)}</dd></div>)}</dl>
      </section>
    </Drawer>
  );
}
