import type { Account } from '../data/useAccount';
import type { Tell } from '../data/useTold';
import type { Route } from '../domain/route';
import type { Translator } from '../i18n';

/** What every section gets. */
export interface Page {
  t: Translator;
  account: Account;
  route: Route;
  go: (to: Route) => void;
  swap: (to: Route) => void;
  tell: Tell;
  /** Whether the section is the open one; the others stay as they were left. */
  active: boolean;
  /** Counts how often everything was asked for again, for sections that load something of their own. */
  round: number;
}
