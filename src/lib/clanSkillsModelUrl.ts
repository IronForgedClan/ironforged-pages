/** Bundled fallback when no custom model is uploaded. */
export const DEFAULT_CLAN_SKILLS_MODEL_URL = '/clan-skills/yume-itai.glb';

const STORAGE_KEY = 'ironforged_clan_skills_model_path';

/**
 * Normalizes an API-relative model path from visibility / config / race payloads.
 *
 * @param value - Raw `modelUrl` from the API (relative path or null).
 * @returns Relative path starting with `/clan/…`, or null for the bundled default.
 */
export function normalizeClanSkillsModelPath(value: unknown): string | null {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (raw.startsWith('/clan/xp-race/model')) return raw;
  return null;
}

/**
 * Resolves the viewer URL: custom API model (absolute) or bundled Pages asset.
 *
 * @param apiPath - Relative path from the API, or null.
 * @param apiBase - Gateway base (`API_URLS.API`).
 */
export function resolveClanSkillsModelUrl(
  apiPath: string | null | undefined,
  apiBase: string,
): string {
  const path = normalizeClanSkillsModelPath(apiPath);
  if (!path) return DEFAULT_CLAN_SKILLS_MODEL_URL;
  const base = String(apiBase || '').replace(/\/$/, '');
  if (!base) return DEFAULT_CLAN_SKILLS_MODEL_URL;
  return `${base}${path}`;
}

/**
 * Reads cached custom model path for instant paint before /visibility returns.
 */
export function readCachedClanSkillsModelPath(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeClanSkillsModelPath(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Persists custom model path (or clears when falling back to bundled default).
 */
export function writeCachedClanSkillsModelPath(path: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = normalizeClanSkillsModelPath(path);
    if (!normalized) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // ignore quota / private mode
  }
}

/**
 * Formats byte size for config UI.
 *
 * @param bytes - File size in bytes.
 */
export function formatClanSkillsModelBytes(bytes: number | null | undefined): string {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
