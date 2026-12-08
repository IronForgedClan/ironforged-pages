/**
 * API endpoint configuration for the Ironforged Pages frontend.
 *
 * The API host follows the site host: `<domain>` and `www.<domain>` call `api.<domain>`,
 * `dev.<domain>` calls `dev-api.<domain>`, and local or Pages preview hosts call the staging API.
 * Staging is `ironforged.dev` (API `api.ironforged.dev`); production is `ironforged.gg`.
 * Local dev routes through the Vite proxy instead (avoiding CORS/session issues). Each base can be
 * overridden with a `VITE_*` env var.
 */

const isDev = import.meta.env.DEV;

/** Staging API, used by local and Pages preview hosts (separate D1 from production). */
const STAGING_API = 'https://api.ironforged.dev';

/**
 * The API origin a site host talks to.
 *
 * @param hostname - The site's hostname, e.g. `window.location.hostname`.
 * @returns API origin without a trailing slash.
 */
export function apiBaseFor(hostname: string): string {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.pages.dev')) {
    return STAGING_API;
  }
  if (host.startsWith('dev.')) return `https://dev-api.${host.slice(4)}`;
  return `https://api.${host.replace(/^www\./, '')}`;
}

/**
 * True when this page build is running on a non-production site host
 * (local, Cloudflare Pages preview, the `ironforged.dev` staging domain, or a staging subdomain).
 *
 * @returns Whether the browser host should use the development API.
 */
export function isNonProductionSiteHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.includes('pages.dev') ||
    host.replace(/^www\./, '') === 'ironforged.dev' ||
    host.includes('staging.') ||
    host.startsWith('dev.')
  );
}

/**
 * @returns The API origin for the current browser host (staging when there is no window).
 */
function siteApiBase(): string {
  return typeof window === 'undefined' ? STAGING_API : apiBaseFor(window.location.hostname);
}

/**
 * @returns The API origin the RuneLite plugin calls for this site, shown to staff as the
 *   drop-intake origin.
 */
export function publicPluginApiOrigin(): string {
  return siteApiBase();
}

/**
 * Reads a Vite env var, falling back when it's unset or blank.
 *
 * @param key - The `VITE_*` env var name to read.
 * @param fallback - Value to use when the env var is missing or empty.
 * @returns The trimmed env value, or the fallback.
 */
const getUrl = (key: string, fallback: string): string => {
  const value = (import.meta.env as Record<string, string | undefined>)[key];
  return value && value.trim().length > 0 ? value.trim() : fallback;
};

/** Resolved base URLs for each backend the frontend talks to. */
export const API_URLS = {
  // Local Vite: proxy → staging API (see vite.config.ts). Deployed: the API for this site host.
  AUTH: getUrl('VITE_AUTH_URL', isDev ? '/auth-proxy' : siteApiBase()),
  ATTENDANCE: getUrl('VITE_ATTENDANCE_URL', isDev ? '/attendance-proxy' : siteApiBase()),
  API: getUrl('VITE_API_URL', isDev ? '/api-proxy' : siteApiBase()),
  // Sesh calendar worker. Required: there is no default host, so the events lists stay empty
  // until VITE_SESH_URL is set in the build environment.
  SESH: getUrl('VITE_SESH_URL', ''),
};

/** Iron Forged's Wise Old Man group id, used for group-scoped WOM lookups. */
export const IRONFORGED_WOM_GROUP_ID = '4446';
