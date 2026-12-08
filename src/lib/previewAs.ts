/**
 * Staging-only "preview as" state: the chosen X-Preview-As value lives in localStorage and a
 * window.fetch wrapper adds it to calls to our own API hosts. A wrapper (not apiClient) because
 * many call sites use fetch directly. main.tsx only installs it when __PREVIEW_PANEL__ is on,
 * so production bundles drop this module.
 */
import { API_URLS } from '@/lib/api-config';

const STORAGE_KEY = 'ironforged_preview_as';
const HEADER = 'X-Preview-As';

export function readPreviewAs(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

export function writePreviewAs(value: string): void {
  localStorage.setItem(STORAGE_KEY, value);
}

export function clearPreviewAs(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/** Absolute form, so Vite-proxy paths and absolute origins compare the same way as Request.url. */
const absolute = (url: string): string => new URL(url, window.location.href).href;

const WRAPPED = Symbol('previewFetch');

/** Wraps window.fetch to add X-Preview-As to API requests while a value is stored. Idempotent. */
export function installPreviewFetch(): void {
  if ((window.fetch as unknown as Record<symbol, boolean>)[WRAPPED]) return;
  const original = window.fetch.bind(window);
  const prefixes = [API_URLS.API, API_URLS.AUTH, API_URLS.ATTENDANCE].map(absolute);

  const wrapped = (input: RequestInfo | URL, init?: RequestInit) => {
    const value = readPreviewAs();
    const url = absolute(input instanceof Request ? input.url : String(input));
    if (!value || !prefixes.some((prefix) => url.startsWith(prefix))) return original(input, init);

    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
    headers.set(HEADER, value);
    return original(input, { ...init, headers });
  };
  (wrapped as unknown as Record<symbol, boolean>)[WRAPPED] = true;
  window.fetch = wrapped;
}
