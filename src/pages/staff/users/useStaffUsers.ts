/**
 * Data and writes for the staff Users page: loads users, roles and the clan roster once, and
 * patches each change into local state so the list never refetches for one edit.
 */
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { MAX_USER_PAGES, USERS_PAGE_SIZE, type Role, type StaffUser } from './staffUsersData';
import type { RosterMap } from './userProblems';

/** Reads a JSON body, tolerating empty or non-JSON replies. */
async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

/**
 * Calls an auth-admin route and throws the server's message when it answers an error.
 *
 * @param path - Route under the auth base, e.g. `/auth/admin/roles`.
 * @param fallback - Message used when the server gives none.
 * @param init - Method and body for writes.
 * @returns The parsed JSON body.
 */
async function call(path: string, fallback: string, init?: RequestInit) {
  const response = await fetch(`${API_URLS.AUTH}${path}`, {
    credentials: 'include',
    headers: jsonAuthHeaders(),
    ...init,
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(String(payload.error || fallback));
  return payload;
}

/**
 * Loads and edits staff user data.
 *
 * @returns Lists, flags, and the write actions the page and person panel call.
 */
export function useStaffUsers() {
  const { user, isAdmin, hasPermission } = useAuth();
  const canManageUsers = isAdmin || hasPermission('manage_users') || hasPermission('manage_roles');
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  // null means the roster did not load, so "not on the roster" is not reported at all.
  const [roster, setRoster] = useState<RosterMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  /** Loads everything; the first load shows the skeleton, later ones a quiet "refreshing". */
  const load = useCallback(
    async (showLoader = false): Promise<void> => {
      if (!user) return;
      if (showLoader) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const rolesPayload = await call('/auth/admin/roles', 'Failed to load roles.');
        // The API caps a page at 500, so page through offsets or search misses everyone after it.
        const all: StaffUser[] = [];
        for (let index = 0; index < MAX_USER_PAGES; index += 1) {
          const payload = await call(
            `/auth/admin/users?limit=${USERS_PAGE_SIZE}&offset=${index * USERS_PAGE_SIZE}`,
            'Failed to load users.',
          );
          const page = (Array.isArray(payload.users) ? payload.users : []) as StaffUser[];
          all.push(...page);
          if (page.length < USERS_PAGE_SIZE || all.length >= Number(payload.total || 0)) break;
        }
        setUsers(all);
        setRoles((Array.isArray(rolesPayload.roles) ? rolesPayload.roles : []) as Role[]);
        try {
          const members = ((await call('/clan/members', 'Failed to load the roster.')).members ||
            []) as { discord_id: string | null; rank: string | null; rsn: string | null }[];
          setRoster(
            new Map(
              members
                .filter((m) => m.discord_id)
                .map((m) => [String(m.discord_id), { rank: m.rank, rsn: m.rsn }]),
            ),
          );
        } catch {
          setRoster(null);
        }
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Failed to load users.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  /** Patches one person in local state. */
  const patch = (discordId: string, update: (entry: StaffUser) => StaffUser) =>
    setUsers((previous) =>
      previous.map((entry) => (entry.discord_id === discordId ? update(entry) : entry)),
    );

  /**
   * Runs a write with the shared busy key, permission guard and error/success banners.
   *
   * @param key - What is busy, e.g. `role:<id>:<role>`.
   * @param fallback - Error text when the server gives none.
   * @param action - The write; returns the success message.
   */
  async function write(key: string, fallback: string, action: () => Promise<string>) {
    if (!canManageUsers) {
      setError('You do not have permission to manage users.');
      return;
    }
    setBusy(key);
    setError(null);
    try {
      setSuccess(await action());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : fallback);
    } finally {
      setBusy(null);
    }
  }

  /** Assigns or removes one role. */
  const toggleRole = (discordId: string, roleId: string, assign: boolean) =>
    write(`role:${discordId}:${roleId}`, 'Failed to update user role.', async () => {
      await call('/auth/admin/user-roles', 'Failed to update user role.', {
        method: assign ? 'POST' : 'DELETE',
        body: JSON.stringify({ discord_id: discordId, role_id: roleId }),
      });
      patch(discordId, (entry) => {
        const held = entry.roles || [];
        if (!assign) return { ...entry, roles: held.filter((role) => role.id !== roleId) };
        if (held.some((role) => role.id === roleId)) return entry;
        const added = roles.find((role) => role.id === roleId) || {
          id: roleId,
          name: roleId,
          color: '#a8a29e',
        };
        return { ...entry, roles: [...held, added] };
      });
      return assign ? 'Role assigned.' : 'Role removed.';
    });

  /** Bans or unbans; a ban may carry a reason. */
  const setBan = (target: StaffUser, banned: boolean, reason = '') =>
    write(`ban:${target.discord_id}`, 'Failed to update ban status.', async () => {
      await call(`/auth/admin/users/${target.discord_id}/ban`, 'Failed to update ban status.', {
        method: 'POST',
        body: JSON.stringify({
          is_banned: banned,
          ban_reason: banned ? reason.trim() || null : null,
        }),
      });
      patch(target.discord_id, (entry) => ({ ...entry, is_banned: banned }));
      return banned ? 'User banned.' : 'User unbanned.';
    });

  /** Saves the RSN; an empty value clears it. */
  const saveRsn = (discordId: string, value: string) =>
    write(`rsn:${discordId}`, 'Failed to update RSN.', async () => {
      const rsn = value.trim();
      await call(`/auth/admin/users/${discordId}`, 'Failed to update RSN.', {
        method: 'PATCH',
        body: JSON.stringify({ rsn }),
      });
      patch(discordId, (entry) => ({ ...entry, rsn: rsn || null }));
      return 'RSN updated.';
    });

  /** Pulls this person's roster entry from Iron Forged, then reloads so the roster join updates. */
  const syncFromIronForged = (discordId: string) =>
    write(`sync:${discordId}`, 'Sync failed.', async () => {
      await call('/auth/admin/ironforged/sync-user', 'Sync failed.', {
        method: 'POST',
        body: JSON.stringify({ discord_id: discordId }),
      });
      await load(false);
      return 'Synced from Iron Forged.';
    });

  return {
    users,
    roles,
    roster,
    loading,
    refreshing,
    error,
    success,
    busy,
    canManageUsers,
    setError,
    setSuccess,
    reload: () => load(false),
    toggleRole,
    setBan,
    saveRsn,
    syncFromIronForged,
  };
}
