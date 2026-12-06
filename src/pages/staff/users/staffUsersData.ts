/**
 * Types, constants and pure helpers for the staff Users page (StaffUsersPage and its parts):
 * row shapes, auth headers, display-name cleanup, pagination window and Discord import parsing.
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
  roles?: Role[];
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

/** Sortable table columns. */
export type SortKey = 'name' | 'discord_id' | 'rsn' | 'status';

/** Sort direction for table columns. */
export type SortDir = 'asc' | 'desc';

/** Page token used by numbered pagination (page index or ellipsis gap). */
export type PageToken = number | 'ellipsis';

export const ROWS_PER_PAGE_OPTIONS = [25, 50, 100] as const;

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
 * Builds a compact page-number window with ellipsis for large page counts.
 *
 * @param current - 1-based current page.
 * @param total - Total page count.
 * @param siblingCount - How many neighbors to keep on each side of the current page.
 * @returns Tokens to render as numbered buttons or ellipsis gaps.
 */
export function buildPageWindow(current: number, total: number, siblingCount = 1): PageToken[] {
  if (total <= 1) return [1];
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const tokens: PageToken[] = [];
  const left = Math.max(2, current - siblingCount);
  const right = Math.min(total - 1, current + siblingCount);

  tokens.push(1);
  if (left > 2) tokens.push('ellipsis');
  for (let page = left; page <= right; page += 1) {
    tokens.push(page);
  }
  if (right < total - 1) tokens.push('ellipsis');
  tokens.push(total);
  return tokens;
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
