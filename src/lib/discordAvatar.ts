/** Discord avatar CDN URLs for staff user admin. */
/**
 * Builds the CDN URL for a Discord user's avatar.
 *
 * @param userId - Discord snowflake.
 * @param avatarHash - Avatar hash, or null for the default avatar.
 * @returns Fully-qualified image URL.
 */
export function getDiscordAvatarUrl(userId: string, avatarHash: string | null | undefined): string {
  if (!avatarHash) {
    try {
      const defaultIndex = Number((BigInt(userId) >> 22n) % 6n);
      return `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;
    } catch {
      return 'https://cdn.discordapp.com/embed/avatars/0.png';
    }
  }
  const ext = avatarHash.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}`;
}
