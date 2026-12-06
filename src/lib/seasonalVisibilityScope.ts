/**
 * Seasonal visibility scope and active event type, cached in localStorage so the navbar and the
 * /seasonal-event guard can decide before the API answers.
 */

export type SeasonalVisibilityScope = 'member' | 'admiral';
/** 'none' covers no event and any non-Delve row the API still returns. */
export type SeasonalEventType = 'delve' | 'none';

const EVENT_TYPE_STORAGE_KEY = 'ironforged_seasonal_event_type';

/**
 * Reads the cached active seasonal event type.
 *
 * @returns Cached type; 'none' when unset or unknown.
 */
export function readCachedSeasonalEventType(): SeasonalEventType {
  if (typeof window === 'undefined') return 'none';
  return window.localStorage.getItem(EVENT_TYPE_STORAGE_KEY) === 'delve' ? 'delve' : 'none';
}

/**
 * Persists the active seasonal event type.
 *
 * @param type - Raw type from the API; anything but 'delve' is stored as 'none'.
 * @returns Nothing.
 */
export function writeCachedSeasonalEventType(type: unknown): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(EVENT_TYPE_STORAGE_KEY, type === 'delve' ? 'delve' : 'none');
}

const STORAGE_KEY = 'ironforged_seasonal_visibility_scope';
const ENDED_STORAGE_KEY = 'ironforged_seasonal_event_ended';

/**
 * Normalizes unknown seasonal scope values into a supported scope.
 *
 * @param value - Raw scope value from API or storage.
 * @returns Supported visibility scope.
 */
export function normalizeSeasonalVisibilityScope(value: unknown): SeasonalVisibilityScope {
  return String(value || '')
    .trim()
    .toLowerCase() === 'admiral'
    ? 'admiral'
    : 'member';
}

/**
 * Reads seasonal visibility scope from local storage.
 *
 * @returns Cached scope when available; otherwise null.
 */
export function readCachedSeasonalVisibilityScope(): SeasonalVisibilityScope | null {
  if (typeof window === 'undefined') return null;
  const cached = window.localStorage.getItem(STORAGE_KEY);
  if (!cached) return null;
  return normalizeSeasonalVisibilityScope(cached);
}

/**
 * Persists seasonal visibility scope in local storage.
 *
 * @param scope - Scope to cache for instant follow-up renders.
 * @returns Nothing.
 */
export function writeCachedSeasonalVisibilityScope(scope: SeasonalVisibilityScope): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, scope);
}

/**
 * Reads whether the seasonal event has ended (from visibility/state cache).
 *
 * @returns Cached ended flag when set; otherwise null (unknown).
 */
export function readCachedSeasonalEventEnded(): boolean | null {
  if (typeof window === 'undefined') return null;
  const cached = window.localStorage.getItem(ENDED_STORAGE_KEY);
  if (cached === '1') return true;
  if (cached === '0') return false;
  return null;
}

/**
 * Persists whether the seasonal event has ended.
 *
 * @param ended - True when Results mode should apply.
 * @returns Nothing.
 */
export function writeCachedSeasonalEventEnded(ended: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ENDED_STORAGE_KEY, ended ? '1' : '0');
}

const SIGNUPS_STORAGE_KEY = 'ironforged_seasonal_signups';

/** Whether the active seasonal event takes website sign-ups (cached from the visibility answer; default no). */
export function readCachedSeasonalSignups(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(SIGNUPS_STORAGE_KEY) === '1';
}

/** Persists the sign-ups flag; anything but `true` is stored as no. */
export function writeCachedSeasonalSignups(value: unknown): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SIGNUPS_STORAGE_KEY, value === true ? '1' : '0');
}

/**
 * Where the navbar's Seasonal entry goes. It shows whenever any seasonal page is viewable: the board if the viewer
 * may see it, else sign-ups when the event takes them (or for seasonal staff, who can see that page before dates
 * are set); otherwise it is hidden.
 */
export function seasonalNavTarget(v: {
  board: boolean;
  signups: boolean;
  seasonalStaff: boolean;
}): string | null {
  if (v.board) return '/seasonal-event';
  return v.signups || v.seasonalStaff ? '/seasonal-signup' : null;
}
