/**
 * Types, constants and pure helpers for the staff Users page (StaffUsersPage and its parts):
 * row shapes, display-name cleanup, role groups and Discord import parsing.
 */

/** An RBAC permission (id + display name). */
interface Permission {
  id: string;
  name: string;
}

/** An RBAC role with its color and (optionally) its granted permissions. */
export interface Role {
  id: string;
  name: string;
  color: string;
  permissions?: Permission[];
}

/** A user row in the management table, including ban status and assigned roles. */
export interface StaffUser {
  discord_id: string;
  username: string | null;
  global_name: string | null;
  rsn: string | null;
  is_banned: boolean;
  avatar?: string | null;
  /** First seen on the site (ISO); the users route's `created_at`. */
  created_at?: string | null;
  roles?: Role[];
  /** False when no roster entry matches by Discord id or RSN (the API decides). */
  on_roster?: boolean;
  /** Clan roster rank, null when not on the roster. */
  rank?: string | null;
  last_login_at?: string | null;
  login_count?: number | null;
  /** Role ids the rank implies they lack / hold without it; null when rank and roles agree. */
  rank_mismatch?: { missing: string[]; extra: string[] } | null;
}

/** A normalized user record ready for the bulk-import endpoint. */
interface ImportUserRecord {
  discord_id: string;
  rsn?: string;
  username?: string;
  global_name?: string;
  nick?: string;
  display_name?: string;
  rank?: string;
  roles?: string[];
}

/** Aggregate outcome of a bulk import run. */
export interface ImportSummary {
  imported: number;
  failed: number;
  autoBanned: number;
  autoUnbanned: number;
}

// The server caps a single page at 500 rows, so we page through offsets to load everyone.
// Without this, client-side search/filters silently miss any user past the first page.
export const USERS_PAGE_SIZE = 500;
export const MAX_USER_PAGES = 40;

/** Staff / team / app roles shown first in the manage panel. */
export const MANAGE_ROLE_GROUPS: { title: string; ids: string[] }[] = [
  {
    title: 'Staff ranks',
    ids: ['staff', 'brigadier', 'admirals', 'marshal', 'owners'],
  },
  {
    title: 'Teams',
    ids: ['events_team', 'seasonal_team', 'discord_team', 'recruitment_team', 'pvm_mentor_team'],
  },
  {
    title: 'App / admin',
    ids: ['developer', 'super_admin'],
  },
];

/**
 * Roles the panel shows but cannot change. Ranks and membership follow the Iron Forged roster (the
 * API's sync would undo an edit); super admin comes from the SUPER_ADMIN_IDS secret.
 */
export const READ_ONLY_ROLE_IDS = new Set([
  'staff',
  'brigadier',
  'admirals',
  'marshal',
  'owners',
  'member',
  'prospect',
  'super_admin',
]);

// Matches emoji/pictographs, regional-indicator flag letters, variation selectors and ZWJ.
// Deliberately avoids \p{Emoji} because that also matches plain digits 0-9.
// The variation selector (\uFE0F) and ZWJ (\u200D) are kept as separate alternatives
// rather than inside the character class — combining marks in a class trip the
// no-misleading-character-class lint rule.
const EMOJI_PATTERN = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]|\uFE0F|\u200D/gu;

/**
 * Removes emoji/decorative characters from a display string and normalizes whitespace.
 *
 * @param value - Raw name value that may contain emoji or decoration.
 * @returns Cleaned string, or empty string when input is nullish.
 */
export function stripEmojis(value: string | null | undefined): string {
  if (!value) return '';
  return String(value).replace(EMOJI_PATTERN, '').replace(/\s+/g, ' ').trim();
}

/**
 * Resolves the best human-readable, emoji-free label for a user row.
 *
 * @param staffUser - User record to label.
 * @returns Cleaned display name with a sensible fallback.
 */
export function cleanDisplayName(staffUser: StaffUser): string {
  return stripEmojis(staffUser.global_name) || stripEmojis(staffUser.username) || 'Unknown';
}

/**
 * Whether the user carries the slag role.
 *
 * @param staffUser - User to inspect.
 * @returns True when the slag role is assigned.
 */
export function userHasSlagRole(staffUser: StaffUser): boolean {
  return (staffUser.roles || []).some((role) => role.id === 'slag');
}

