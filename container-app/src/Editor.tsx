// Moving boxes by hand: the panel over the 3D view. The page keeps the draft; the server checks every change.
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, LoaderCircle, PackageMinus, PackagePlus, RotateCw, TriangleAlert, Undo2, X } from 'lucide-react';
import type { TextKey, Translator } from './i18n';
import type { BoxPlace, Item, RuleError } from './types';

export const STEPS_CM = [1, 5, 10, 50];

const RULE_TEXT: Record<string, TextKey> = {
  overlap: 'ruleOverlap', outside_container: 'ruleOutside', not_fully_supported: 'ruleSupport', too_much_weight_on_top: 'ruleOnTop',
  stands_on_unstackable: 'ruleUnstackable', payload_exceeded: 'rulePayload', out_of_reach: 'ruleReach', blocks_earlier_stop: 'ruleBlocks',
  rotation_not_allowed: 'ruleRotation', temperatures_mixed: 'ruleTemperatures', needs_reefer: 'ruleReefer', hazard_classes_mixed: 'ruleHazards',
  too_many_containers: 'ruleTooMany',
};

export function ruleText(error: RuleError, items: Map<string, Item>, t: Translator): string {
  const what = t(RULE_TEXT[error.code] ?? 'ruleOther');
  const item = error.item_id ? items.get(error.item_id) : null;
  return [error.container ? t('containerN', error.container) : '', item ? item.sku : '', what].filter(Boolean).join(' · ');
}

export interface EditState { checking: boolean; passed: boolean | null; errors: RuleError[] }

export function EditPanel({
  t, items, box, item, number, containers, stepCm, onStep, onMove, canTurn, onTurn, onTakeOut, onMoveTo,
  missing, onPutIn, state, canUndo, onUndo, onDiscard, onKeep, keeping, changed,
}: {
  t: Translator; items: Map<string, Item>; box: BoxPlace | null; item: Item | null; number: number; containers: number;
  stepCm: number; onStep: (cm: number) => void; onMove: (dx: number, dy: number) => void; canTurn: boolean; onTurn: () => void;
  onTakeOut: () => void; onMoveTo: (target: number) => void;
  missing: Array<{ item: Item; quantity: number }>; onPutIn: (itemId: string) => void;
  state: EditState; canUndo: boolean; onUndo: () => void; onDiscard: () => void; onKeep: () => void; keeping: boolean; changed: boolean;
}) {
  const step = stepCm * 10;
  const metres = (mm: number) => t.n(mm / 1000, 2);
  const tone = state.checking ? '' : state.passed === false ? 'is-bad' : state.passed ? 'is-good' : '';
  return (
    <aside className="cnt-editor" aria-label={t('editTitle')}>
      <header>
        <strong>{t('editTitle')}</strong>
        {changed && (
          <span className={`ops-pill ${tone}`} role="status">
            {state.checking ? <LoaderCircle size={11} className="cnt-spin" /> : state.passed === false ? <TriangleAlert size={11} /> : <Check size={11} />}
            {state.checking ? t('editChecking') : state.passed === false ? t('editProblems', state.errors.length) : t('editLegal')}
          </span>
        )}
        <button type="button" className="ops-icon-button" onClick={onDiscard} title={t('editDiscard')} aria-label={t('editDiscard')}><X size={15} /></button>
      </header>
      {state.passed === false && !state.checking && (
        <ul className="cnt-editor-errors">
          {state.errors.slice(0, 4).map((error, index) => <li key={index}>{ruleText(error, items, t)}</li>)}
          {state.errors.length > 4 && <li>{t('editMore', state.errors.length - 4)}</li>}
        </ul>
      )}

      {box && item ? (
        <section className="cnt-editor-box">
          <div>
            <strong>{item.sku}{item.name ? ` · ${item.name}` : ''}</strong>
            <small>{t('editPosition', metres(box.x), metres(box.y), metres(box.z))}</small>
          </div>
          <div className="cnt-editor-pad" role="group" aria-label={t('editMove')}>
            <button type="button" onClick={() => onMove(0, -step)} title={t('editFar')} aria-label={t('editFar')} className="is-up"><ArrowUp size={15} /></button>
            <button type="button" onClick={() => onMove(-step, 0)} title={t('editFront')} aria-label={t('editFront')} className="is-left"><ArrowLeft size={15} /></button>
            <button type="button" onClick={() => onMove(step, 0)} title={t('editDoors')} aria-label={t('editDoors')} className="is-right"><ArrowRight size={15} /></button>
            <button type="button" onClick={() => onMove(0, step)} title={t('editNear')} aria-label={t('editNear')} className="is-down"><ArrowDown size={15} /></button>
          </div>
          <div className="cnt-editor-steps" role="radiogroup" aria-label={t('editStep')}>
            {STEPS_CM.map((cm) => <button key={cm} type="button" role="radio" aria-checked={stepCm === cm} className={stepCm === cm ? 'is-active' : ''} onClick={() => onStep(cm)}>{t.n(cm)} cm</button>)}
          </div>
          <div className="cnt-editor-actions">
            <button type="button" className="cnt-button" disabled={!canTurn} onClick={onTurn} title={t('editTurnKey')}><RotateCw size={14} />{t('editTurn')}</button>
            <button type="button" className="cnt-button" onClick={onTakeOut} title={t('editTakeOutKey')}><PackageMinus size={14} />{t('editTakeOut')}</button>
            <label className="cnt-editor-move">
              <span>{t('editMoveTo')}</span>
              <select className="ops-select" value="" onChange={(event) => { if (event.target.value) onMoveTo(Number(event.target.value)); }}>
                <option value="">…</option>
                {Array.from({ length: containers }, (_, k) => k + 1).filter((n) => n !== number).map((n) => <option key={n} value={n}>{t('containerN', n)}</option>)}
                <option value={containers + 1}>{t('editNewContainer')}</option>
              </select>
            </label>
          </div>
        </section>
      ) : (
        <p className="cnt-editor-hint">{t('editHint')}</p>
      )}

      {missing.length > 0 && (
        <section className="cnt-editor-missing">
          <h3>{t('editNotLoaded')}</h3>
          <ul>
            {missing.slice(0, 30).map(({ item: line, quantity }) => (
              <li key={line.id}>
                <span><strong>{line.sku}</strong><small>{t('editUnits', t.n(quantity), [line.length_cm, line.width_cm, line.height_cm].map((side) => t.n(side, side % 1 ? 1 : 0)).join(' × '))}</small></span>
                <button type="button" className="cnt-row-button" onClick={() => onPutIn(line.id)} title={t('editPutIn')} aria-label={`${t('editPutIn')}: ${line.sku}`}><PackagePlus size={15} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer>
        <button type="button" className="cnt-button" disabled={!canUndo} onClick={onUndo} title={t('editUndoKey')}><Undo2 size={14} />{t('editUndo')}</button>
        <button type="button" className="cnt-button is-primary" disabled={!changed || keeping || state.checking || state.passed === false} onClick={onKeep}>
          {keeping ? <LoaderCircle size={14} className="cnt-spin" /> : <Check size={14} />}{t('editKeep')}
        </button>
      </footer>
    </aside>
  );
}
