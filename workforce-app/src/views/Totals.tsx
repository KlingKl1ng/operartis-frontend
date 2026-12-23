import { useMemo } from 'react';
import type { Section } from '../data/useDesk';
import { coverShown, kpis } from '../domain/roster';
import type { Result } from '../domain/types';
import type { Translator } from '../i18n';

/** The roster in six large figures. What still has to be put right leads to where it stands. */
export function Totals({ t, result, onSection }: { t: Translator; result: Result; onSection: (section: Section) => void }) {
  const k = useMemo(() => kpis(result), [result]);
  return (
    <dl className="totals">
      <div><dt>{t('total.cover')}</dt><dd className={k.missing ? undefined : 'is-gold'}>{t.percent(coverShown(k.coverPercent, k.missing), 1)}<small>{t('total.cover_note', { have: t.number(k.required - k.missing), need: t.number(k.required) })}</small></dd></div>
      <div>
        <dt>{t('total.missing')}</dt>
        <dd className={k.missing ? 'is-wrong' : undefined}>{k.missing ? <button type="button" className="plain" onClick={() => onSection('open')}>{t.number(k.missing)}</button> : t.number(0)}<small>{t('total.missing_note', { count: t.number(k.belowPreferred) })}</small></dd>
      </div>
      <div>
        <dt>{t('total.broken')}</dt>
        <dd className={k.breaches ? 'is-wrong' : undefined}>{k.breaches ? <button type="button" className="plain" onClick={() => onSection('rules')}>{t.number(k.breaches)}</button> : t.number(0)}<small>{k.openPoints ? t(k.openPoints === 1 ? 'total.later_one' : 'total.later_many', { count: t.number(k.openPoints) }) : t('total.checked')}</small></dd>
      </div>
      <div><dt>{t('total.overtime')}</dt><dd>{t('unit.hours', { count: t.number(k.overtimeHours) })}<small>{t('total.overtime_note', { people: t.count('person', k.peopleOver) })}</small></dd></div>
      <div><dt>{t('total.wishes')}</dt><dd>{k.wishesTotal ? t.percent(Math.floor((100 * k.wishesMet) / k.wishesTotal)) : '–'}<small>{k.wishesTotal ? t('total.wishes_note', { met: t.number(k.wishesMet), all: t.number(k.wishesTotal) }) : t('total.no_wishes')}</small></dd></div>
      <div><dt>{t('total.weekends')}</dt><dd>{k.weekends ? span(t, k.weekends) : '–'}<small>{k.nights ? t('total.nights_note', { nights: span(t, k.nights) }) : t('total.no_nights')}</small></dd></div>
    </dl>
  );
}
const span = (t: Translator, { min, max }: { min: number; max: number }) => (min === max ? t.number(min) : `${t.number(min)}–${t.number(max)}`);
