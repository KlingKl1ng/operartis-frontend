import { useState } from 'react';
import { Figures } from '../../../app-shared/look/Figures';
import { wardTarget, weekday } from '../domain/plan';
import type { BedDay, Checked, Scenario } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

interface Night { date: string; used: number; free: number | null; target: number | null }
type State = 'over' | 'above' | '';
const stateOf = (night: Night): State => (night.free !== null && night.used > night.free ? 'over' : night.target !== null && night.used > night.target ? 'above' : '');

/** What a night says as a whole. A full ICU comes before a ward above its target. */
export function nightState(day: BedDay, scenario: Scenario): 'over' | 'icu_full' | 'above' | null {
  const target = wardTarget(day, scenario);
  if ((day.icu_free !== null && day.icu_used > day.icu_free) || (day.ward_free !== null && day.ward_used > day.ward_free)) return 'over';
  if (day.icu_free !== null && day.icu_used === day.icu_free && day.icu_used > 0) return 'icu_full';
  return target !== null && day.ward_used > target ? 'above' : null;
}

/** Whole steps for the scale of a small number of beds. */
export function bedTicks(most: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((size) => most / size <= 5) ?? 1000;
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, index) => index * step);
}

/** Beds taken night by night, against the free beds and the target. */
function Chart({ t, title, nights, holidays }: { t: Translator; title: string; nights: Night[]; holidays: Set<string> }) {
  const [on, setOn] = useState<number | null>(null);
  const ticks = bedTicks(Math.max(1, ...nights.map((night) => Math.max(night.used, night.free ?? 0))));
  const top = ticks.at(-1)!;
  const up = (value: number) => `${(100 * value) / top}%`;
  const limited = nights.some((night) => night.free !== null);
  const aimed = nights.some((night) => night.target !== null);
  const states = new Set(nights.map(stateOf));
  const at = on === null ? null : nights[on];
  const every = Math.ceil(nights.length / 28);
  return (
    <section className="block beds-chart" aria-label={title}>
      <div className="list-head">
        <h3>{title}</h3>
        <ul className="keys">
          <li><i className="key is-used" />{t('beds.used')}</li>
          {states.has('above') && <li><i className="key is-above" />{t('beds.above')}</li>}
          {states.has('over') && <li><i className="key is-overfull" />{t('beds.over')}</li>}
          {limited && <li><i className="key is-free" />{t('beds.free')}</li>}
          {aimed && <li><i className="key is-target" />{t('beds.target')}</li>}
        </ul>
      </div>
      {!limited && <p className="note">{t('beds.no_limit')}</p>}
      <div className="beds" onMouseLeave={() => setOn(null)} aria-hidden="true">
        <div className="beds-scale">{ticks.map((tick) => <span key={tick} style={{ bottom: up(tick) }}>{t.number(tick)}</span>)}</div>
        <div className="beds-plot">
          {ticks.map((tick) => <hr key={tick} style={{ bottom: up(tick) }} />)}
          {nights.map((night, index) => (
            <div key={night.date} className={`beds-night ${weekday(night.date) >= 5 ? 'is-weekend' : ''} ${holidays.has(night.date) ? 'is-holiday' : ''} ${on === index ? 'is-on' : ''}`} onMouseEnter={() => setOn(index)} onClick={() => setOn(index)}>
              {night.used > 0 && <i className={`bed-bar is-${stateOf(night) || 'fine'}`} style={{ height: up(night.used) }} />}
              {night.free !== null && <i className="bed-free" style={{ bottom: up(night.free) }} />}
              {night.target !== null && <i className="bed-target" style={{ bottom: up(night.target) }} />}
              <small>{index % every === 0 && <>{nights.length <= 21 && <>{t.day(night.date, 'weekday')}<br /></>}{Number(night.date.slice(8))}</>}</small>
            </div>
          ))}
          {at && (
            <div className={`plot-tip ${on! >= nights.length / 2 ? 'is-left' : ''}`} style={{ left: `${(100 * (on! + 0.5)) / nights.length}%` }}>
              <strong>{t.day(at.date, 'long')}{holidays.has(at.date) ? ` (${t('desk.holiday')})` : ''}</strong>
              <ul>
                <li><i className={`key is-${{ over: 'overfull', above: 'above', '': 'used' }[stateOf(at)]}`} /><span>{t('beds.used')}</span><b>{t.number(at.used)}</b></li>
                {at.free !== null && <li><i className="key is-free" /><span>{t('beds.free')}</span><b>{t.number(at.free)}</b></li>}
                {at.target !== null && <li><i className="key is-target" /><span>{t('beds.target')}</span><b>{t.number(at.target, 0, 1)}</b></li>}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** ICU and ward beds the plan takes, night by night. */
export function Beds({ t, scenario, checked }: { t: Translator; scenario: Scenario; checked: Checked }) {
  const days = checked.verification.beds;
  const holidays = new Set(scenario.holidays);
  const free = (value: number | null) => (value === null ? '–' : t.number(value));
  return (
    <>
      <div className="beds-pair">
        <Chart t={t} title={t('beds.icu')} holidays={holidays} nights={days.map((day) => ({ date: day.date, used: day.icu_used, free: day.icu_free, target: null }))} />
        <Chart t={t} title={t('beds.ward')} holidays={holidays} nights={days.map((day) => ({ date: day.date, used: day.ward_used, free: day.ward_free, target: wardTarget(day, scenario) }))} />
      </div>
      <section className="block">
        <h3>{t('beds.table')}</h3>
        <p className="note">{t('beds.note')}</p>
        <Figures label={t('beds.table')}>
          <thead><tr><th scope="col">{t('beds.night')}</th><th scope="col" className="num">{t('beds.icu')}</th><th scope="col" className="num">{t('beds.icu_free')}</th><th scope="col" className="num">{t('beds.ward')}</th><th scope="col" className="num">{t('beds.ward_free')}</th><th scope="col" className="num">{t('beds.target')}</th><th scope="col">{t('beds.state')}</th></tr></thead>
          <tbody>
            {days.map((day) => {
              const target = wardTarget(day, scenario);
              const state = nightState(day, scenario);
              return (
                <tr key={day.date} className={weekday(day.date) >= 5 ? 'is-weekend' : undefined}>
                  <th scope="row">{t.day(day.date)}</th><td className="num">{t.number(day.icu_used)}</td><td className="num">{free(day.icu_free)}</td><td className="num">{t.number(day.ward_used)}</td><td className="num">{free(day.ward_free)}</td><td className="num">{target === null ? '–' : t.number(target, 0, 1)}</td>
                  <td className={state === 'over' ? 'is-wrong' : 'is-goldt'}>{state && t(`beds.${state}` as TextKey)}</td>
                </tr>
              );
            })}
          </tbody>
        </Figures>
      </section>
    </>
  );
}
