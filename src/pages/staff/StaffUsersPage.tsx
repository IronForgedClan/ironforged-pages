/**
 * /staff/users: staff user management (search, roles, bans, RSNs, Discord JSON import).
 * Admiral+ rank only (route key staff.users). Parts live in ./users/.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { StaffEmptyState } from '@/components/staff/StaffEmptyState';
import { staffSurface } from '@/components/staff/staffTheme';
import { ImportStatusPanel } from './users/ImportStatusPanel';
import { ManageUserModal } from './users/ManageUserModal';
import { UserRow } from './users/UserRow';
import { UsersPagination } from './users/UsersPagination';
import { UsersTableSkeleton } from './users/UsersTableSkeleton';
import {
  buildPageWindow,
  cleanDisplayName,
  MANAGE_ROLE_GROUPS,
  MAX_USER_PAGES,
  normalizeImportedUsers,
  ROWS_PER_PAGE_OPTIONS,
  USERS_PAGE_SIZE,
  type ImportSummary,
  type Role,
  type SortDir,
  type SortKey,
  type StaffUser,
  userHasSlagRole,
} from './users/staffUsersData';
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2, RefreshCw, Upload, Users } from 'lucide-react';

/**
 * Table-based user management for large staff datasets.
 *
 * @returns Staff user management page with scalable row view.
 */
