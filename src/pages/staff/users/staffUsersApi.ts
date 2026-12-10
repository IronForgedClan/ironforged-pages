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
