/** Status label and tone for an API client row, derived from revocation and expiry. */
import type { ApiClient } from './types';

const EXPIRING_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Medium local date, e.g. "Dec 9, 2026". */
export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString([], { dateStyle: 'medium' });

export type ClientStatus = {
  kind: 'revoked' | 'expired' | 'expiring' | 'active' | 'no-expiry';
  label: string;
};

/**
 * Revoked wins over everything; otherwise expiry decides. `expiring` means within 14 days.
 *
 * @param now Passed in so tests can pin the clock.
 */
export function clientStatus(
  client: Pick<ApiClient, 'revoked_at' | 'expires_at'>,
  now: Date,
): ClientStatus {
  if (client.revoked_at) return { kind: 'revoked', label: 'Revoked' };
  if (!client.expires_at) return { kind: 'no-expiry', label: 'No expiry' };
  const left = new Date(client.expires_at).getTime() - now.getTime();
  if (left <= 0) return { kind: 'expired', label: 'Expired' };
  const label = `Expires ${formatDay(client.expires_at)}`;
  return { kind: left <= EXPIRING_DAYS * DAY_MS ? 'expiring' : 'active', label };
}
