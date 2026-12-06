/** Fallback public brand when config has not set a display name. */
export const DEFAULT_CLAN_SKILLS_DISPLAY_NAME = 'John Ironforged';

const STORAGE_KEY = 'ironforged_clan_skills_display_name';
const DISPLAY_NAME_MAX_LEN = 64;

/**
 * Normalizes the clan-skills public display name for UI rendering.
 *
 * @param value - Raw API / storage value.
 * @returns Safe display name.
 */
export function normalizeClanSkillsDisplayName(value: unknown): string {
  // Strip C0 controls + DEL via code points (avoids eslint no-control-regex).
  const withoutControls = Array.from(String(value ?? ''))
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('');
  const cleaned = withoutControls.replace(/\s+/g, ' ').trim();
  if (!cleaned) return DEFAULT_CLAN_SKILLS_DISPLAY_NAME;
  return cleaned.slice(0, DISPLAY_NAME_MAX_LEN);
}

/**
 * Reads cached display name for instant paint before /visibility returns.
 */
export function readCachedClanSkillsDisplayName(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const cached = window.localStorage.getItem(STORAGE_KEY);
    if (!cached) return null;
    return normalizeClanSkillsDisplayName(cached);
  } catch {
    return null;
  }
}

/**
 * Persists display name for follow-up renders / navbar.
 */
export function writeCachedClanSkillsDisplayName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, normalizeClanSkillsDisplayName(name));
  } catch {
    // ignore quota / private mode
  }
}
