/**
 * Pure logic for the staff Users page: which problem bucket(s) a person falls in, list filtering
 * and the permissions their roles add up to. No React, so it is unit-tested directly.
 */
import { cleanDisplayName, userHasSlagRole, type Role, type StaffUser } from './staffUsersData';

/** Problem buckets shown as filter tiles. */
export type BucketId = 'off_roster' | 'rank_mismatch' | 'banned' | 'new_week';

/** A clan roster entry, keyed by Discord id in {@link RosterMap}. The rank comes on the user row. */
export interface RosterEntry {
  rsn: string | null;
}

/** Roster by Discord id. */
export type RosterMap = Map<string, RosterEntry>;

/** Search, bucket and role filters applied to the list. */
export interface UserFilters {
  search: string;
  bucket: BucketId | null;
  roleId: string;
}

const WEEK_MS = 7 * 86_400_000;

/**
 * Buckets a person falls in. `off_roster` is skipped when the roster is unknown, so a failed
 * roster load does not flag everyone.
 *
 * @param user - Person to check.
 * @param roster - Clan roster, or null when it could not be loaded.
 * @param now - Epoch ms used for the "new this week" window.
 * @returns Bucket ids, in display order.
 */
export function bucketsFor(user: StaffUser, roster: RosterMap | null, now: number): BucketId[] {
  const found: BucketId[] = [];
  if (roster && !roster.has(user.discord_id)) found.push('off_roster');
  if (
    user.rank_mismatch &&
    (user.rank_mismatch.missing.length || user.rank_mismatch.extra.length)
  ) {
    found.push('rank_mismatch');
  }
  if (user.is_banned || userHasSlagRole(user)) found.push('banned');
  const created = user.created_at ? Date.parse(user.created_at) : NaN;
  if (Number.isFinite(created) && now - created < WEEK_MS) found.push('new_week');
  return found;
}

/**
 * Counts people per bucket.
 *
 * @param users - Everyone loaded.
 * @param roster - Clan roster, or null.
 * @param now - Epoch ms.
 * @returns A count for every bucket id.
 */
export function countBuckets(
  users: StaffUser[],
  roster: RosterMap | null,
  now: number,
): Record<BucketId, number> {
  const counts: Record<BucketId, number> = {
    off_roster: 0,
    rank_mismatch: 0,
    banned: 0,
    new_week: 0,
  };
  for (const user of users) for (const id of bucketsFor(user, roster, now)) counts[id] += 1;
  return counts;
}

/**
 * Applies the list filters; all must match.
 *
 * @param users - Everyone loaded.
 * @param filters - Search text, bucket tile and role.
 * @param roster - Clan roster, or null.
 * @param now - Epoch ms.
 * @returns The people to list, in input order.
 */
export function filterUsers(
  users: StaffUser[],
  filters: UserFilters,
  roster: RosterMap | null,
  now: number,
): StaffUser[] {
  const lookup = filters.search.trim().toLowerCase();
  return users.filter((user) => {
    if (filters.roleId !== 'all' && !(user.roles || []).some((r) => r.id === filters.roleId)) {
      return false;
    }
    if (filters.bucket && !bucketsFor(user, roster, now).includes(filters.bucket)) return false;
    if (!lookup) return true;
    return [
      user.discord_id,
      cleanDisplayName(user),
      user.username,
      user.global_name,
      user.rsn,
    ].some((field) =>
      String(field || '')
        .toLowerCase()
        .includes(lookup),
    );
  });
}

/**
 * Permission names the person's roles grant together.
 *
 * @param user - Person whose roles to read.
 * @param roles - All roles with their permissions (from the roles endpoint).
 * @returns Sorted, de-duplicated permission names.
 */
export function effectivePermissions(user: StaffUser, roles: Role[]): string[] {
  const held = new Set((user.roles || []).map((role) => role.id));
  const names = new Set<string>();
  for (const role of roles) {
    if (!held.has(role.id)) continue;
    for (const permission of role.permissions || []) names.add(permission.name);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Tile label, list tag and state colour for each bucket. */
export const BUCKET_META: Record<BucketId, { label: string; tag: string; color: string }> = {
  off_roster: { label: 'Not on the roster', tag: 'Off roster', color: '#e6b450' },
  rank_mismatch: { label: 'Rank and roles disagree', tag: 'Rank/roles', color: '#c792ea' },
  banned: { label: 'Banned', tag: 'Banned', color: '#f07178' },
  new_week: { label: 'New this week', tag: 'New', color: '#59c2ff' },
};

/** Bucket ids in tile order. */
export const BUCKET_ORDER: BucketId[] = ['off_roster', 'rank_mismatch', 'banned', 'new_week'];
