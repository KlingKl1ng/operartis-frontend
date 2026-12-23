import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Switch, useWindow } from '../../../app-shared/look/ui';
import { listContainers } from '../api/loading';
import { NumberField } from '../components/NumberField';
import type { Loading } from '../data/useLoading';
import type { Container } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { frameOf, VehicleArt } from './VehicleArt';

type Side = 'length_cm' | 'width_cm' | 'height_cm' | 'payload_kg';
const SIDES: Array<[Side, TextKey]> = [['length_cm', 'vehicle.length'], ['width_cm', 'vehicle.width'], ['height_cm', 'vehicle.height'], ['payload_kg', 'vehicle.payload_kg']];
const MOST: Record<Side, number> = { length_cm: 2000, width_cm: 2000, height_cm: 2000, payload_kg: 200000 };

export const isRight = (container: Container, side: Side) => container[side] > 0 && container[side] <= MOST[side];
const axleRight = (axle: { tare_kg: number; limit_kg: number }) => ({ tare: axle.tare_kg >= 0, limit: axle.limit_kg > 0 });
export const isWhole = (container: Container) => SIDES.every(([side]) => isRight(container, side)) && (container.axles?.groups ?? []).every((axle) => { const right = axleRight(axle); return right.tare && right.limit; });

const same = (one: Container, other: Container) => one.id === other.id && one.name === other.name;

/** The inner size in metres. */
export const measures = (t: Translator, container: Container) => `${[container.length_cm, container.width_cm, container.height_cm].map((side) => t.number(side / 100, 2, 2)).join(' × ')} m`;

/** Every container and truck in one scale, and the values of the chosen one. */
export function VehicleWindow({ t, f, onClose }: { t: Translator; f: Loading; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useWindow(ref, onClose);
  const now = f.plan!.container;
  const [standards, setStandards] = useState<Container[] | null>(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<Container>(now);
  useEffect(() => {
    let live = true;
    listContainers().then((all) => { if (live) setStandards(all); }, (problem) => { if (live) setError(`${t('notice.containers_error')}. ${f.explain(problem)}`); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A container that is none of the usual ones stands before them.
  const all = [...(standards?.some((one) => same(one, now)) ? [] : [now]), ...(standards ?? [])];
  const widest = Math.max(...all.map((one) => frameOf(one).width));
  const set = (part: Partial<Container>) => setChosen((current) => ({ ...current, ...part }));
  const setAxle = (index: number, part: { tare_kg?: number; limit_kg?: number }) => setChosen((current) => ({ ...current, axles: current.axles && { ...current.axles, groups: current.axles.groups.map((axle, at) => (at === index ? { ...axle, ...part } : axle)) } }));
  const right = isWhole(chosen);

  return createPortal(
    <div className="layer is-full">
      <div ref={ref} className="data" role="dialog" aria-modal="true" aria-label={t('vehicle.title')}>
        <header className="data-head">
          <h2 className="big">{t('vehicle.title')}</h2>
          <p className="note">{t('vehicle.hint')}</p>
          <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={22} /></button>
        </header>
        <div className="data-body fleet">
          <ul className="fleet-list" aria-label={t('vehicle.list')}>
            {error && <li><p className="note is-wrong" role="alert">{error}</p></li>}
            {all.map((one) => {
              const open = same(one, chosen);
              const shown = open && right ? chosen : one;
              return (
                <li key={`${one.id} ${one.name}`} className={open ? 'is-open' : undefined}>
                  <button type="button" aria-pressed={open} data-first={open || undefined} onClick={() => { if (!open) setChosen(one); }}>
                    <span><strong>{t.vehicle(one)}</strong><small>{measures(t, shown)}</small><small>{t('vehicle.payload', { kg: t.number(shown.payload_kg) })}{shown.reefer ? ` · ${t('vehicle.reefer')}` : ''}</small></span>
                    <i style={{ width: `${(100 * frameOf(shown).width) / Math.max(widest, frameOf(shown).width)}%` }}><VehicleArt container={shown} /></i>
                  </button>
                </li>
              );
            })}
          </ul>
          <section key={`${chosen.id} ${chosen.name}`} className="fleet-own" aria-label={t('vehicle.own')}>
            <h3>{t('vehicle.own')}</h3>
            <p className="note">{t.vehicle(chosen)}</p>
            <div className="fields">
              {SIDES.map(([side, name]) => <label key={side} className="field"><span>{t(name)}</span><NumberField t={t} value={chosen[side]} label={t(name)} wrong={!isRight(chosen, side)} onChange={(value) => set({ [side]: value ?? 0 })} /></label>)}
            </div>
            <Switch on={Boolean(chosen.reefer)} label={t('vehicle.reefer')} note={t('vehicle.reefer_hint')} onChange={(reefer) => set({ reefer })} />
            {chosen.axles && (
              <table className="figures axle-fields">
                <thead><tr><th scope="col">{t('vehicle.axles')}</th><th scope="col">{t('vehicle.axle_empty')}</th><th scope="col">{t('vehicle.axle_limit')}</th></tr></thead>
                <tbody>
                  {chosen.axles.groups.map((axle, index) => {
                    const name = t(`weight.axle_${axle.key}` as TextKey);
                    const good = axleRight(axle);
                    return (
                      <tr key={axle.key}><th scope="row">{name}</th>
                        <td><NumberField t={t} value={axle.tare_kg} showZero label={`${name}: ${t('vehicle.axle_empty')}`} wrong={!good.tare} onChange={(value) => setAxle(index, { tare_kg: value ?? 0 })} /></td>
                        <td><NumberField t={t} value={axle.limit_kg} label={`${name}: ${t('vehicle.axle_limit')}`} wrong={!good.limit} onChange={(value) => setAxle(index, { limit_kg: value ?? 0 })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <footer className="data-foot">
          <p role="status" className={right ? undefined : 'is-wrong'}>{right ? `${t.vehicle(chosen)} · ${measures(t, chosen)}` : t('vehicle.wrong')}</p>
          <button type="button" className="btn line" onClick={onClose}>{t('page.cancel')}</button>
          <button type="button" className="btn dark" disabled={!right} onClick={async () => { if (await f.change({ container: chosen })) onClose(); }}>{t('vehicle.apply')}</button>
        </footer>
      </div>
    </div>, document.body);
}
