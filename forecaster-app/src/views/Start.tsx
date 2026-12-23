import { useMemo, useRef, useState, type DragEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Strip, type StripData } from '../components/Strip';
import type { TextKey, Translator } from '../i18n';
import type { DataView } from './data/DataWindow';

const PAST = 48;
const TESTED = 8;
const AHEAD = 12;

/** Made-up lines for the picture beside the choices: seasons, a slow mover, a launch, a steady one. */
const example = (): StripData[] => {
  const shapes: Array<(at: number) => number> = [
    (at) => 60 + at * 0.5 + 26 * Math.sin(at / 1.9),
    (at) => 88 - at * 0.55 + 9 * Math.sin(at / 1.1),
    (at) => 40 + 34 * Math.max(0, Math.sin(at / 3.8 + 1)) ** 3,
    (at) => 14 + 70 / (1 + Math.exp(-(at - 26) / 5)) + 5 * Math.sin(at / 1.4),
    (at) => 52 + 7 * Math.sin(at / 0.96) + 4 * Math.cos(at / 2.7),
    (at) => 70 - 30 * Math.cos(at / 5.7) + at * 0.2,
    (at) => 24 + 19 * Math.abs(Math.sin(at / 2.4)),
  ];
  return shapes.map((shape, row) => {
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
};

/** Before there is data: what the page does, and three ways in. */
export function Start({ t, onData }: { t: Translator; onData: (view: DataView, file?: File) => void }) {
  const field = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);
  const lines = useMemo(example, []);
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
        <ul>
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
            <div>{lines.map((data, index) => <Strip key={index} data={data} fresh />)}</div>
            <ul className="keys"><li><i className="key is-actual" />{t('page.legend_actual')}</li><li><i className="key is-miss" />{t('page.legend_miss')}</li><li><i className="key is-forecast" />{t('page.legend_forecast')}</li></ul>
          </>
        )}
      </div>
    </main>
  );
}
