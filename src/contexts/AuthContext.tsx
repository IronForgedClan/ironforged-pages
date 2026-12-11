/**
 * Auth context for Ironforged Pages.
 *
 * Owns the signed-in Discord user, their clan membership, RBAC roles/permissions, and the
 * super-admin "View Access As" preview tool. Exposes derived access helpers (staff rank,
 * team membership, permission checks) consumed by route guards and UI gating.
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { captureProdKeysToken } from '@/lib/prodKeys';

/** Signed-in Discord user as returned by the auth gateway's `/auth/me`. */
interface User {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  rsn?: string | null;
}

/** Canonical clan membership record linking a Discord id to an RSN and rank. */
interface ClanMember {
  discord_id: string;
  rsn: string;
  display_name?: string;
  rank?: string;
  join_date?: string;
}

/** A single RBAC role assigned to the user. */
interface AuthRole {
  id: string;
  name: string;
}

type StaffRank = 'none' | 'staff' | 'brigadier' | 'admiral' | 'marshal' | 'owner';
type TeamKey = 'events' | 'discord' | 'recruitment' | 'pvm_mentor' | 'seasonal';

/** Everything the auth context exposes to consumers via {@link useAuth}. */
interface AuthContextType {
  user: User | null;
  clanMember: ClanMember | null;
  loading: boolean;
  roles: AuthRole[];
  effectiveRoleNames: string[];
  permissions: string[];
  effectivePermissions: string[];
  accessViewRank: AccessViewRank;
  accessViewTeam: AccessViewTeam;
  setAccessViewRank: (rank: AccessViewRank) => void;
  setAccessViewTeam: (team: AccessViewTeam) => void;
  /** Master switch for the "View Access As" dev tool (toggled from Web Admin). */
  accessViewEnabled: boolean;
  setAccessViewEnabled: (enabled: boolean) => void;
  /** 'preview' when a super-admin is simulating a rank/team; otherwise 'actual'. */
  effectiveAccessViewMode: EffectiveAccessViewMode;
  isAdmin: boolean;
  isEventsAdmin: boolean;
  isSuperAdmin: boolean;
  hasPermission: (perm: string) => boolean;
  hasAnyPermission: (permissionsToCheck: string[]) => boolean;
  hasRoleName: (roleName: string) => boolean;
  staffRank: StaffRank;
  hasStaffRankAtLeast: (rank: Exclude<StaffRank, 'none'>) => boolean;
  canAccessAllStaffSections: boolean;
  canAccessAnyStaffSection: boolean;
  canAccessTeamSection: (team: TeamKey) => boolean;
  /** Real team membership (role alias or team permission), with no admiral+ shortcut. */
  isTeamMember: (team: TeamKey) => boolean;
  /** Set by the server (staging only) while a super-admin previews another identity. */
  preview: { as: string; realDiscordId: string } | null;
  login: () => void;
  logout: () => void;
  refresh: () => Promise<void>;
}

// Internal union of every preview role/permission preset key (rank + team). Used only
// to type the preset maps below; the UI selects a rank and a team independently.
type AccessViewMode =
  | 'actual'
  | 'owners'
  | 'marshal'
  | 'admiral'
  | 'brigadier'
  | 'staff'
  | 'discord_team'
  | 'events_team'
  | 'recruitment_team'
  | 'member'
  | 'pvm_mentor_team'
  | 'seasonal_team';

/**
 * Rank preview options (mutually exclusive). 'actual' means "use my real rank".
 * Ordered lowest → highest so the dropdown reads naturally.
 */
export const ACCESS_VIEW_RANKS = [
  'actual',
  'member',
  'staff',
  'brigadier',
  'admiral',
  'marshal',
  'owners',
] as const;

export type AccessViewRank = (typeof ACCESS_VIEW_RANKS)[number];

/**
 * Team preview options (mutually exclusive). 'none' means "no team overlay".
 */
export const ACCESS_VIEW_TEAMS = [
  'none',
  'events_team',
  'discord_team',
  'recruitment_team',
  'pvm_mentor_team',
  'seasonal_team',
] as const;

export type AccessViewTeam = (typeof ACCESS_VIEW_TEAMS)[number];

/** Whether a super-admin is currently previewing a simulated access level. */
type EffectiveAccessViewMode = 'actual' | 'preview';

