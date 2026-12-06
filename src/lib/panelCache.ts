/**
 * A tiny stale-while-revalidate cache for the homepage side panel.
 *
 * The panel unmounts a tab's body when you switch away from it, so without
 * this every click refetched and the panel flashed empty. Cached data paints
 * immediately and a refetch runs behind it only once the entry is stale.
 *
 * Deliberately in memory only: this is about not refetching while you click
 * around one visit, not about surviving a reload.
 */

import { useEffect, useState } from 'react';

/** How long an entry is served without a background refresh. */
const FRESH_MS = 2 * 60 * 1000;

type Entry = { value: unknown; at: number; inFlight?: Promise<unknown> };

const cache = new Map<string, Entry>();

/**
 * Fills `key` ahead of anything rendering it.
 *
 * The side panel unmounts a tab's body when you switch away, so the first
 * click on a tab used to start its fetch. Warming the entry while the page is
 * idle means the tab paints from cache instead.
 *
 * @param key - Cache key; null is a no-op (e.g. signed out).
 * @param fetcher - Loads the value. A rejection is swallowed: this is a
 *   speculative warm-up, and the real read will surface any error itself.
 */
export function prefetch<T>(key: string | null, fetcher: () => Promise<T>): void {
  if (!key) return;

  const entry = cache.get(key);
  if (entry?.inFlight) return;
  if (entry && Date.now() - entry.at < FRESH_MS) return;

  const request = fetcher()
    .then((value) => {
      cache.set(key, { value, at: Date.now() });
      return value;
    })
    .catch(() => {
      // Leave nothing cached; useCached will fetch and report properly.
      const current = cache.get(key);
      if (current?.value === undefined) cache.delete(key);
      return undefined;
    })
    .finally(() => {
      const current = cache.get(key);
      if (current) delete current.inFlight;
    });

  cache.set(key, { ...(entry ?? { value: undefined, at: 0 }), inFlight: request });
}

/**
 * Reads `key` from cache, revalidating in the background when it is stale.
 *
 * @param key - Cache key; null disables the fetch entirely (e.g. signed out).
 * @param fetcher - Loads a fresh value. Rejecting leaves the cached value alone.
 * @returns The cached or freshly loaded value, plus whether anything failed
 *   while there was nothing cached to fall back on.
 */
export function useCached<T>(key: string | null, fetcher: () => Promise<T>) {
  const cached = key ? (cache.get(key)?.value as T | undefined) : undefined;
  // State is tagged with its key so a key change never shows the previous
  // key's value (e.g. the last profile while the next one loads).
  const [state, setState] = useState<{ key: string | null; value: T | undefined }>({
    key,
    value: cached,
  });
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const value = state.key === key ? state.value : cached;
  const error = key !== null && errorKey === key;

  useEffect(() => {
    if (!key) return;
    let alive = true;

    const entry = cache.get(key);
    // Paint what we already have before deciding whether to refresh.
    if (entry) setState({ key, value: entry.value as T });
    if (entry && Date.now() - entry.at < FRESH_MS) return;

    // A second tab switch mid-flight joins the running request rather than
    // starting another one.
    const request =
      (entry?.inFlight as Promise<T> | undefined) ??
      fetcher().then((fresh) => {
        cache.set(key, { value: fresh, at: Date.now() });
        return fresh;
      });

    if (entry) entry.inFlight = request;
    else cache.set(key, { value: undefined, at: 0, inFlight: request });

    request
      .then((fresh) => {
        if (alive) {
          setState({ key, value: fresh });
          setErrorKey(null);
        }
      })
      .catch(() => {
        // Keep whatever was cached; only report when there is nothing to show.
        if (alive && cache.get(key)?.value === undefined) setErrorKey(key);
        cache.delete(key);
      })
      .finally(() => {
        const current = cache.get(key);
        if (current) delete current.inFlight;
      });

    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { value, error, loading: value === undefined && !error };
}
