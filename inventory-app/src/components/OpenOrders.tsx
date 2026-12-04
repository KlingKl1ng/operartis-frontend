import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { OpenOrder } from '../domain/types';
import type { Translator } from '../i18n';

interface Draft {
  quantity: string;
  date: string;
}

const toDraft = (order: OpenOrder): Draft => ({ quantity: String(order.quantity), date: order.arrivalDate });

/** The rows that are complete: a quantity above zero and an arrival date. */
const complete = (drafts: Draft[]): OpenOrder[] => drafts.flatMap((draft) => {
  const quantity = Number(draft.quantity.trim().replace(',', '.'));
  return draft.quantity.trim() !== '' && Number.isFinite(quantity) && quantity > 0 && draft.date
    ? [{ quantity, arrivalDate: draft.date }]
    : [];
});

/** Units on their way, over all open orders. */
export const openOrdersTotal = (orders: OpenOrder[] | undefined) => (orders || []).reduce((sum, order) => sum + order.quantity, 0);

/**
 * The orders of one product that are placed and not yet received: a quantity
 * and the day it arrives for each. A row counts once it has both; a half-filled
 * row stays on screen and is not taken.
 */
export function OpenOrdersEditor({ orders, onChange, decisionDate, t }: {
  orders: OpenOrder[];
  onChange: (orders: OpenOrder[]) => void;
  /** The day the stock figure is from (the day before the forecast starts), if the forecast has dates. */
  decisionDate: string | null;
  t: Translator;
}) {
  const [drafts, setDrafts] = useState<Draft[]>(() => orders.map(toDraft));
  const take = (next: Draft[]) => {
    setDrafts(next);
    onChange(complete(next));
  };
  const change = (index: number, patch: Partial<Draft>) => take(drafts.map((draft, position) => (position === index ? { ...draft, ...patch } : draft)));
  const overdue = decisionDate !== null && drafts.some((draft) => draft.date !== '' && draft.date <= decisionDate);

  return (
    <div className="inv-value-list inv-open-orders">
      {drafts.length > 0 && (
        <div className="inv-value-list-head">
          <span>{t('quantity')}</span>
          <span>{t('arrivalDate')}</span>
          <span />
        </div>
      )}
      {drafts.map((draft, index) => (
        <div className="inv-value-row" key={index}>
          <input
            className="ops-input"
            type="number"
            inputMode="decimal"
            min={0}
            value={draft.quantity}
            aria-label={t('quantity')}
            aria-invalid={(draft.quantity.trim() !== '' && !(Number(draft.quantity) > 0)) || undefined}
            onChange={(event) => change(index, { quantity: event.target.value })}
          />
          <input
            className="ops-input"
            type="date"
            value={draft.date}
            aria-label={t('arrivalDate')}
            onChange={(event) => change(index, { date: event.target.value })}
          />
          <button className="ops-icon-button inv-small-icon" type="button" aria-label={t('remove')} title={t('remove')} onClick={() => take(drafts.filter((_, position) => position !== index))}>
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      {drafts.length === 0 && <p className="inv-hint">{t('openOrdersNone')}</p>}
      <div className="inv-value-list-foot">
        <button className="ops-button is-quiet is-small" type="button" onClick={() => setDrafts([...drafts, { quantity: '', date: '' }])}>
          <Plus size={13} /> {t('openOrderAdd')}
        </button>
        {drafts.length > 0 && (
          <span className="inv-sum">{t('inTransit')}: {t.format.number(openOrdersTotal(complete(drafts)), 0, 2)}</span>
        )}
      </div>
      {overdue && <p className="inv-hint">{t('openOrderOverdue', t.format.date(decisionDate))}</p>}
    </div>
  );
}
