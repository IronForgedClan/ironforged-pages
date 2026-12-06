/** Warms the seasonal visibility cache that useSiteAccess gates on. Mounted once in App.tsx. */
import { useEffect, useState } from 'react';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import {
  normalizeSeasonalVisibilityScope,
  readCachedSeasonalEventType,
  readCachedSeasonalSignups,
  readCachedSeasonalVisibilityScope,
  type SeasonalEventType,
  writeCachedSeasonalEventEnded,
  writeCachedSeasonalEventType,
  writeCachedSeasonalSignups,
  writeCachedSeasonalVisibilityScope,
  type SeasonalVisibilityScope,
} from '@/lib/seasonalVisibilityScope';

/**
 * Warms the seasonal visibility scope cache that `useSiteAccess` gates on.
 *
 * Mounted once at the app root, because the nav entry and the route guard have to know the
 * scope *before* the user can click through; fetched only by the seasonal pages, they would
 * decide from a cold cache. Fetching here
 * means an admiral-scoped season is hidden from the navbar and blocked at the URL from the
 * first paint the scope is known.
 *
 * @returns The resolved scope (null until the first fetch lands) and the active event type.
 *   Returning state (rather than only writing localStorage) is what re-renders the guards and
 *   the `/seasonal-event` route once the answer arrives, even when the scope is unchanged.
 */
export function useSeasonalVisibility(): {
  scope: SeasonalVisibilityScope | null;
  eventType: SeasonalEventType;
  signups: boolean;
} {
  const [scope, setScope] = useState<SeasonalVisibilityScope | null>(() =>
    readCachedSeasonalVisibilityScope(),
  );
  const [eventType, setEventType] = useState<SeasonalEventType>(readCachedSeasonalEventType);
  // State, not just storage: a sign-ups change on its own must still re-render the navbar.
  const [signups, setSignups] = useState<boolean>(readCachedSeasonalSignups);

  useEffect(() => {
    let cancelled = false;
    async function loadScope(): Promise<void> {
      try {
        const headers = authHeaders();
        const response = await fetch(`${API_URLS.API}/clan/seasonal-event/visibility`, {
          credentials: 'include',
          headers,
        });
        if (!response.ok) return;
        const payload = await response.json();
        const nextScope = normalizeSeasonalVisibilityScope(payload?.visibility_scope);
        writeCachedSeasonalVisibilityScope(nextScope);
        writeCachedSeasonalEventType(payload?.event_type);
        writeCachedSeasonalSignups(payload?.signups);
        if (typeof payload?.ended === 'boolean') {
          writeCachedSeasonalEventEnded(payload.ended);
        } else if (typeof payload?.event_ended === 'boolean') {
          writeCachedSeasonalEventEnded(payload.event_ended);
        }
        if (!cancelled) {
          setScope(nextScope);
          setEventType(readCachedSeasonalEventType());
          setSignups(readCachedSeasonalSignups());
        }
      } catch {
        // Endpoint unavailable: keep the cached scope, and the guards stay on their
        // restrictive default rather than exposing a gated season.
      }
    }
    void loadScope();
    return () => {
      cancelled = true;
    };
  }, []);

  return { scope, eventType, signups };
}
