import type { Translator } from '../i18n';
import type { OrderDecision } from './types';

/**
 * Why the decision day's order is what it is, in one line: the day, the stock
 * position against that day's s, and what follows from it.
 */
export function decisionReason(decision: OrderDecision, t: Translator): string {
  const values = { day: decision.date ? t.date(decision.date) : t('run.today'), position: t.number(decision.inventoryPosition), s: t.number(decision.reorderPoint) };
  if (decision.orderQty <= 0) return t('order.not_due', values);
  // (r, s, q): whole lots of the fixed quantity.
  if (decision.lotSize) return t('order.lots', { ...values, lots: t.number(Math.round(decision.orderQty / decision.lotSize)), q: t.number(decision.lotSize) });
  const reason = t('order.due', { ...values, S: t.number(decision.orderUpTo) });
  // More than the gap to S: the order was raised to the minimum order quantity.
  return decision.orderQty > Math.round(decision.orderUpTo - decision.inventoryPosition) ? `${reason} (${t('order.raised')})` : reason;
}
