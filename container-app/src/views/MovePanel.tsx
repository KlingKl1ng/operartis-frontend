import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, PackageMinus, PackagePlus, RotateCw, TriangleAlert, Undo2 } from 'lucide-react';
import { Choice } from '../../../app-shared/look/ui';
import type { Loading } from '../data/useLoading';
import { STEPS_CM } from '../data/useMoving';
import type { Item, RuleError } from '../domain/types';
import { en } from '../i18n/en';
import { onWheels, type TextKey, type Translator } from '../i18n';
import { LoadFigures, weightTrouble } from './LoadPanel';

const FEW_PROBLEMS = 4;
const MOST_MISSING = 30;

/** "Container 1 · P-100 · overlaps another box" */
export function ruleText(t: Translator, error: RuleError, items: ReadonlyMap<string, Item>, boxName: (number: number) => string): string {
  const what = t((error.code in en.rule ? `rule.${error.code}` : 'rule.other') as TextKey);
  return [error.container ? boxName(error.container) : '', error.item_id ? items.get(error.item_id)?.sku : '', what].filter(Boolean).join(' · ');
}

/** Beside the picture while boxes are moved by hand: the picked box, what is not loaded, and whether every rule is kept. */
export function MovePanel({ t, f }: { t: Translator; f: Loading }) {
  const { moving, number, container } = f;
  if (!container) return null;
  const { box, item, check, checking, changed } = moving;
  const boxName = (at: number) => t.box(container, at);
  const step = moving.stepCm * 10;
  const errors = check && !check.check.passed ? check.check.errors : [];
  const broken = check !== null && !check.check.passed;
  const count = moving.loads?.length ?? 0;
  // Where the weight lies is no rule a load must keep, but it has to be seen.
  const trouble = f.solved && weightTrouble(t, f.here?.load ?? null, f.solved.plan.settings);
  const pad: Array<{ at: string; hint: TextKey; icon: typeof ArrowUp; dx: number; dy: number }> = [
    { at: 'is-up', hint: 'move.far', icon: ArrowUp, dx: 0, dy: -step }, { at: 'is-left', hint: 'move.front', icon: ArrowLeft, dx: -step, dy: 0 },
    { at: 'is-right', hint: 'move.doors', icon: ArrowRight, dx: step, dy: 0 }, { at: 'is-down', hint: 'move.near', icon: ArrowDown, dx: 0, dy: step },
  ];
  return (
    <aside className="desk-side is-moving" aria-label={t('move.title')}>
      <header>
        <h3>{t('move.title')}</h3>
        <p role="status" className={`state ${!changed || checking ? '' : broken ? 'is-over' : check ? 'is-within' : ''}`}>
          {changed && (checking ? t('move.checking') : broken ? <><TriangleAlert size={17} aria-hidden="true" />{errors.length === 1 ? t('move.problem') : t('move.problems', { count: t.number(errors.length) })}</> : check && <><Check size={17} aria-hidden="true" />{t('move.legal')}</>)}
        </p>
      </header>
      <div className="move-body">
        {trouble && <p className="move-weight"><TriangleAlert size={17} aria-hidden="true" />{trouble}</p>}
        {errors.length > 0 && !checking && (
          <ul className="move-errors">
            {errors.slice(0, FEW_PROBLEMS).map((error, index) => <li key={index}>{ruleText(t, error, f.items, boxName)}</li>)}
            {errors.length > FEW_PROBLEMS && <li>{t('move.more', { count: t.number(errors.length - FEW_PROBLEMS) })}</li>}
          </ul>
        )}
        {box && item ? (
          <section className="move-box">
            <p><strong>{item.sku}{item.name && ` · ${item.name}`}</strong><small>{t('move.position', { front: t.metres(box.x), side: t.metres(box.y), up: t.metres(box.z) })}</small></p>
            <div className="move-pad" role="group" aria-label={t('move.pad')}>
              {pad.map((way) => <button key={way.at} type="button" className={`square ${way.at}`} aria-label={t(way.hint)} title={t(way.hint)} onClick={() => moving.nudge(way.dx, way.dy)}><way.icon size={20} /></button>)}
            </div>
            <div className="move-step"><span>{t('move.by')}</span><Choice<string> label={t('move.by')} value={String(moving.stepCm)} options={STEPS_CM.map((cm) => ({ value: String(cm), label: `${t.number(cm)} cm` }))} onChange={(cm) => moving.setStepCm(Number(cm))} /></div>
            <div className="acts">
              <button type="button" className="btn line small" disabled={!moving.canTurn} title={t('move.turn_key')} onClick={moving.turn}><RotateCw size={17} aria-hidden="true" />{t('move.turn')}</button>
              <button type="button" className="btn line small" title={t('move.take_out_key')} onClick={moving.takeOut}><PackageMinus size={17} aria-hidden="true" />{t('move.take_out')}</button>
            </div>
            <label className="field"><span>{t('move.to')}</span>
              <select value="" onChange={(event) => { if (event.target.value) moving.moveTo(Number(event.target.value)); }}>
                <option value="">…</option>
                {Array.from({ length: count }, (_, index) => index + 1).filter((at) => at !== number).map((at) => <option key={at} value={at}>{boxName(at)}</option>)}
                <option value={count + 1}>{t(onWheels(container) ? 'move.new_vehicle' : 'move.new_container')}</option>
              </select>
            </label>
          </section>
        ) : <p className="move-hint">{t('move.hint')}</p>}
        {moving.missing.length > 0 && (
          <section className="move-missing">
            <h4>{t('move.not_loaded')}</h4>
            <ul>
              {moving.missing.slice(0, MOST_MISSING).map(({ item: line, quantity }) => (
                <li key={line.id}><span><strong>{line.sku}</strong><small>{t('move.line', { units: t.count('unit', quantity), size: t.sides(line) })}</small></span><button type="button" className="square" title={t('move.put_in')} aria-label={t('move.put_in_name', { name: line.sku, box: boxName(number) })} onClick={() => moving.putIn(line.id)}><PackagePlus size={20} /></button></li>
              ))}
            </ul>
          </section>
        )}
        <section className="move-figures"><h4>{t.box(container, number)}</h4><LoadFigures t={t} f={f} /></section>
      </div>
      <footer>
        <button type="button" className="btn dark" disabled={!changed || checking || broken || f.keeping} aria-busy={f.keeping} onClick={() => { void f.keepMoved(); }}>{t(f.keeping ? 'move.keeping' : 'move.keep')}</button>
        <button type="button" className="square" disabled={!changed || f.keeping} aria-label={t('move.undo_key')} title={t('move.undo_key')} onClick={moving.undo}><Undo2 size={20} /></button>
        <button type="button" className="plain" disabled={f.keeping} onClick={moving.end}>{t(changed ? 'move.discard' : 'move.leave')}</button>
      </footer>
    </aside>
  );
}
