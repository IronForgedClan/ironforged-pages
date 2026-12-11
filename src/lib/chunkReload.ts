/**
 * Recovery for stale code-split chunks after a deploy.
 *
 * The app lazy-loads every route (`lazy(() => import(...))`). When a new version deploys,
 * chunk filenames are re-hashed and the old ones stop existing. A browser that had the site
 * open across the deploy then navigates to a route whose chunk changed, requests the old hash,
 * and gets a 404 (public/assets/404.html; before 2026-12-11 it got index.html as HTML, which some
 * browsers may still have cached). The dynamic import rejects, and with no recovery it crashes the render
 * (blank page). These helpers detect that specific failure and reload once to pull fresh assets.
 */

import { ComponentType, lazy, LazyExoticComponent } from 'react';

const RELOAD_GUARD_KEY = 'ironforged_chunk_reload_at';
// Minimum gap between forced reloads. Long enough that a genuinely broken deploy can't spin the
// tab in a reload loop, short enough that a normal deploy transition recovers on the next nav.
const RELOAD_COOLDOWN_MS = 15000;

/**
 * Heuristically decides whether an error is a failed dynamic-import / stale-chunk load rather
 * than an ordinary application error. Kept deliberately broad because the exact message varies
 * by browser (Chrome, Firefox, Safari all word it differently).
 *
 * @param error - The thrown value from a render error or a rejected import.
 * @returns True when the error looks like a code-split chunk that failed to load.
 */
export function isChunkLoadError(error: unknown): boolean {
  const message =
    (typeof error === 'string' && error) ||
    (error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : '');
  if (!message) return false;
  const normalized = message.toLowerCase();
  return (
    normalized.includes('failed to fetch dynamically imported module') ||
    normalized.includes('error loading dynamically imported module') ||
    normalized.includes('importing a module script failed') ||
    normalized.includes('unable to preload css') ||
    // Chrome's wording when the SPA fallback returns index.html (HTML) for a missing .js chunk:
    // "Failed to load module script: Expected a JavaScript-or-Wasm module script but the server
    // responded with a MIME type of 'text/html'."
    normalized.includes('failed to load module script') ||
    normalized.includes('expected a javascript') ||
    normalized.includes('responded with a mime type') ||
    // Older bundlers / generic chunk-load naming.
    normalized.includes('chunkloaderror') ||
    normalized.includes('loading chunk') ||
    // The MIME-mismatch case: SPA fallback served index.html for a missing .js/.css.
    (normalized.includes('unexpected token') && normalized.includes('<'))
  );
}

/**
 * Forces a single full-page reload to fetch the current `index.html` and its fresh chunk hashes,
 * guarded so a persistently-failing load can't put the tab into an infinite reload loop.
 *
 * @returns True if a reload was triggered; false if suppressed by the cooldown.
 */
export function reloadForFreshChunks(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // If sessionStorage is unavailable we still reload; the worst case is one extra reload.
  }
  window.location.reload();
  return true;
}

/**
 * Wraps a lazy route import so stale-chunk failures self-heal instead of crashing to a dead error
 * screen. Covers both failure shapes seen after a deploy:
 *
 * 1. The dynamic import *rejects* (chunk 404 → SPA fallback HTML → MIME error).
 * 2. The import *resolves to an empty/undefined module* (some browsers surface a failed
 *    modulepreload this way), so reading the named export throws a plain
 *    `TypeError: Cannot read properties of undefined`.
 *
 * In both cases the tab is running an old build whose chunk hashes no longer exist, so we reload
 * once (cooldown-guarded) to pull the current `index.html` and its fresh chunks, suspending in the
 * meantime so React shows the Suspense fallback rather than the error boundary.
 *
 * @param importFn - The module import (e.g. `() => import('@/pages/HomePage')`).
 * @param exportName - The named export to render as the route component.
 * @returns A `React.lazy` component with deploy-transition recovery baked in.
 */
/**
 * Downloads the given route chunks in the background.
 *
 * Every page is code-split, so the first click on a link paid for its
 * download. Fetching them while the browser is idle makes navigation a render
 * rather than a round trip.
 *
 * The caller passes the list deliberately: warming *every* registered route
 * would drag down the three.js bundle behind the forge prototype, which is
 * three quarters of a megabyte nobody asked for. Failures are ignored — this
 * is speculative, and a real navigation reports its own errors.
 *
 * @param imports - The dynamic imports to warm.
 * @returns Nothing; runs in the background.
 */
export function preloadRouteChunks(imports: (() => Promise<unknown>)[]): void {
  const run = () => {
    for (const importFn of imports) void importFn().catch(() => undefined);
  };

  const idle = typeof window !== 'undefined' ? window.requestIdleCallback : undefined;
  if (idle) idle(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}

export function lazyRoute<TModule, TName extends keyof TModule>(
  importFn: () => Promise<TModule>,
  exportName: TName,
): LazyExoticComponent<TModule[TName] extends ComponentType<infer P> ? ComponentType<P> : never> {
  type RouteComponent = TModule[TName] extends ComponentType<infer P> ? ComponentType<P> : never;
  return lazy(async () => {
    try {
      const module = await importFn();
      const Component = module?.[exportName] as RouteComponent | undefined;
      if (!Component) {
        // Resolved without the expected export — the "empty module" symptom of a stale chunk.
        throw new Error('error loading dynamically imported module: missing export');
      }
      return { default: Component };
    } catch (error) {
      if (isChunkLoadError(error) && reloadForFreshChunks()) {
        // Reload scheduled; never resolve so Suspense keeps showing until the page swaps.
        return new Promise<{ default: RouteComponent }>(() => {});
      }
      throw error;
    }
  }) as LazyExoticComponent<RouteComponent>;
}

/**
 * Installs global recovery for stale code-split chunks after a deploy. Listens for:
 * - Vite's `vite:preloadError` (a modulepreload/dynamic import failed),
 * - unhandled promise rejections (a rejected `import()` that escaped a boundary),
 * - uncaught errors (the MIME "failed to load module script" console error).
 *
 * Any chunk-load signal triggers a single cooldown-guarded reload. Call once at app startup.
 *
 * @returns Nothing.
 */
export function installChunkReloadGuard(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    // Prevent Vite's default (which rethrows) so we control recovery via a clean reload.
    event.preventDefault();
    reloadForFreshChunks();
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason)) {
      reloadForFreshChunks();
    }
  });
  window.addEventListener('error', (event) => {
    // `error` events fire for failed module script loads (message-only, no thrown Error object).
    if (isChunkLoadError(event.error) || isChunkLoadError(event.message)) {
      reloadForFreshChunks();
    }
  });
}