export function StaffUsersPage() {
  const { user, isAdmin, hasPermission } = useAuth();
  const canManageUsers = isAdmin || hasPermission('manage_users') || hasPermission('manage_roles');
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState<(typeof ROWS_PER_PAGE_OPTIONS)[number]>(50);
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null);
  const [busyRoleKey, setBusyRoleKey] = useState<string | null>(null);
  const [busyBanUser, setBusyBanUser] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [importingUsers, setImportingUsers] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importPhase, setImportPhase] = useState<string>('');
  const [importUserTotal, setImportUserTotal] = useState<number>(0);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [selectedUser, setSelectedUser] = useState<StaffUser | null>(null);
  const [busyRsn, setBusyRsn] = useState(false);
  // Draft value for the manage panel's RSN editor, seeded from the selected user each time the
  // panel opens so edits don't leak between users.
  const [rsnDraft, setRsnDraft] = useState('');
  const userImportInputRef = useRef<HTMLInputElement | null>(null);
  const tableFocusRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRsnDraft(selectedUser?.rsn ?? '');
  }, [selectedUser]);

  useEffect(() => {
    if (!selectedUser) return;
    /**
     * Closes the slide-over when Escape is pressed.
     *
     * @param event - Keyboard event from the window listener.
     */
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setSelectedUser(null);
        setMenuOpenFor(null);
      }
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedUser]);

  useEffect(() => {
    if (!menuOpenFor) return;
    /**
     * Closes the overflow menu when clicking outside it.
     *
     * @param event - Pointer event from the document listener.
     */
    function onPointerDown(event: MouseEvent): void {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpenFor(null);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [menuOpenFor]);

  /**
   * Loads users and roles from the admin API.
   *
   * @param options - Controls whether to show full-page loading state.
   * @returns Promise resolved when data is fetched.
   */
  const loadUsersAndRoles = useCallback(
    async (options?: { showLoader?: boolean }): Promise<void> => {
      if (!user) return;
      const showLoader = options?.showLoader ?? false;
      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      try {
        const rolesRes = await fetch(`${API_URLS.AUTH}/auth/admin/roles`, {
          credentials: 'include',
          headers: jsonAuthHeaders(),
        });
        const rolesPayload = await rolesRes.json().catch(() => ({}));
        if (!rolesRes.ok) {
          throw new Error(String(rolesPayload?.error || 'Failed to load roles.'));
        }

        // Page through offsets until every user is loaded — the API caps each page at 500,
        // so a single request would silently drop everyone past the first page and break search.
        const allUsers: StaffUser[] = [];
        for (let pageIndex = 0; pageIndex < MAX_USER_PAGES; pageIndex += 1) {
          const offset = pageIndex * USERS_PAGE_SIZE;
          const usersRes = await fetch(
            `${API_URLS.AUTH}/auth/admin/users?limit=${USERS_PAGE_SIZE}&offset=${offset}`,
            { credentials: 'include', headers: jsonAuthHeaders() },
          );
          const usersPayload = await usersRes.json().catch(() => ({}));
          if (!usersRes.ok) {
            throw new Error(String(usersPayload?.error || 'Failed to load users.'));
          }
          const pageUsers: StaffUser[] = Array.isArray(usersPayload.users)
            ? usersPayload.users
            : [];
          allUsers.push(...pageUsers);
          const total = Number(usersPayload?.total || 0);
          if (pageUsers.length < USERS_PAGE_SIZE || allUsers.length >= total) {
            break;
          }
        }

        setUsers(allUsers);
        setRoles(Array.isArray(rolesPayload.roles) ? rolesPayload.roles : []);
      } catch (requestError) {
        setError(
          requestError instanceof Error ? requestError.message : 'Failed to load staff user data.',
        );
      } finally {
        if (showLoader) {
          setLoading(false);
        } else {
          setRefreshing(false);
        }
      }
    },
    [user],
  );

  useEffect(() => {
    loadUsersAndRoles({ showLoader: true });
  }, [loadUsersAndRoles]);

  /**
   * Applies an in-memory user update to avoid full list refetches.
   *
   * @param discordId - Discord ID to update.
   * @param updater - User transformation function.
   * @returns Void.
   */
  function updateUserInState(discordId: string, updater: (entry: StaffUser) => StaffUser): void {
    setUsers((previousUsers) =>
      previousUsers.map((entry) => (entry.discord_id === discordId ? updater(entry) : entry)),
    );
  }

  /**
   * Assigns or removes a role for a user, then patches it into local state to avoid a refetch.
   *
   * @param discordId - The target user's Discord id.
   * @param roleId - The role to assign or remove.
   * @param assign - True to assign the role, false to remove it.
   */
  async function toggleRole(discordId: string, roleId: string, assign: boolean): Promise<void> {
    if (!canManageUsers) {
      setError('You do not have permission to manage roles.');
      return;
    }
    setBusyRoleKey(`${discordId}:${roleId}`);
    setError(null);
    try {
      const response = await fetch(`${API_URLS.AUTH}/auth/admin/user-roles`, {
        method: assign ? 'POST' : 'DELETE',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify({ discord_id: discordId, role_id: roleId }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(String(payload?.error || 'Failed to update user role.'));
      }
      setSuccess(assign ? 'Role assigned.' : 'Role removed.');

      updateUserInState(discordId, (entry) => {
        const assignedRoles = entry.roles || [];
        if (assign) {
          if (assignedRoles.some((role) => role.id === roleId)) {
            return entry;
          }
          const roleToAdd = roles.find((role) => role.id === roleId) || {
            id: roleId,
            name: roleId,
            color: '#a8a29e',
          };
          return { ...entry, roles: [...assignedRoles, roleToAdd] };
        }
        return { ...entry, roles: assignedRoles.filter((role) => role.id !== roleId) };
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to update user role.',
      );
    } finally {
      setBusyRoleKey(null);
    }
  }

  /**
   * Toggles a user's ban status, then patches it into local state to avoid a refetch.
   *
   * @param staffUser - The user whose ban status to flip.
   */
  async function toggleBan(staffUser: StaffUser): Promise<void> {
    if (!canManageUsers) {
      setError('You do not have permission to manage bans.');
      return;
    }
    setBusyBanUser(staffUser.discord_id);
    setError(null);
    try {
      const response = await fetch(
        `${API_URLS.AUTH}/auth/admin/users/${staffUser.discord_id}/ban`,
        {
          method: 'POST',
          credentials: 'include',
          headers: jsonAuthHeaders(),
          body: JSON.stringify({ is_banned: !staffUser.is_banned }),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(String(payload?.error || 'Failed to update ban status.'));
      }
      setSuccess(staffUser.is_banned ? 'User unbanned.' : 'User banned.');
      updateUserInState(staffUser.discord_id, (entry) => ({
        ...entry,
        is_banned: !entry.is_banned,
      }));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to toggle ban status.',
      );
    } finally {
      setBusyBanUser(null);
    }
  }

  /**
   * Sets ban status for many users to a concrete value (used by bulk actions).
   *
   * @param targets - Users to update.
   * @param isBanned - Desired ban flag.
   */
  async function setBanForUsers(targets: StaffUser[], isBanned: boolean): Promise<void> {
    if (!canManageUsers) {
      setError('You do not have permission to manage bans.');
      return;
    }
    setBulkBusy(true);
    setError(null);
    let changed = 0;
    try {
      for (const staffUser of targets) {
        if (staffUser.is_banned === isBanned) continue;
        const response = await fetch(
          `${API_URLS.AUTH}/auth/admin/users/${staffUser.discord_id}/ban`,
          {
            method: 'POST',
            credentials: 'include',
            headers: jsonAuthHeaders(),
            body: JSON.stringify({ is_banned: isBanned }),
          },
        );
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(String(payload?.error || 'Failed to update ban status.'));
        }
        updateUserInState(staffUser.discord_id, (entry) => ({
          ...entry,
          is_banned: isBanned,
        }));
        changed += 1;
      }
      setSuccess(
        isBanned
          ? `Banned ${changed.toLocaleString()} user${changed === 1 ? '' : 's'}.`
          : `Unbanned ${changed.toLocaleString()} user${changed === 1 ? '' : 's'}.`,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to update ban status.',
      );
    } finally {
      setBulkBusy(false);
      setSelectedIds(new Set());
    }
  }

  /**
   * Updates a user's RSN, then patches it into local state to avoid a refetch. An empty value
   * clears the RSN.
   *
   * @param discordId - The target user's Discord id.
   * @param newRsn - The RSN to store (trimmed; empty clears it).
   */
  async function saveRsn(discordId: string, newRsn: string): Promise<void> {
    if (!canManageUsers) {
      setError('You do not have permission to manage users.');
      return;
    }
    const trimmed = newRsn.trim();
    setBusyRsn(true);
    setError(null);
    try {
      const response = await fetch(`${API_URLS.AUTH}/auth/admin/users/${discordId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify({ rsn: trimmed }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(String(payload?.error || 'Failed to update RSN.'));
      }
      setSuccess('RSN updated.');
      updateUserInState(discordId, (entry) => ({ ...entry, rsn: trimmed || null }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to update RSN.');
    } finally {
      setBusyRsn(false);
    }
  }

  /**
   * Imports users from a JSON file and syncs mapped roles in bulk.
   *
   * @param event - Input change event.
   * @returns Promise resolved when import flow completes.
   */
  async function handleUserImport(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;

    setImportingUsers(true);
    setImportProgress(5);
    setImportPhase('Reading import file...');
    setImportUserTotal(0);
    setImportSummary(null);
    setError(null);
    setSuccess(null);

    try {
      const rawText = await file.text();
      setImportProgress(18);
      setImportPhase('Parsing users and role mappings...');
      const parsed = JSON.parse(rawText);
      const importedUsers = normalizeImportedUsers(parsed);

      if (importedUsers.length === 0) {
        throw new Error('No valid users found in this JSON import.');
      }

      setImportUserTotal(importedUsers.length);
      setImportProgress(35);
      const BATCH_SIZE = 250;
      const totalBatches = Math.max(1, Math.ceil(importedUsers.length / BATCH_SIZE));
      let aggregateImported = 0;
      let aggregateFailed = 0;
      let aggregateAutoBanned = 0;
      let aggregateAutoUnbanned = 0;

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex += 1) {
        const start = batchIndex * BATCH_SIZE;
        const end = Math.min(importedUsers.length, start + BATCH_SIZE);
        const batchUsers = importedUsers.slice(start, end);
        setImportPhase(
          `Syncing batch ${batchIndex + 1}/${totalBatches} (${batchUsers.length} users)...`,
        );

        const response = await fetch(`${API_URLS.AUTH}/auth/admin/users/import-discord-bulk`, {
          method: 'POST',
          credentials: 'include',
          headers: jsonAuthHeaders(),
          body: JSON.stringify({
            users: batchUsers,
            options: {
              autoUnbanOnSlagRemoval: true,
              // Assign the canonical built-in `member` role (the single access role).
              enforceMemberRole: true,
            },
          }),
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            String(
              payload?.error || `Bulk import failed on batch ${batchIndex + 1}/${totalBatches}`,
            ),
          );
        }

        aggregateImported += Number(payload?.imported || 0);
        aggregateFailed += Number(payload?.failed || 0);
        aggregateAutoBanned += Number(payload?.autoBanned || 0);
        aggregateAutoUnbanned += Number(payload?.autoUnbanned || 0);

        const completionRatio = (batchIndex + 1) / totalBatches;
        const visualProgress = 35 + Math.round(completionRatio * 57);
        setImportProgress(Math.min(92, visualProgress));
      }

      const imported = aggregateImported;
      const failed = aggregateFailed;
      const autoBanned = aggregateAutoBanned;
      const autoUnbanned = aggregateAutoUnbanned;
      setImportSummary({
        imported,
        failed,
        autoBanned,
        autoUnbanned,
      });
      setImportPhase('Finalizing local data...');
      setImportProgress(96);

      setSuccess(
        `Import complete: ${imported} succeeded, ${failed} failed, ${autoBanned} auto-banned, ${autoUnbanned} auto-unbanned.`,
      );
      await loadUsersAndRoles({ showLoader: false });
      setImportProgress(100);
      setImportPhase('Import complete');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed importing users.');
      setImportPhase('Import failed');
    } finally {
      setImportingUsers(false);
      if (userImportInputRef.current) {
        userImportInputRef.current.value = '';
      }
    }
  }

  const filteredUsers = useMemo(() => {
    const lookup = search.trim().toLowerCase();
    return users.filter((staffUser) => {
      if (roleFilter !== 'all') {
        const hasRole = (staffUser.roles || []).some((role) => role.id === roleFilter);
        if (!hasRole) return false;
      }
      if (!lookup) return true;
      return (
        String(staffUser.discord_id || '')
          .toLowerCase()
          .includes(lookup) ||
        cleanDisplayName(staffUser).toLowerCase().includes(lookup) ||
        String(staffUser.username || '')
          .toLowerCase()
          .includes(lookup) ||
        String(staffUser.global_name || '')
          .toLowerCase()
          .includes(lookup) ||
        String(staffUser.rsn || '')
          .toLowerCase()
          .includes(lookup)
      );
    });
  }, [search, roleFilter, users]);

  const sortedUsers = useMemo(() => {
    const sorted = [...filteredUsers];
    sorted.sort((left, right) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = cleanDisplayName(left).localeCompare(cleanDisplayName(right), undefined, {
          sensitivity: 'base',
        });
      } else if (sortKey === 'discord_id') {
        cmp = left.discord_id.localeCompare(right.discord_id);
      } else if (sortKey === 'rsn') {
        cmp = String(left.rsn || '').localeCompare(String(right.rsn || ''), undefined, {
          sensitivity: 'base',
        });
      } else {
        const leftStatus = left.is_banned || userHasSlagRole(left) ? 1 : 0;
        const rightStatus = right.is_banned || userHasSlagRole(right) ? 1 : 0;
        cmp = leftStatus - rightStatus;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredUsers, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedUsers.length / rowsPerPage));

  // Keep the current page valid as filters shrink the result set.
  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  // Reset to the first page whenever the filter criteria change.
  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, rowsPerPage]);

  const visibleUsers = useMemo(
    () => sortedUsers.slice((page - 1) * rowsPerPage, page * rowsPerPage),
    [sortedUsers, page, rowsPerPage],
  );

  useEffect(() => {
    setHighlightedIndex((current) => {
      if (visibleUsers.length === 0) return 0;
      return Math.min(current, visibleUsers.length - 1);
    });
  }, [visibleUsers.length]);

  // Roles sorted alphabetically for a predictable filter dropdown.
  const sortedRoles = useMemo(
    () => [...roles].sort((a, b) => a.name.localeCompare(b.name)),
    [roles],
  );

  const manageRoles = useMemo(() => {
    const byId = new Map(roles.map((role) => [role.id, role]));
    const grouped = MANAGE_ROLE_GROUPS.map((group) => ({
      title: group.title,
      roles: group.ids.map((id) => byId.get(id)).filter((role): role is Role => Boolean(role)),
    })).filter((group) => group.roles.length > 0);
    const groupedIds = new Set(grouped.flatMap((group) => group.roles.map((role) => role.id)));
    const other = roles
      .filter((role) => !groupedIds.has(role.id) && role.id !== 'member' && role.id !== 'prospect')
      .sort((a, b) => a.name.localeCompare(b.name));
    if (other.length > 0) {
      grouped.push({ title: 'Other', roles: other });
    }
    return grouped;
  }, [roles]);

  /** Prefer showing staff/team badges over the universal Member role. */
  function displayRolesForUser(staffUser: StaffUser): Role[] {
    const assigned = staffUser.roles || [];
    const preferred = assigned.filter((role) => role.id !== 'member' && role.id !== 'prospect');
    return (preferred.length > 0 ? preferred : assigned).slice(0, 4);
  }

  const selectedUserLatest =
    selectedUser && users.find((entry) => entry.discord_id === selectedUser.discord_id);

  const pageIds = visibleUsers.map((entry) => entry.discord_id);
  const allPageSelected =
    pageIds.length > 0 && pageIds.every((discordId) => selectedIds.has(discordId));
  const somePageSelected = pageIds.some((discordId) => selectedIds.has(discordId));
  const selectedUsers = useMemo(
    () => users.filter((entry) => selectedIds.has(entry.discord_id)),
    [users, selectedIds],
  );
  const pageTokens = useMemo(() => buildPageWindow(page, totalPages), [page, totalPages]);

  /**
   * Toggles sort for a column; same column flips direction.
   *
   * @param key - Column to sort by.
   */
  function handleSort(key: SortKey): void {
    if (sortKey === key) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir('asc');
  }

  /**
   * Selects or clears every user on the current page.
   *
   * @param checked - True to select the page, false to clear those ids.
   */
  function toggleSelectAllPage(checked: boolean): void {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      for (const discordId of pageIds) {
        if (checked) next.add(discordId);
        else next.delete(discordId);
      }
      return next;
    });
  }

  /**
   * Toggles selection for a single user id.
   *
   * @param discordId - User to toggle.
   */
  function toggleSelectedId(discordId: string): void {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(discordId)) next.delete(discordId);
      else next.add(discordId);
      return next;
    });
  }

  /**
   * Confirms and applies a bulk ban or unban to the current selection.
   *
   * @param ban - True to ban, false to unban.
   */
  function handleBulkBan(ban: boolean): void {
    const label = ban ? 'ban' : 'unban';
    const count = selectedUsers.length;
    if (count === 0) return;
    if (
      !window.confirm(
        `Are you sure you want to ${label} ${count.toLocaleString()} selected user${
          count === 1 ? '' : 's'
        }?`,
      )
    ) {
      return;
    }
    void setBanForUsers(selectedUsers, ban);
  }

  /**
   * Keyboard navigation when the table region is focused.
   *
   * @param event - Keyboard event from the table container.
   */
  function handleTableKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (visibleUsers.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((current) => Math.min(visibleUsers.length - 1, current + 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((current) => Math.max(0, current - 1));
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      const target = visibleUsers[highlightedIndex];
      if (target) toggleSelectedId(target.discord_id);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = visibleUsers[highlightedIndex];
      if (target) {
        setMenuOpenFor(null);
        setSelectedUser(target);
      }
      return;
    }
    if (event.key === 'Escape') {
      if (selectedUser) {
        event.preventDefault();
        setSelectedUser(null);
      }
      setMenuOpenFor(null);
    }
  }

  /**
   * Renders a sortable column header control.
   *
   * @param column - Column key to sort by.
   * @param label - Visible header label.
   * @returns Header button with sort affordance.
   */
  function renderSortHeader(column: SortKey, label: string) {
    const active = sortKey === column;
    const Icon = !active ? ArrowUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => handleSort(column)}
        className={`inline-flex items-center gap-1 uppercase tracking-wide transition-colors hover:text-[#fff4e6] ${
          active ? 'text-[#e8a060]' : 'text-[#7d6c60]'
        }`}
      >
        {label}
        <Icon className="h-3 w-3" aria-hidden />
      </button>
    );
  }

  const memberCountLabel = loading
    ? 'Loading users…'
    : `${users.length.toLocaleString()} members${refreshing ? ' · refreshing…' : ''}`;

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        sectionCode="staff.users"
        title="User Management"
        description={memberCountLabel}
        icon={<Users className="h-5 w-5" aria-hidden />}
        actions={
          <>
            <StaffButton
              variant="secondary"
              disabled={refreshing || loading}
              onClick={() => loadUsersAndRoles({ showLoader: false })}
              aria-label="Refresh users"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
              Refresh
            </StaffButton>
            <StaffButton
              variant="primary"
              disabled={!canManageUsers || importingUsers}
              onClick={() => userImportInputRef.current?.click()}
            >
              {importingUsers ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="h-4 w-4" aria-hidden />
              )}
              Import JSON
            </StaffButton>
            <input
              ref={userImportInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleUserImport}
            />
          </>
        }
      />

      {error && (
        <div className="border border-[#f07178] bg-[#f07178]/10 p-3 text-sm text-[#f07178] break-words">
          {error}
        </div>
      )}
      {success && (
        <div className="border border-[#3dba7a] bg-[#3dba7a]/10 p-3 text-sm text-[#3dba7a] break-words">
          {success}
        </div>
      )}

      {(importingUsers || importProgress > 0) && (
        <ImportStatusPanel
          importingUsers={importingUsers}
          importProgress={importProgress}
          importPhase={importPhase}
          importUserTotal={importUserTotal}
          importSummary={importSummary}
        />
      )}

      {/* Workbench: filters + full-bleed table (not a card around the grid) */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, RSN, or Discord ID..."
            className={staffSurface.input}
          />
          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className={`${staffSurface.select} sm:w-56`}
          >
            <option value="all">All roles</option>
            {sortedRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
          {(search.trim() || roleFilter !== 'all') && (
            <StaffButton
              variant="secondary"
              onClick={() => {
                setSearch('');
                setRoleFilter('all');
              }}
            >
              Clear
            </StaffButton>
          )}
        </div>

        {!loading && sortedUsers.length > 0 && (
          <p className={staffSurface.prose}>
            Showing {((page - 1) * rowsPerPage + 1).toLocaleString()}
            {'\u2013'}
            {Math.min(page * rowsPerPage, sortedUsers.length).toLocaleString()} of{' '}
            {sortedUsers.length.toLocaleString()}
            {sortedUsers.length !== users.length
              ? ` (filtered from ${users.length.toLocaleString()})`
              : ''}
          </p>
        )}

        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border border-[#e24f12] bg-[#e24f12]/10 px-3 py-2">
            <span className="staff-mono text-xs font-bold uppercase tracking-wider text-[#e8a060]">
              {selectedIds.size.toLocaleString()} selected
            </span>
            <StaffButton
              size="sm"
              variant="danger"
              disabled={!canManageUsers || bulkBusy}
              onClick={() => handleBulkBan(true)}
            >
              Ban
            </StaffButton>
            <StaffButton
              size="sm"
              variant="secondary"
              disabled={!canManageUsers || bulkBusy}
              onClick={() => handleBulkBan(false)}
            >
              Unban
            </StaffButton>
            <StaffButton size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              Clear selection
            </StaffButton>
          </div>
        )}

        {loading ? (
          <UsersTableSkeleton />
        ) : sortedUsers.length === 0 ? (
          <StaffEmptyState
            variant="no-results"
            backTo={null}
            description={
              users.length === 0
                ? 'No users are loaded yet. Try refreshing or importing a Discord export.'
                : 'Try a different search or role filter.'
            }
          />
        ) : (
          <div
            ref={tableFocusRef}
            tabIndex={0}
            role="grid"
            aria-label="Staff users table"
            onKeyDown={handleTableKeyDown}
            className={`overflow-x-auto border border-[#2a221c] outline-none ${staffSurface.focusRing}`}
          >
            <table className="staff-table min-w-[42rem]">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      ref={(element) => {
                        if (element) element.indeterminate = somePageSelected && !allPageSelected;
                      }}
                      onChange={(event) => toggleSelectAllPage(event.target.checked)}
                      aria-label="Select all users on this page"
                      className="h-5 w-5 cursor-pointer rounded-none border-[#5c4037] bg-[#0e0e0e]"
                    />
                  </th>
                  <th>{renderSortHeader('name', 'User')}</th>
                  <th className="hidden sm:table-cell">
                    {renderSortHeader('discord_id', 'Discord ID')}
                  </th>
                  <th className="hidden md:table-cell">{renderSortHeader('rsn', 'RSN')}</th>
                  <th>Roles</th>
                  <th>{renderSortHeader('status', 'Status')}</th>
                  <th className="w-12 text-right"> </th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((staffUser, rowIndex) => {
                  return (
                    <UserRow
                      key={staffUser.discord_id}
                      staffUser={staffUser}
                      isHighlighted={rowIndex === highlightedIndex}
                      isSelected={selectedIds.has(staffUser.discord_id)}
                      preferredRoles={displayRolesForUser(staffUser)}
                      canManageUsers={canManageUsers}
                      busyBanUser={busyBanUser}
                      menuOpenFor={menuOpenFor}
                      menuRef={menuRef}
                      onOpen={() => {
                        setHighlightedIndex(rowIndex);
                        setMenuOpenFor(null);
                        setSelectedUser(staffUser);
                      }}
                      toggleSelectedId={toggleSelectedId}
                      setMenuOpenFor={setMenuOpenFor}
                      setSelectedUser={setSelectedUser}
                      toggleBan={toggleBan}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && sortedUsers.length > 0 && (
          <UsersPagination
            page={page}
            setPage={setPage}
            totalPages={totalPages}
            pageTokens={pageTokens}
            rowsPerPage={rowsPerPage}
            setRowsPerPage={setRowsPerPage}
          />
        )}
      </div>

      {selectedUserLatest && (
        <ManageUserModal
          user={selectedUserLatest}
          roles={roles}
          manageRoles={manageRoles}
          canManageUsers={canManageUsers}
          busyBanUser={busyBanUser}
          busyRoleKey={busyRoleKey}
          busyRsn={busyRsn}
          rsnDraft={rsnDraft}
          setRsnDraft={setRsnDraft}
          onClose={() => setSelectedUser(null)}
          toggleBan={toggleBan}
          saveRsn={saveRsn}
          toggleRole={toggleRole}
        />
      )}
    </div>
  );
}
