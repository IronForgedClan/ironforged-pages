/** Calls to the auth-admin API shared by the staff Users page's data hook and its lazy panels. */
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';

/** One audit entry from `GET /auth/admin/users/:discordId/audit`. */
export interface AuditEntry {
  at: string;
  action: string;
  actor: string | null;
  details: unknown;
}

/** Reads a JSON body, tolerating empty or non-JSON replies. */
async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

/**
 * Calls an auth-admin route and throws the server's message when it answers an error.
 *
 * @param path - Route under the auth base, e.g. `/auth/admin/roles`.
 * @param fallback - Message used when the server gives none.
 * @param init - Method and body for writes.
 * @returns The parsed JSON body.
 */
export async function call(path: string, fallback: string, init?: RequestInit) {
  const response = await fetch(`${API_URLS.AUTH}${path}`, {
    credentials: 'include',
    headers: jsonAuthHeaders(),
    ...init,
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(String(payload.error || fallback));
  return payload;
}

/**
 * Newest 20 audit entries by or about one person.
 *
 * @param discordId - The person's Discord id.
 * @returns Entries, newest first.
 */
export async function fetchUserAudit(discordId: string): Promise<AuditEntry[]> {
  const payload = await call(
    `/auth/admin/users/${encodeURIComponent(discordId)}/audit`,
    'Could not load activity.',
  );
  return (Array.isArray(payload.entries) ? payload.entries : []) as AuditEntry[];
}

/** The API accepts at most this many ids per purge request. */
const PURGE_BATCH = 200;

/** One person a purge removed (or, in a dry run, would remove). */
export interface PurgedPerson {
  discordId: string;
  username: string | null;
  globalName: string | null;
  rsn: string | null;
}

/** Result of `POST /auth/admin/users/purge-off-roster`, merged across batches. */
export interface PurgeResult {
  purged: PurgedPerson[];
  skipped: { discordId: string; reason: string }[];
}

/**
 * Asks the API to purge off-roster logins. The server re-checks who is off the roster and who is
 * protected, so `discordIds` is only a candidate list.
 *
 * @param discordIds - Candidates; sent in batches of 200.
 * @param dryRun - True to preview without deleting.
 * @returns Who was (or would be) purged and who was skipped, with reasons.
 */
export async function purgeOffRoster(discordIds: string[], dryRun: boolean): Promise<PurgeResult> {
  const merged: PurgeResult = { purged: [], skipped: [] };
  for (let i = 0; i < discordIds.length; i += PURGE_BATCH) {
    const payload = await call('/auth/admin/users/purge-off-roster', 'Could not purge logins.', {
      method: 'POST',
      body: JSON.stringify({ discordIds: discordIds.slice(i, i + PURGE_BATCH), dryRun }),
    });
    merged.purged.push(...((payload.purged || []) as PurgedPerson[]));
    merged.skipped.push(...((payload.skipped || []) as PurgeResult['skipped']));
  }
  return merged;
}
