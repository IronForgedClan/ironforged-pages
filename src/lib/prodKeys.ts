/**
 * Production keys from staging. The staging API never holds prod access, so staging's API clients
 * page signs in to prod itself and calls prod's /admin/api-clients with that sign-in. Prod allows
 * exactly this: ironforged-services `keyConsoleOrigin` (CORS) and `sanitizeReturnUrl` (login return),
 * both limited to this page and the key routes.
 *
 * The prod token lives in sessionStorage (gone when the tab closes) and is sent only to prod's key
 * routes, never with cookies.
 */
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';

const PROD_API = 'https://api.ironforged.gg';
const TOKEN_KEY = 'ironforged_prod_keys_token';
const TARGET_KEY = 'ironforged_keys_target';
/** Query marker on the login return URL, so AuthContext hands the token here, not to staging. */
const MARKER = 'prod_keys';

export const prodKeysToken = () => sessionStorage.getItem(TOKEN_KEY);
export const forgetProdKeysToken = () => sessionStorage.removeItem(TOKEN_KEY);

/**
 * Keeps a prod sign-in's `?auth_token=` when the URL carries the prod_keys marker.
 * @returns Whether the token was prod's (the caller must then not store it as staging's).
 */
export function captureProdKeysToken(params: URLSearchParams): boolean {
  const token = params.get('auth_token');
  if (params.get(MARKER) !== '1' || !token) return false;
  sessionStorage.setItem(TOKEN_KEY, token);
  return true;
}

/** This page's path; prod's login returns to it and nowhere else on this site (KEY_CONSOLE_PATH). */
const PAGE_PATH = '/staff/web-admin/api-clients';

/** Prod's login, returning to this page with the marker. */
export function prodKeysLoginUrl(): string {
  const back = new URL(PAGE_PATH, window.location.origin);
  back.searchParams.set(MARKER, '1');
  return `${PROD_API}/auth/login?return_url=${encodeURIComponent(back.toString())}`;
}

/** The environment last picked on this page, so a prod sign-in comes back to Production. */
export const rememberedTarget = () => sessionStorage.getItem(TARGET_KEY) ?? undefined;
export const rememberTarget = (t: string) => sessionStorage.setItem(TARGET_KEY, t);

/**
 * Base URL and fetch init for the key routes: prod with the prod sign-in when `viaProd`, otherwise
 * this site's own API with its usual session.
 */
export function keysEndpoint(viaProd: boolean, json: boolean): { base: string; init: RequestInit } {
  const type: Record<string, string> = json ? { 'Content-Type': 'application/json' } : {};
  if (viaProd) {
    const token = prodKeysToken();
    return {
      base: `${PROD_API}/admin/api-clients`,
      init: {
        credentials: 'omit',
        headers: { ...type, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      },
    };
  }
  return {
    base: `${API_URLS.API}/admin/api-clients`,
    init: { credentials: 'include', headers: { ...type, ...authHeaders() } },
  };
}
