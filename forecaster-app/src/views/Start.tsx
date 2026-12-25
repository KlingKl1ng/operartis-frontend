import { useMemo, useRef, useState, type DragEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Strip, type StripData } from '../components/Strip';
import { FORECAST_TYPES } from '../domain/forecastTypes';
import type { ForecastType } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import type { DataView } from './data/DataWindow';

const PAST = 48;
const TESTED = 8;
const AHEAD = 12;

type Shape = (at: number) => number;
const wave = (at: number, length: number, shift = 0) => Math.sin((at / length) * 2 * Math.PI + shift);

/** Made-up lines for the picture beside the choices, as each type has them. */
const SHAPES: Record<ForecastType, Shape[]> = {
  // Seasons, a slow mover, a launch, a steady one.
  sales: [
    (at) => 60 + at * 0.5 + 26 * Math.sin(at / 1.9),
    (at) => 88 - at * 0.55 + 9 * Math.sin(at / 1.1),
    (at) => 40 + 34 * Math.max(0, Math.sin(at / 3.8 + 1)) ** 3,
    (at) => 14 + 70 / (1 + Math.exp(-(at - 26) / 5)) + 5 * Math.sin(at / 1.4),
    (at) => 52 + 7 * Math.sin(at / 0.96) + 4 * Math.cos(at / 2.7),
    (at) => 70 - 30 * Math.cos(at / 5.7) + at * 0.2,
    (at) => 24 + 19 * Math.abs(Math.sin(at / 2.4)),
  ],
  // Output with a summer stop, a yield that climbs towards its ceiling, stops of a machine, energy over the year.
  production: [
    (at) => 80 + at * 0.35 - (at % 12 === 7 ? 46 : 0) + 6 * wave(at, 5),
    (at) => 95 - 38 * Math.exp(-at / 16) + 2 * wave(at, 4),
    (at) => 22 + (at % 9 === 4 ? 58 : 0) + (at % 14 === 11 ? 34 : 0),
    (at) => 62 + 30 * wave(at, 12, 1.4) + at * 0.1,
    (at) => 50 + at * 0.7 + 9 * wave(at, 6),
    (at) => 72 - at * 0.6 + 7 * wave(at, 8),
    (at) => 58 + 12 * wave(at, 3) + 8 * wave(at, 12),
  ],
  // Revenue with a strong year end, costs in steps, a result that comes out of the red, cash that is spent and earned.
  finance: [
    (at) => 58 + at * 0.8 + (at % 12 > 9 ? 26 : 0) + 6 * wave(at, 12),
    (at) => 40 + 9 * Math.floor(at / 12) + 2 * wave(at, 4),
    (at) => -46 + at * 1.9 + (at % 12 > 9 ? 22 : 0) + 8 * wave(at, 12),
    (at) => 66 - 7 * (at % 6) + at * 0.5,
    (at) => 30 + at * 0.45 + 4 * wave(at, 12),
    (at) => 20 + (at % 3 === 2 ? 34 : 0) + at * 0.3,
    (at) => 54 + 20 * wave(at, 24) - at * 0.2,
  ],
  // Visits by season, calls that fall, a temperature, a rating, energy.
  other: [
    (at) => 60 + 24 * wave(at, 12, 1.2) + at * 0.3,
    (at) => 90 - at * 0.9 + 8 * wave(at, 6),
    (at) => 40 * wave(at, 12, -1.5),
    (at) => 70 + 5 * wave(at, 9) + 4 * wave(at, 3.4),
    (at) => 34 + 26 / (1 + Math.exp(-(at - 30) / 4)) + 5 * wave(at, 5),
    (at) => 55 + 16 * wave(at, 7) + 10 * wave(at, 24),
    (at) => 24 + 19 * Math.abs(Math.sin(at / 2.4)),
  ],
};
const example = (type: ForecastType): StripData[] => SHAPES[type].map((shape, row) => {
  const noise = (at: number) => 7 * Math.sin(at * 12.9898 + row * 78.233) * Math.cos(at * 4.1414 + row);
  const all = Array.from({ length: PAST + AHEAD }, (_, at) => at);
  return {
    length: PAST + AHEAD,
    actual: all.map((at) => (at < PAST ? shape(at) + noise(at) : null)),
    tested: all.map((at) => (at >= PAST - TESTED && at < PAST ? shape(at) + noise(at + 31) * 0.8 : null)),
    forecast: all.map((at) => (at >= PAST ? shape(at) : null)),
    band: all.map((at) => (at >= PAST ? [shape(at) - 5 - (at - PAST) * 1.1, shape(at) + 5 + (at - PAST) * 1.1] : null)),
  };
});

/** Before there is data: what is forecast, what the page does with it, and three ways in. */
export function Start({ t, type, setType, onData }: { t: Translator; type: ForecastType; setType: (type: ForecastType) => void; onData: (view: DataView, file?: File) => void }) {
  const field = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);
  const lines = useMemo(() => example(type), [type]);
  const ways: Array<{ name: TextKey; hint: TextKey; go: () => void }> = [
    { name: 'page.start_own', hint: 'page.start_own_hint', go: () => field.current?.click() },
    { name: 'page.start_saved', hint: 'page.start_saved_hint', go: () => onData('saved') },
    { name: 'page.start_sample', hint: 'page.start_sample_hint', go: () => onData('template') },
  ];
  return (
    <main
      className={`start ${dropping ? 'is-dropping' : ''}`}
      onDragOver={(event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } }}
      onDragLeave={(event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); }}
      onDrop={(event: DragEvent) => { event.preventDefault(); setDropping(false); const file = event.dataTransfer.files[0]; if (file) onData('custom', file); }}
    >
      <div className="start-words">
        <h2 className="big">{t('page.start_title')}</h2>
        <p>{t('page.start_lead')}</p>
        <fieldset className="types">
          <legend>{t('page.type_question')}</legend>
          {FORECAST_TYPES.map((value) => (
            <label key={value}><input type="radio" name="forecast-type" value={value} checked={value === type} onChange={() => setType(value)} /><strong>{t(`page.type_${value}`)}</strong><small>{t(`page.type_${value}_hint`)}</small></label>
          ))}
        </fieldset>
        {t('page.type_note') && <p className="note type-note">{t('page.type_note')}</p>}
        <ul aria-label={t('page.start_how')}>
          {ways.map((way) => (
            <li key={way.name}><button type="button" onClick={way.go}><span><strong>{t(way.name)}</strong><small>{t(way.hint)}</small></span><ArrowRight size={24} aria-hidden="true" /></button></li>
          ))}
        </ul>
        <input ref={field} type="file" accept=".xlsx,.csv" hidden aria-label={t('page.start_own')} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onData('custom', file); }} />
      </div>
      <div className="start-picture" aria-hidden="true">
        {dropping ? <p className="big">{t('page.drop_here')}</p> : (
          <>
            <p>{t('page.example')}</p>
            <div>{lines.map((data, index) => <Strip key={`${type}-${index}`} data={data} fresh />)}</div>
            <ul className="keys"><li><i className="key is-actual" />{t('page.legend_actual')}</li><li><i className="key is-miss" />{t('page.legend_miss')}</li><li><i className="key is-forecast" />{t('page.legend_forecast')}</li></ul>
          </>
        )}
      </div>
    </main>
  );
}