const ACCESS_VIEW_RANK_STORAGE_KEY = 'ironforged_access_view_rank';
const ACCESS_VIEW_TEAM_STORAGE_KEY = 'ironforged_access_view_team';
// "View Access As" is a development aid, so it stays off until explicitly enabled
// from the Web Admin page. This keeps the preview UI out of the way in production.
const ACCESS_VIEW_ENABLED_STORAGE_KEY = 'ironforged_access_view_enabled';

const STAFF_RANK_LEVELS: Record<StaffRank, number> = {
  none: 0,
  staff: 1,
  brigadier: 2,
  admiral: 3,
  marshal: 4,
  owner: 5,
};

// Rank is derived from role *names*. Aliases include both singular and the plural forms the
// live Discord/RBAC roles actually use ("Admirals", "Marshals") — without the plurals those
// roles match no rank and their members are silently denied all staff access.
const STAFF_ROLE_ALIASES: Record<Exclude<StaffRank, 'none'>, string[]> = {
  owner: ['owner', 'owners', 'deputy owner', 'deputy_owner'],
  marshal: ['marshal', 'marshall', 'marshals'],
  admiral: ['admiral', 'admirals'],
  brigadier: ['brigadier', 'brigadiers'],
  staff: ['staff'],
};

const TEAM_ROLE_ALIASES: Record<TeamKey, string[]> = {
  events: ['events team', 'events_team'],
  discord: ['discord team', 'discord_team'],
  recruitment: ['recruitment team', 'recruitment_team'],
  pvm_mentor: ['pvm mentor team', 'pvm_mentor_team', 'pvm mentor'],
  seasonal: ['seasonal team', 'seasonal_team'],
};

// Permission that also signals events-team membership, in addition to the role-name aliases
// above. Team membership grants the *team* requirement only — the route's rank minimum is
// still enforced separately, so this cannot let a rank-less member bypass rank gates.
const EVENTS_TEAM_PERMISSION = 'is_events_team_member';
const SEASONAL_TEAM_PERMISSION = 'is_seasonal_team_member';

const VIEW_MODE_ROLE_NAMES: Record<Exclude<AccessViewMode, 'actual'>, string[]> = {
  owners: ['owner', 'deputy owner'],
  marshal: ['marshal'],
  admiral: ['admiral'],
  brigadier: ['brigadier'],
  staff: ['staff'],
  // Team previews intentionally include base staff role.
  discord_team: ['staff', 'discord team'],
  events_team: ['staff', 'events team'],
  recruitment_team: ['staff', 'recruitment team'],
  member: ['member'],
  pvm_mentor_team: ['staff', 'pvm mentor team'],
  seasonal_team: ['staff', 'seasonal team'],
};

const VIEW_MODE_PERMISSION_PRESETS: Record<Exclude<AccessViewMode, 'actual'>, string[]> = {
  owners: [
    'view_admin',
    'manage_osrs',
    'manage_users',
    'manage_roles',
    'events_admin',
    'view_cruddy',
    'edit_cruddy',
    'view_devops',
    'is_events_team_member',
  ],
  marshal: [
    'view_admin',
    'manage_osrs',
    'manage_users',
    'manage_roles',
    'events_admin',
    'view_cruddy',
    'edit_cruddy',
  ],
  admiral: ['view_admin', 'manage_osrs', 'events_admin', 'view_cruddy', 'edit_cruddy'],
  brigadier: ['view_admin', 'events_admin', 'view_cruddy', 'edit_cruddy'],
  staff: ['view_admin', 'view_cruddy'],
  discord_team: ['view_admin'],
  events_team: ['is_events_team_member', 'events_admin', 'view_cruddy', 'edit_cruddy'],
  recruitment_team: ['view_admin'],
  member: [],
  pvm_mentor_team: ['view_admin', 'view_cruddy'],
  seasonal_team: ['is_seasonal_team_member'],
};

/**
 * Normalizes role name for reliable comparisons.
 *
 * @param roleName - Raw role name string.
 * @returns Lower-cased normalized role name.
 */
function normalizeRoleName(roleName: string): string {
  return String(roleName).trim().toLowerCase();
}

/**
 * Computes highest staff rank from available role names.
 *
 * @param roleNames - Normalized role name list.
 * @returns Highest detected staff rank.
 */
