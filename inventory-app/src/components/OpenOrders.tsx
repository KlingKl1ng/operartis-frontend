import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Drawer } from '../../../app-shared/look/ui';
import { completeOrders, openOrdersTotal, toDraft, typedNumber, type OrderDraft } from '../domain/openOrders';
import type { OpenOrder } from '../domain/types';
import type { Translator } from '../i18n';

/** The orders on their way. A row counts once it has a quantity and a date. */
export function OpenOrdersEditor({ t, orders, decisionDate, onChange }: { t: Translator; orders: OpenOrder[]; /** The day the stock is from; an order due by then arrives the next morning. */ decisionDate: string | null; onChange: (orders: OpenOrder[]) => void }) {
  const [drafts, setDrafts] = useState<OrderDraft[]>(() => orders.map(toDraft));
  const change = (next: OrderDraft[]) => { setDrafts(next); onChange(completeOrders(next)); };
  const setRow = (index: number, patch: Partial<OrderDraft>) => change(drafts.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  const wrong = (row: OrderDraft) => { const quantity = typedNumber(row.quantity); return row.quantity.trim() !== '' && (quantity === null || quantity <= 0); };
  const overdue = decisionDate !== null && drafts.some((row) => row.date !== '' && row.date <= decisionDate);
  return (
    <div className="open-orders">
      {drafts.length === 0 ? <p className="none">{t('orders.none')}</p> : (
        <table className="figures is-entry">
          <thead><tr><th scope="col">{t('orders.quantity')}</th><th scope="col">{t('orders.date')}</th><td /></tr></thead>
          <tbody>
            {drafts.map((row, index) => (
              <tr key={index}>
                <td><input type="text" inputMode="decimal" autoComplete="off" aria-label={`${t('orders.quantity')} ${index + 1}`} aria-invalid={wrong(row) || undefined} value={row.quantity} onChange={(event) => setRow(index, { quantity: event.target.value })} /></td>
                <td><input type="date" aria-label={`${t('orders.date')} ${index + 1}`} value={row.date} onChange={(event) => setRow(index, { date: event.target.value })} /></td>
                <td><button type="button" className="square" aria-label={`${t('leadtime.remove')} ${index + 1}`} title={t('leadtime.remove')} onClick={() => change(drafts.filter((_, at) => at !== index))}><X size={17} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="setup-line">
        <button type="button" className="plain" onClick={() => setDrafts([...drafts, { quantity: '', date: '' }])}><Plus size={16} />{t('orders.add')}</button>
        {drafts.length > 0 && <p className="note">{t('orders.sum', { count: t.number(openOrdersTotal(completeOrders(drafts)), 0, 2) })}</p>}
      </div>
      {overdue && <p className="note">{t('orders.overdue', { date: t.date(decisionDate) })}</p>}
    </div>
  );
}

/** The open orders of one product, or (product null) the default for all of them. */
export function OpenOrdersWindow({ t, product, orders, own, hasDefault, decisionDate, onChange, onReset, onClose }: {
  t: Translator; product: string | null; orders: OpenOrder[]; own: boolean; hasDefault: boolean; decisionDate: string | null; onChange: (orders: OpenOrder[]) => void; onReset: () => void; onClose: () => void;
}) {
  // The rows are typed text: going back to the default starts them over.
  const [round, setRound] = useState(0);
  return (
    <Drawer title={product === null ? t('orders.default') : t('orders.of', { product })} closeLabel={t('page.close')} onClose={onClose}>
      <p className="note">{t(product === null ? 'orders.default_hint' : own ? 'orders.own_hint' : 'orders.inherited_hint')} {product !== null && own && hasDefault && <button type="button" className="plain" onClick={() => { onReset(); setRound(round + 1); }}>{t('params.use_default')}</button>}</p>
      <OpenOrdersEditor key={round} t={t} orders={orders} decisionDate={decisionDate} onChange={onChange} />
      <button type="button" className="btn dark drawer-done" onClick={onClose}>{t('page.done')}</button>
    </Drawer>
  );
}
