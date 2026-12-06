import type { OrderDecision } from '../domain/types';
import type { Translator } from '../i18n';

/**
 * Why the decision day's order is what it is, in one line: the day, the stock
 * position against that day's s, and what follows from it.
 */
export function decisionReason(decision: OrderDecision, t: Translator): string {
  const whole = (value: number) => t.format.number(value, 0, 0);
  const day = decision.date ? t.format.date(decision.date) : t('today');
  if (decision.orderQty <= 0) return t('orderTodayNotDue', day, whole(decision.inventoryPosition), whole(decision.reorderPoint));
  // (r, s, q): whole lots of the fixed quantity.
  if (decision.lotSize) {
    return t('orderTodayLots', day, whole(decision.inventoryPosition), whole(decision.reorderPoint), whole(Math.round(decision.orderQty / decision.lotSize)), whole(decision.lotSize));
  }
  const reason = t('orderTodayDue', day, whole(decision.inventoryPosition), whole(decision.reorderPoint), whole(decision.orderUpTo));
  // More than the gap to S: the order was raised to the minimum order quantity.
  return decision.orderQty > Math.round(decision.orderUpTo - decision.inventoryPosition) ? `${reason} (${t('raisedToMoq')})` : reason;
}
