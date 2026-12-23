import { Check, TriangleAlert } from 'lucide-react';
import type { Loading } from '../data/useLoading';
import { besideMiddle, isNear, isOver, weightState } from '../domain/weight';
import type { Container, Load, Settings } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { Diagram } from './Diagram';

/** The open container in figures: how full, how heavy, and where the weight lies. */
export function LoadPanel({ t, f }: { t: Translator; f: Loading }) {
  const load = f.here?.load;
  if (!load || !f.container) return null;
  return (
    <aside className="desk-side" aria-label={t.box(f.container, load.number)}>
      <header><h3>{t.box(f.container, load.number)}</h3><p className="note">{t.vehicle(f.container)}</p></header>
      <LoadFigures t={t} f={f} />
    </aside>
  );
}

export function LoadFigures({ t, f }: { t: Translator; f: Loading }) {
  const load = f.here?.load;
  if (!load || !f.container || !f.solved) return null;
  const { container } = f;
  const long = container.length_cm * 10;
  return (
    <>
      <dl className="levels">
        <div><dt>{t('total.units')}</dt><dd>{t.number(load.units)}</dd></div>
        <Level name={t('total.volume')} value={t.percent(load.volume_pct, 1)} more={`${t.number(load.volume_m3, 1, 1)} m³`} share={load.volume_pct} />
        <Level name={t('total.payload')} value={t.percent(load.weight_pct, 1)} more={`${t.number(load.weight_kg)} kg`} share={load.weight_pct} />
        <Level name={t('total.length')} value={`${t.metres(load.used_length_mm)} m`} more={t('total.of', { total: `${t.metres(long)} m` })} share={(100 * load.used_length_mm) / long} />
      </dl>
      <Weight t={t} container={container} settings={f.solved.plan.settings} load={load} />
    </>
  );
}

const Level = ({ name, value, more, share }: { name: string; value: string; more: string; share: number }) => (
  <div><dt>{name}</dt><dd>{value}<small>{more}</small></dd><i aria-hidden="true"><b style={{ width: `${Math.min(100, share)}%` }} /></i></div>
);

/** Says in a few words that the weight lies where it must not. */
export const weightTrouble = (t: Translator, load: Load | null, settings: Settings) => (load && weightState(load, settings) === 'over' ? t(load.stages[0]?.axles.length ? 'weight.over_axle' : 'weight.over_middle') : null);

/** Axle loads at departure and after each stop, or the centre of gravity of a container. */
export function Weight({ t, container, settings, load }: { t: Translator; container: Container; settings: Settings; load: Load }) {
  const state = weightState(load, settings);
  const departure = load.stages[0];
  const onAxles = Boolean(departure?.axles.length);
  const long = container.length_cm * 10;
  const beside = besideMiddle(load, container);
  const range = load.centre_range_mm;
  const notes = [
    load.centre_mm !== null && `${onAxles ? `${t('weight.centre')}: ` : ''}${t('weight.from_front', { metres: t.metres(load.centre_mm) })}`,
    range && !onAxles && t('weight.allowed', { from: t.metres(range[0]), to: t.metres(range[1]) }),
    beside !== null && (Math.abs(beside) < 1 ? t('weight.across_middle') : t(beside > 0 ? 'weight.across_left' : 'weight.across_right', { cm: t.number(Math.abs(beside)) })),
    !settings.weight_rules && t('weight.off'),
    load.temperature && load.temperature !== 'ambient' && t('weight.temperature', { temperature: t(`table.temp_${load.temperature}` as TextKey) }),
  ].filter(Boolean);
  // What someone at the dock has to know or do.
  const warnings = [
    load.front_gap_mm > 0 && t('weight.gap', { metres: t.metres(load.front_gap_mm) }),
    !load.loading_path_clear && t('weight.blocked'),
    load.dangerous_goods?.length && t('weight.hazards', { classes: load.dangerous_goods.join(', ') }),
  ].filter(Boolean);
  return (
    <section className="weight" aria-label={t(onAxles ? 'weight.axles' : 'weight.centre')}>
      <div className="weight-head">
        <h3>{t(onAxles ? 'weight.axles' : 'weight.centre')}</h3>
        {state && <span className={`state is-${state}`}>{state === 'within' ? <Check size={17} aria-hidden="true" /> : <TriangleAlert size={17} aria-hidden="true" />}{t(`weight.${state}`)}</span>}
      </div>
      {onAxles ? (
        <>
          <dl className="levels is-axles">
            {departure.axles.map((axle) => (
              <div key={axle.key} className={isOver(axle.load_kg, axle.limit_kg) ? 'is-over' : undefined}>
                <dt>{t(`weight.axle_${axle.key}` as TextKey)}</dt><dd>{t.number(axle.load_kg)} kg<small>{t('weight.limit_of', { limit: t.number(axle.limit_kg) })}</small></dd>
                <i aria-hidden="true"><b style={{ width: `${Math.min(100, (100 * axle.load_kg) / axle.limit_kg)}%` }} /></i>
              </div>
            ))}
          </dl>
          {load.stages.length > 1 && (
            <div className="scroll" tabIndex={0} role="region" aria-label={t('weight.chart_stops')}>
              <table className="figures stages">
                <thead><tr><td />{load.stages.map((stage) => <th key={stage.after_stop} scope="col" className="num" title={stage.after_stop ? t('weight.after', { number: t.number(stage.after_stop) }) : undefined}>{stage.after_stop ? t('weight.after_short', { number: t.number(stage.after_stop) }) : t('weight.depart')}</th>)}</tr></thead>
                <tbody>
                  {departure.axles.map((axle, row) => (
                    <tr key={axle.key}><th scope="row">{t(`weight.axle_${axle.key}` as TextKey)}</th>{load.stages.map((stage) => {
                      const { load_kg: kg, limit_kg: limit } = stage.axles[row];
                      return <td key={stage.after_stop} className={`num ${isOver(kg, limit) ? 'is-wrong' : isNear(kg, limit) ? 'is-goldt' : ''}`}>{t.percent((100 * kg) / limit)}</td>;
                    })}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="balance" aria-hidden="true">
          <div>
            {range && <i style={{ left: `${(100 * range[0]) / long}%`, width: `${(100 * (range[1] - range[0])) / long}%` }} />}
            {load.centre_mm !== null && <b className={state === 'over' ? 'is-over' : undefined} style={{ left: `${(100 * load.centre_mm) / long}%` }} />}
          </div>
          <p><span>{t('desk.front')}</span><span>{t('desk.doors')}</span></p>
        </div>
      )}
      <ul className="weight-notes">{notes.map((note, index) => <li key={index}>{note}</li>)}{warnings.map((note, index) => <li key={`w${index}`} className="is-warning">{note}</li>)}</ul>
      {settings.weight_rules && <Diagram t={t} container={container} settings={settings} load={load} />}
    </section>
  );
}
