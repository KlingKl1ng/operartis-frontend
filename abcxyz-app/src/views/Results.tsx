import type { Analyzer } from '../data/useAnalysis';
import type { Cut } from '../domain/pareto';
import type { ClassCode } from '../domain/types';
import type { Translator } from '../i18n';
import { Curve } from './Curve';
import { Field } from './Field';

/** What came out: the whole in two figures, the nine classes, and the curve of the value. */
export function Results({ t, f, chosen, onChoose, onCut, onMeaning }: { t: Translator; f: Analyzer; chosen: ClassCode | null; onChoose: (code: ClassCode | null) => void; onCut: (cut: Cut) => void; onMeaning: () => void }) {
  return (
    <>
      <dl className="totals">
        <div><dt>{t('total.items')}</dt><dd>{t.number(f.items.length)}</dd></div>
        <div><dt>{t('total.value')}</dt><dd>{t.number(f.summary?.totalValue)}<small>{t('total.value_note')}</small></dd></div>
      </dl>
      <div className="picture">
        <Field t={t} items={f.items} matrix={f.matrix} limits={f.drawn} chosen={chosen} onChoose={onChoose} onMeaning={onMeaning} />
        <Curve t={t} items={f.items} limits={f.drawn} onCut={onCut} />
      </div>
    </>
  );
}
