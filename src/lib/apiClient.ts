/**
 * Shared fetch helpers for the ironforged-services gateway: the staging bearer headers and the one-shot
 * cookie retry. Base URLs live in api-config.ts; every gateway call builds on these two files.
 */

import { API_URLS } from '@/lib/api-config';

/** localStorage key for the bearer the staging dev-login stores; prod relies on the session cookie. */
const STAGING_TOKEN_KEY = 'staging_auth_token';

/**
 * @returns `Authorization` for the staging bearer when one is stored, otherwise no headers.
 */
export function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const stagingToken = localStorage.getItem(STAGING_TOKEN_KEY);
  if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;
  return headers;
}

/**
 * @returns JSON `Content-Type` plus the staging bearer when one is stored.
 */
export function jsonAuthHeaders(): Record<string, string> {
  return { 'Content-Type': 'application/json', ...authHeaders() };
}

/**
 * Fetches a gateway path with the staging bearer, retrying cookie-only once if that bearer is
 * stale (401). A stale bearer would otherwise lock a signed-in staff member out on staging.
 *
 * @param path - API path beginning with a slash.
 * @param init - Fetch init overrides; do not set Content-Type for FormData bodies.
 * @param baseHeaders - Headers placed before the bearer, e.g. a JSON Content-Type.
 * @returns The Response (after at most one retry).
 */
export async function apiFetchWithAuthFallback(
  path: string,
  init?: RequestInit,
  baseHeaders: Record<string, string> = {},
): Promise<Response> {
  const token = localStorage.getItem(STAGING_TOKEN_KEY);
  const headers: Record<string, string> = {
    ...baseHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init?.headers as Record<string, string> | undefined),
  };
  let res = await fetch(`${API_URLS.API}${path}`, { credentials: 'include', ...init, headers });
  if (res.status === 401 && token) {
    delete headers.Authorization;
    res = await fetch(`${API_URLS.API}${path}`, { credentials: 'include', ...init, headers });
    if (res.ok) localStorage.removeItem(STAGING_TOKEN_KEY);
  }
  return res;
}
