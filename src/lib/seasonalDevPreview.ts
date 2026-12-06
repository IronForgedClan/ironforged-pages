/**
 * Browser-scoped opt-in for the seasonal dev preview panel, set from staff Seasonal configuration.
 */

const STORAGE_KEY = 'ironforged_seasonal_dev_preview';

/**
 * Reads the seasonal developer-preview flag from local storage.
 *
 * The dev preview panel (mock data, access bypass, per-item toggles) is normally
 * local-only via `import.meta.env.DEV`. This browser-scoped flag lets staff opt
 * into the same preview in deployed environments without exposing it to anyone
 * else, since it lives purely in their own localStorage.
 *
 * @returns True when the preview has been enabled in this browser.
 */
export function readSeasonalDevPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Persists the seasonal developer-preview flag in local storage.
 *
 * @param enabled - Whether the preview should be active in this browser.
 * @returns Nothing.
 */
export function writeSeasonalDevPreview(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures (private mode, quota); preview simply stays off.
  }
}
