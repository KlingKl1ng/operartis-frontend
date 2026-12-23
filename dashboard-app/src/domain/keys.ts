// API keys: which still work, and how many a person may have.
import type { ApiKey, Run } from '../api/types';
import { timeOf } from './time';

export const MOST_KEYS = 5;
/** The server counts every key that is not revoked, also one that has expired. */
export const countKeys = (keys: ApiKey[]) => keys.filter((key) => !key.revoked_at).length;
export const keyState = (key: ApiKey, now = Date.now()): 'revoked' | 'expired' | 'active' => {
  const end = timeOf(key.expires_at);
  return key.revoked_at ? 'revoked' : end !== null && end <= now ? 'expired' : 'active';
};
export const keyOf = (run: Run): string => (run.api_key_name && run.api_key_prefix ? `${run.api_key_name} (${run.api_key_prefix})` : run.api_key_name || run.api_key_prefix || '');
