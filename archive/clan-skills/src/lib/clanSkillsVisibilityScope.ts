export type ClanSkillsVisibilityScope = 'member' | 'admiral';

const STORAGE_KEY = 'ironforged_clan_skills_visibility_scope';

/**
 * Normalizes clan-skills / clan-skills visibility scope.
 * Defaults to admiral (not open to all members).
 *
 * @param value - Raw scope value from API or storage.
 * @returns Supported visibility scope.
 */
export function normalizeClanSkillsVisibilityScope(value: unknown): ClanSkillsVisibilityScope {
  return String(value || '')
    .trim()
    .toLowerCase() === 'member'
    ? 'member'
    : 'admiral';
}

/**
 * Reads clan-skills visibility scope from local storage.
 *
 * @returns Cached scope when available; otherwise null.
 */
export function readCachedClanSkillsVisibilityScope(): ClanSkillsVisibilityScope | null {
  if (typeof window === 'undefined') return null;
  try {
    const cached = window.localStorage.getItem(STORAGE_KEY);
    if (!cached) return null;
    return normalizeClanSkillsVisibilityScope(cached);
  } catch {
    return null;
  }
}

/**
 * Persists clan-skills visibility scope in local storage.
 *
 * @param scope - Scope to cache for instant follow-up renders.
 * @returns Nothing.
 */
export function writeCachedClanSkillsVisibilityScope(scope: ClanSkillsVisibilityScope): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, scope);
  } catch {
    // Private mode / blocked storage — ignore; access checks fall back to admiral.
  }
}