/**
 * Normalizes mixed JSON import formats into bulk endpoint user records.
 *
 * @param raw - JSON payload from Discord/user export.
 * @returns List of normalized users for bulk import.
 */
export function normalizeImportedUsers(raw: unknown): ImportUserRecord[] {
  const discordRoleMap = new Map<string, string>();
  if (raw && typeof raw === 'object' && Array.isArray((raw as { roles?: unknown[] }).roles)) {
    for (const role of (raw as { roles: unknown[] }).roles) {
      if (!role || typeof role !== 'object') continue;
      const roleRecord = role as Record<string, unknown>;
      const roleId = String(roleRecord.id ?? '').trim();
      const roleName = String(roleRecord.name ?? '').trim();
      if (roleId && roleName) {
        discordRoleMap.set(roleId, roleName);
      }
    }
  }

  const asArray = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { users?: unknown[] }).users)
      ? (raw as { users: unknown[] }).users
      : raw && typeof raw === 'object' && Array.isArray((raw as { members?: unknown[] }).members)
        ? (raw as { members: unknown[] }).members
        : [];

  return asArray
    .map((entry) => {
      const userRecord = entry as Record<string, unknown>;
      const discordId = String(
        userRecord.discord_id ??
          userRecord.discordId ??
          userRecord.user_id ??
          userRecord.userId ??
          userRecord.id ??
          (userRecord.user && typeof userRecord.user === 'object'
            ? (userRecord.user as Record<string, unknown>).id
            : '') ??
          '',
      ).trim();

      const username = stripEmojis(userRecord.username as string) || undefined;
      const globalName =
        stripEmojis((userRecord.globalName ?? userRecord.global_name) as string) || undefined;
      const nick = stripEmojis(userRecord.nick as string) || undefined;
      // Discord nicknames ARE the clan RSN, so the nickname takes priority when
      // populating RSN; explicit rsn fields only fill in when there's no nickname.
      const rsn =
        stripEmojis((userRecord.nick ?? userRecord.rsn ?? userRecord.RSN) as string) || undefined;
      const displayName =
        stripEmojis(
          (userRecord.display_name ??
            userRecord.displayName ??
            userRecord.nick ??
            userRecord.globalName ??
            userRecord.global_name ??
            userRecord.username) as string,
        ) || undefined;
      const rank = String(userRecord.rank ?? '').trim() || undefined;

      let roles: string[] = [];
      const rawRoles = Array.isArray(userRecord.roles)
        ? userRecord.roles
        : Array.isArray(userRecord.roleNames)
          ? userRecord.roleNames
          : Array.isArray(userRecord.role_names)
            ? userRecord.role_names
            : Array.isArray(userRecord.roleIds)
              ? userRecord.roleIds
              : Array.isArray(userRecord.role_ids)
                ? userRecord.role_ids
                : null;

      if (Array.isArray(rawRoles)) {
        roles = rawRoles
          .map((roleValue) => {
            if (typeof roleValue === 'string') return roleValue;
            if (roleValue && typeof roleValue === 'object') {
              const roleRecord = roleValue as Record<string, unknown>;
              return String(roleRecord.id ?? roleRecord.name ?? '').trim();
            }
            return '';
          })
          .filter(Boolean);
      } else if (typeof userRecord.roles === 'string') {
        roles = userRecord.roles
          .split(/[;,|]/)
          .map((roleValue) => roleValue.trim())
          .filter(Boolean);
      }

      roles = roles.map((roleName) => discordRoleMap.get(roleName) || roleName);
      roles = Array.from(new Set(roles.map((roleName) => roleName.trim()).filter(Boolean)));

      return {
        discord_id: discordId,
        rsn,
        username,
        global_name: globalName,
        nick,
        display_name: displayName,
        rank,
        roles,
      };
    })
    .filter((entry) => /^\d{17,20}$/.test(entry.discord_id));
}

/**
 * Icon path for a clan rank, falling back to iron for names without an icon of their own.
 *
 * @param rank - Rank name from the roster (free text).
 * @returns Public path of the rank icon.
 */
export function rankIconSrc(rank: string | null | undefined): string {
  const key = String(rank || '').toLowerCase();
  const known = ['god', 'myth', 'legend', 'dragon', 'rune', 'adamant', 'mithril', 'iron'].find(
    (name) => key.includes(name),
  );
  return `/rank-icons/${known ?? 'iron'}.${known === 'god' ? 'gif' : 'png'}`;
}
