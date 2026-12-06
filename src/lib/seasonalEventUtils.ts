/** RSN normalization shared by seasonal icons and the staff weekly recap. */
/**
 * Normalizes RSN-ish values for robust matching.
 *
 * @param value - Player name input from roster/submission data.
 * @returns Canonical normalized key.
 */
export function normalizeRsnKey(value: string | null | undefined): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}
