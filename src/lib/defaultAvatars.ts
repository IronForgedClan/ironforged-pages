/**
 * Default member portraits used when someone has no linked Discord avatar.
 *
 * Instead of everyone sharing a single fallback, avatar-less members are assigned one of
 * several portraits. The choice is deterministic (seeded by the member's identity) so the
 * same person always gets the same portrait — no flicker on re-render and consistency
 * between the roster, team panels, and their profile page.
 *
 * To add more portraits: drop the files in /public/default-avatars/ and list their paths
 * in DEFAULT_AVATAR_POOL below. Only include files that actually exist to avoid 404s.
 */

/**
 * All available default portraits, as absolute /public paths. The first entry doubles as
 * the ultimate onError fallback (see {@link DEFAULT_AVATAR_IMAGE}).
 */
const DEFAULT_AVATAR_POOL: readonly string[] = [
  '/default-avatar.png',
  '/default-avatars/bob-cat.png',
  '/default-avatars/wise-old-man.png',
  '/default-avatars/man.png',
  '/default-avatars/gnome-child.png',
];

/**
 * Single fallback portrait used for the last-resort onError swap (when even a Discord
 * avatar fails to load). Kept stable and always present.
 */
const DEFAULT_AVATAR_IMAGE = DEFAULT_AVATAR_POOL[0];

/**
 * Deterministically picks a default portrait for a member from {@link DEFAULT_AVATAR_POOL}.
 *
 * Uses a small FNV-1a hash of the seed so the same seed always maps to the same portrait.
 * Falls back to the first portrait when no usable seed is provided.
 *
 * @param seed - A stable identifier for the member (Discord id, RSN, or display name).
 * @returns The chosen portrait path (absolute /public path).
 */
export function pickDefaultAvatar(seed: string | null | undefined): string {
  if (DEFAULT_AVATAR_POOL.length <= 1) return DEFAULT_AVATAR_IMAGE;
  const key = String(seed || '')
    .trim()
    .toLowerCase();
  if (!key) return DEFAULT_AVATAR_IMAGE;

  // FNV-1a 32-bit hash — cheap, stable, and well-distributed for short strings.
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const index = (hash >>> 0) % DEFAULT_AVATAR_POOL.length;
  return DEFAULT_AVATAR_POOL[index];
}
