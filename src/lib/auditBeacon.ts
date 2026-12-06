/**
 * Fire-and-forget client audit events (POST /auth/audit) from the staff mention and infographic
 * makers, the event parser and the drop inbox.
 */

import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';

/** Allowlisted client audit actions (must match ironforged-services CLIENT_AUDIT_ACTIONS). */
type ClientAuditAction =
  | 'mention_maker_open'
  | 'mention_maker_copy'
  | 'infographic_maker_open'
  | 'infographic_maker_export'
  | 'event_parser_open'
  | 'event_parser_extract'
  | 'event_parser_copy'
  | 'drop_inbox_open';

/**
 * Fire-and-forget staff-tool audit beacon. Never throws; failures are ignored.
 *
 * @param action - Allowlisted action name.
 * @param details - Optional small JSON-safe payload (no secrets).
 */
export function auditBeacon(action: ClientAuditAction, details?: Record<string, unknown>): void {
  try {
    const headers = jsonAuthHeaders();

    void fetch(`${API_URLS.API}/auth/audit`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ action, details: details ?? null }),
      keepalive: true,
    }).catch(() => {
      /* ignore */
    });
  } catch {
    /* ignore */
  }
}
