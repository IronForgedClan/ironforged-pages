/**
 * Coerce unknown API / UI values into a single-line string for rendering.
 * Prevents React from painting raw arrays like `["clear"]` as multi-line junk.
 *
 * @param value - Unknown value from an API body, error, or activity field.
 * @param fallback - Used when value is empty / non-displayable.
 */
export function displayText(value: unknown, fallback = ''): string {
  if (value == null) return fallback;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const parts = value.map((part) => displayText(part, '')).filter(Boolean);
    return parts.length ? parts.join(' · ') : fallback;
  }
  if (value instanceof Error) return value.message || fallback;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['message', 'error', 'detail', 'description']) {
      const nested = displayText(record[key], '');
      if (nested) return nested;
    }
  }
  return fallback;
}