function getHighestStaffRank(roleNames: string[]): StaffRank {
  const roleSet = new Set(roleNames);
  if (STAFF_ROLE_ALIASES.owner.some((alias) => roleSet.has(alias))) return 'owner';
  if (STAFF_ROLE_ALIASES.marshal.some((alias) => roleSet.has(alias))) return 'marshal';
  if (STAFF_ROLE_ALIASES.admiral.some((alias) => roleSet.has(alias))) return 'admiral';
  if (STAFF_ROLE_ALIASES.brigadier.some((alias) => roleSet.has(alias))) return 'brigadier';
  if (STAFF_ROLE_ALIASES.staff.some((alias) => roleSet.has(alias))) return 'staff';
  return 'none';
}

/**
 * Checks whether a stored value is a supported rank preview option.
 *
 * @param value - Stored localStorage value.
 * @returns True when value maps to a known rank preview.
 */
function isAccessViewRank(value: string): value is AccessViewRank {
  return (ACCESS_VIEW_RANKS as readonly string[]).includes(value);
}

/**
 * Checks whether a stored value is a supported team preview option.
 *
 * @param value - Stored localStorage value.
 * @returns True when value maps to a known team preview.
 */
function isAccessViewTeam(value: string): value is AccessViewTeam {
  return (ACCESS_VIEW_TEAMS as readonly string[]).includes(value);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_SNAPSHOT_KEY = 'ironforged_auth_snapshot_v1';

interface AuthSnapshot {
  user: User;
  clanMember: ClanMember | null;
  roles: AuthRole[];
  permissions: string[];
  isSuperAdmin: boolean;
}

/**
 * Reads a previously successful session snapshot so hard refresh can paint without a blank.
 *
 * @returns Snapshot when present and well-formed.
 */
function readAuthSnapshot(): AuthSnapshot | null {
  try {
    const raw = sessionStorage.getItem(AUTH_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSnapshot;
    if (!parsed?.user?.id) return null;
    return {
      user: parsed.user,
      clanMember: parsed.clanMember ?? null,
      roles: Array.isArray(parsed.roles) ? parsed.roles : [],
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : [],
      isSuperAdmin: Boolean(parsed.isSuperAdmin),
    };
  } catch {
    return null;
  }
}

/**
 * Persists a successful session for the next hard refresh.
 *
 * @param snapshot - Auth fields to cache.
 */
function writeAuthSnapshot(snapshot: AuthSnapshot): void {
  try {
    sessionStorage.setItem(AUTH_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    /* ignore quota / private mode */
  }
}

/** Clears the refresh snapshot (logout / failed session). */
function clearAuthSnapshot(): void {
  try {
    sessionStorage.removeItem(AUTH_SNAPSHOT_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Provides auth state and access helpers to the app tree.
 *
 * On mount it restores any preview/staging state from localStorage, captures an OAuth
 * redirect token from the URL, and fetches the current session. Wrap the app (or the
 * authenticated portion of it) in this provider and read state via {@link useAuth}.
 *
 * @param props.children - The subtree that can consume auth state.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const cached = typeof window !== 'undefined' ? readAuthSnapshot() : null;
  const [user, setUser] = useState<User | null>(cached?.user ?? null);
  const [clanMember, setClanMember] = useState<ClanMember | null>(cached?.clanMember ?? null);
  const [roles, setRoles] = useState<AuthRole[]>(cached?.roles ?? []);
  const [permissions, setPermissions] = useState<string[]>(cached?.permissions ?? []);
  const [isSuperAdmin, setIsSuperAdmin] = useState(Boolean(cached?.isSuperAdmin));
  const [preview, setPreview] = useState<AuthContextType['preview']>(null);
  const [accessViewRank, setAccessViewRankState] = useState<AccessViewRank>('actual');
  const [accessViewTeam, setAccessViewTeamState] = useState<AccessViewTeam>('none');
  const [accessViewEnabled, setAccessViewEnabledState] = useState<boolean>(false);
  // Still revalidate on mount, but a hydrated snapshot lets routes render immediately.
  const [loading, setLoading] = useState(true);

  /**
   * Builds request headers, adding a bearer token on staging `.pages.dev` domains where the
   * session cookie isn't shared with the API origin.
   *
   * @returns Headers to spread into fetch calls.
   */
  const getAuthHeaders = useCallback((): Record<string, string> => authHeaders(), []);

  /** Resets all auth state to signed-out and drops any staging token. */
  const clearAuth = useCallback(() => {
    setUser(null);
    setClanMember(null);
    setRoles([]);
    setPermissions([]);
    setIsSuperAdmin(false);
    setPreview(null);
    clearAuthSnapshot();
    const stagingToken = localStorage.getItem('staging_auth_token');
    if (stagingToken) {
      localStorage.removeItem('staging_auth_token');
    }
  }, []);

  /**
   * Fetches the current session from `/auth/me` and hydrates user, roles, permissions, and
   * clan membership. Prefers canonical membership from the clan API, falling back to the RSN
   * embedded in the session. Any failure clears auth rather than leaving stale state.
   *
   * Session auth is resolved before clan-member enrichment so a slow/hung `/clan/member`
   * call cannot leave the navbar stuck on the loading pulse (no profile dropdown).
   */
  const checkAuth = useCallback(async () => {
    // Keep a hydrated snapshot painted; only show the cold-boot spinner when we have no user yet.
    setLoading(true);

    try {
      const response = await fetch(`${API_URLS.AUTH}/auth/me`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });

      if (response.ok) {
        const data = await response.json();
        // Not cached in the auth snapshot: it must always mirror the live server answer.
        const nextPreview = data.preview
          ? { as: data.preview.as, realDiscordId: data.preview.real_discord_id }
          : null;
        if (data.authenticated && data.user) {
          setPreview(nextPreview);
          const nextRoles = Array.isArray(data.roles) ? data.roles : [];
          const nextPermissions = data.permissions || [];
          const nextIsSuperAdmin = data.is_super_admin || false;
          // Seed clan member from the session RSN immediately so profile routes have a target
          // even if the clan API enrichment is slow or fails.
          const sessionClanMember: ClanMember | null = data.user.rsn
            ? {
                discord_id: data.user.id,
                rsn: data.user.rsn,
                display_name: data.user.global_name || data.user.username,
              }
            : null;
          setUser(data.user);
          setRoles(nextRoles);
          setPermissions(nextPermissions);
          setIsSuperAdmin(nextIsSuperAdmin);
          setClanMember((prev) => prev ?? sessionClanMember);
          writeAuthSnapshot({
            user: data.user,
            clanMember: sessionClanMember,
            roles: nextRoles,
            permissions: nextPermissions,
            isSuperAdmin: nextIsSuperAdmin,
          });
          // Auth UI can proceed — do not block on clan roster enrichment.
          setLoading(false);

          try {
            const memberRes = await fetch(`${API_URLS.API}/clan/member/${data.user.id}`, {
              credentials: 'include',
              headers: getAuthHeaders(),
              signal: AbortSignal.timeout(8000),
            });
            let nextClanMember = sessionClanMember;
            if (memberRes.ok) {
              const memberData = await memberRes.json();
              nextClanMember = memberData?.member || sessionClanMember;
            }
            setClanMember(nextClanMember);
            writeAuthSnapshot({
              user: data.user,
              clanMember: nextClanMember,
              roles: nextRoles,
              permissions: nextPermissions,
              isSuperAdmin: nextIsSuperAdmin,
            });
          } catch {
            // Keep session-derived clan member; roster enrichment is best-effort.
          }
          return;
        }
        clearAuth();
        setPreview(nextPreview); // a logged-out preview is still a preview
      } else {
        clearAuth();
      }
    } catch {
      clearAuth();
    }

    setLoading(false);
  }, [clearAuth, getAuthHeaders]);

  useEffect(() => {
    const storedRank = localStorage.getItem(ACCESS_VIEW_RANK_STORAGE_KEY);
    if (storedRank && isAccessViewRank(storedRank)) {
      setAccessViewRankState(storedRank);
    }
    const storedTeam = localStorage.getItem(ACCESS_VIEW_TEAM_STORAGE_KEY);
    if (storedTeam && isAccessViewTeam(storedTeam)) {
      setAccessViewTeamState(storedTeam);
    }
    if (localStorage.getItem(ACCESS_VIEW_ENABLED_STORAGE_KEY) === 'true') {
      setAccessViewEnabledState(true);
    }

    // Handle auth token from URL (after OAuth redirect). A prod sign-in for the API clients page
    // (prod_keys marker) belongs to that page only, never to this site's own session.
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get('auth_token');
    if (urlToken) {
      if (!captureProdKeysToken(urlParams)) localStorage.setItem('staging_auth_token', urlToken);
      window.history.replaceState({}, '', window.location.pathname);
    }

    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (loading) return;
    if (isSuperAdmin) return;
    if (accessViewRank === 'actual' && accessViewTeam === 'none') return;
    setAccessViewRankState('actual');
    setAccessViewTeamState('none');
    localStorage.setItem(ACCESS_VIEW_RANK_STORAGE_KEY, 'actual');
    localStorage.setItem(ACCESS_VIEW_TEAM_STORAGE_KEY, 'none');
  }, [accessViewRank, accessViewTeam, isSuperAdmin, loading]);

  /** Redirects to the Discord OAuth login flow, returning to the current URL afterward. */
  const login = () => {
    const returnUrl = window.location.href;
    window.location.href = `${API_URLS.AUTH}/auth/login?return_url=${encodeURIComponent(returnUrl)}`;
  };

  /** Clears local tokens/preview state and redirects through the gateway logout flow. */
  const logout = () => {
    clearAuthSnapshot();
    localStorage.removeItem('staging_auth_token');
    localStorage.removeItem(ACCESS_VIEW_RANK_STORAGE_KEY);
    localStorage.removeItem(ACCESS_VIEW_TEAM_STORAGE_KEY);
    const returnUrl = window.location.origin;
    window.location.href = `${API_URLS.AUTH}/auth/logout?return_url=${encodeURIComponent(returnUrl)}`;
  };

  /** Sets the previewed rank (super-admins only); others are pinned to `actual`. */
  const setAccessViewRank = (rank: AccessViewRank): void => {
    // Only super-admins may preview a different access level; everyone else is pinned to actual.
    const next: AccessViewRank = isSuperAdmin ? rank : 'actual';
    setAccessViewRankState(next);
    localStorage.setItem(ACCESS_VIEW_RANK_STORAGE_KEY, next);
  };

  /** Sets the previewed team overlay (super-admins only); others are pinned to `none`. */
  const setAccessViewTeam = (team: AccessViewTeam): void => {
    const next: AccessViewTeam = isSuperAdmin ? team : 'none';
    setAccessViewTeamState(next);
    localStorage.setItem(ACCESS_VIEW_TEAM_STORAGE_KEY, next);
  };

  /** Toggles the "View Access As" tool; disabling it restores the real identity. */
  const setAccessViewEnabled = (enabled: boolean): void => {
    setAccessViewEnabledState(enabled);
    localStorage.setItem(ACCESS_VIEW_ENABLED_STORAGE_KEY, String(enabled));
    // Disabling the tool must restore the real identity so nobody is left stuck in a preview.
    if (!enabled) {
      setAccessViewRankState('actual');
      setAccessViewTeamState('none');
      localStorage.setItem(ACCESS_VIEW_RANK_STORAGE_KEY, 'actual');
      localStorage.setItem(ACCESS_VIEW_TEAM_STORAGE_KEY, 'none');
    }
  };

  // Preview is only active when the dev tool is enabled AND a super-admin has picked
  // a non-default rank or team.
  const isPreviewActive =
    isSuperAdmin && accessViewEnabled && (accessViewRank !== 'actual' || accessViewTeam !== 'none');
  const effectiveAccessViewMode: EffectiveAccessViewMode = isPreviewActive ? 'preview' : 'actual';

  // While previewing, the simulated identity is the UNION of the selected rank and team
  // presets — i.e. "a person of rank X who is also on team Y". Both role names and
  // permissions merge so the preview reflects everything that identity could see.
  const effectiveRoleNames = useMemo(() => {
    if (!isPreviewActive) {
      return roles.map((role) => normalizeRoleName(role.name || role.id));
    }
    const names: string[] = [];
    if (accessViewRank !== 'actual') names.push(...VIEW_MODE_ROLE_NAMES[accessViewRank]);
    if (accessViewTeam !== 'none') names.push(...VIEW_MODE_ROLE_NAMES[accessViewTeam]);
    return [...new Set(names.map(normalizeRoleName))];
  }, [isPreviewActive, accessViewRank, accessViewTeam, roles]);

  const effectivePermissions = useMemo(() => {
    if (!isPreviewActive) {
      return permissions;
    }
    const perms: string[] = [];
    if (accessViewRank !== 'actual') perms.push(...VIEW_MODE_PERMISSION_PRESETS[accessViewRank]);
    if (accessViewTeam !== 'none') perms.push(...VIEW_MODE_PERMISSION_PRESETS[accessViewTeam]);
    return [...new Set(perms)];
  }, [isPreviewActive, accessViewRank, accessViewTeam, permissions]);

  /** Re-fetches the session; call after mutations that change roles/permissions. */
  const refresh = async () => {
    await checkAuth();
  };

  const hasSuperAdminBypass = isSuperAdmin && effectiveAccessViewMode === 'actual';

  const hasPermission = useCallback(
    (perm: string): boolean => {
      if (hasSuperAdminBypass) {
        return true;
      }
      return effectivePermissions.includes(perm);
    },
    [effectivePermissions, hasSuperAdminBypass],
  );

  const hasAnyPermission = useCallback(
    (permissionsToCheck: string[]): boolean => {
      return permissionsToCheck.some((permission) => hasPermission(permission));
    },
    [hasPermission],
  );

  const hasRoleName = useCallback(
    (roleName: string): boolean => {
      const normalized = normalizeRoleName(roleName);
      return effectiveRoleNames.includes(normalized);
    },
    [effectiveRoleNames],
  );

  const staffRank = getHighestStaffRank(effectiveRoleNames);

  const hasStaffRankAtLeast = useCallback(
    (rank: Exclude<StaffRank, 'none'>): boolean => {
      return STAFF_RANK_LEVELS[staffRank] >= STAFF_RANK_LEVELS[rank];
    },
    [staffRank],
  );

  const canAccessAllStaffSections = hasSuperAdminBypass || hasStaffRankAtLeast('admiral');
  const canAccessAnyStaffSection = hasSuperAdminBypass || hasStaffRankAtLeast('staff');

  const isTeamMember = useCallback(
    (team: TeamKey): boolean => {
      if (TEAM_ROLE_ALIASES[team].some((alias) => hasRoleName(alias))) return true;
      // Events team is also identified by the is_events_team_member permission.
      if (team === 'events' && hasPermission(EVENTS_TEAM_PERMISSION)) return true;
      if (team === 'seasonal' && hasPermission(SEASONAL_TEAM_PERMISSION)) return true;
      return false;
    },
    [hasPermission, hasRoleName],
  );

  const canAccessTeamSection = useCallback(
    (team: TeamKey): boolean => {
      if (canAccessAllStaffSections) return true;
      // Team tools still require at least Staff rank; team membership alone is not enough.
      if (!hasStaffRankAtLeast('staff')) return false;
      return isTeamMember(team);
    },
    [canAccessAllStaffSections, hasStaffRankAtLeast, isTeamMember],
  );

  // Admin access for ironforged pages:
  // - page access commonly uses view_admin
  // - config/role actions use manage_osrs/manage_users/manage_roles
  // - keep view_devops as a superset fallback
  const isAdmin =
    hasSuperAdminBypass ||
    hasPermission('view_admin') ||
    hasPermission('manage_osrs') ||
    hasPermission('manage_users') ||
    hasPermission('manage_roles') ||
    hasPermission('view_devops');
  const isEventsAdmin =
    hasSuperAdminBypass || hasPermission('events_admin') || hasPermission('view_devops');

  return (
    <AuthContext.Provider
      value={{
        user,
        clanMember,
        loading,
        roles,
        effectiveRoleNames,
        permissions,
        effectivePermissions,
        accessViewRank,
        accessViewTeam,
        setAccessViewRank,
        setAccessViewTeam,
        accessViewEnabled,
        setAccessViewEnabled,
        effectiveAccessViewMode,
        isAdmin,
        isEventsAdmin,
        isSuperAdmin,
        hasPermission,
        hasAnyPermission,
        hasRoleName,
        staffRank,
        hasStaffRankAtLeast,
        canAccessAllStaffSections,
        canAccessAnyStaffSection,
        canAccessTeamSection,
        isTeamMember,
        login,
        logout,
        refresh,
        preview,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Accesses the auth context.
 *
 * @returns The current auth state and access helpers.
 * @throws {Error} When called outside of an {@link AuthProvider}.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
