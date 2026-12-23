import type { OpenOrder } from './types';

/** A row of the list of open orders while it is typed. */
export interface OrderDraft { quantity: string; date: string }

export const toDraft = (order: OpenOrder): OrderDraft => ({ quantity: String(order.quantity), date: order.arrivalDate });

/** A number as it is typed, with a comma or a point; null when it is not one. */
export function typedNumber(text: string): number | null {
  const number = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(number) ? number : null;
}

/** The rows that are complete: a quantity above zero and an arrival date. */
export const completeOrders = (drafts: OrderDraft[]): OpenOrder[] => drafts.flatMap((draft) => {
  const quantity = typedNumber(draft.quantity);
  return quantity !== null && quantity > 0 && draft.date ? [{ quantity, arrivalDate: draft.date }] : [];
});

/** Units on their way, over all open orders. */
export const openOrdersTotal = (orders: OpenOrder[] | undefined) => (orders || []).reduce((sum, order) => sum + order.quantity, 0);
