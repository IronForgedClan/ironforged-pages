/** Evaluates the site access policy for routes and nav entries. Used by App.tsx guards, the navbar and seasonal UI. */
import { useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { SITE_ACCESS_POLICY, SiteAccessKey, SiteAccessRule } from '@/lib/siteAccessPolicy';
import {
  readCachedSeasonalEventEnded,
  readCachedSeasonalVisibilityScope,
} from '@/lib/seasonalVisibilityScope';
import { readCachedClanSkillsVisibilityScope } from '@/lib/clanSkillsVisibilityScope';

// Staff access is normally gated by "staff rank" (derived from RBAC role names). But RBAC
// permissions are the real source of truth for what a user can do, and a permissioned user
// may not hold one of the literal rank-name roles. These maps let any relevant permission
// grant access to the matching staff area, in addition to the rank/team role checks — so a
// user with, say, manage_users still reaches Leadership even without an "admiral" role.

// Any of these genuine admin permissions is enough to enter the staff shell (staff.root).
// Note: is_events_team_member is intentionally NOT here — it's only a team flag, and letting
// it open the shell would let rank-less events members into staff areas. Ranked events members
// still enter via their staff rank.
const STAFF_SHELL_PERMISSIONS = [
  'view_admin',
  'manage_osrs',
  'manage_users',
  'manage_roles',
  'view_devops',
];

// Per-area permission fallbacks: holding any listed permission can grant that route in place
// of the team/role the policy requires — but the route's rank minimum is still enforced (see
// canAccessRoute), so a permission cannot bypass a rank gate.
//
// Event tools are deliberately absent: their team requirement is satisfied via events-team
// membership (role name or the is_events_team_member permission) in canAccessTeamSection,
// while rank stays enforced by the policy rule itself.
const STAFF_ROUTE_PERMISSION_FALLBACKS: Partial<Record<SiteAccessKey, string[]>> = {
  'staff.users': ['manage_users'],
  'staff.discord.if-sync': ['manage_users'],
  'staff.seasonal.config': ['manage_osrs'],
  'staff.clan-skills.config': ['manage_osrs'],
};

/**
 * Evaluates central access policies for routes and navigation entries.
 *
 * @returns Access helpers based on current auth/role state.
 */
export function useSiteAccess() {
  const {
    user,
    clanMember,
    loading,
    isAdmin,
    isSuperAdmin,
    effectiveAccessViewMode,
    hasPermission,
    hasAnyPermission,
    hasRoleName,
    hasStaffRankAtLeast,
    canAccessTeamSection,
    isTeamMember,
  } = useAuth();
  const hasSuperAdminBypass = isSuperAdmin && effectiveAccessViewMode === 'actual';
  // Linked clan roster, canonical member roles, or developer/super_admin (test accounts like
  // yume debug often hold developer without a clan_members row).
  const isIronForgedMember =
    !!clanMember || hasRoleName('member') || hasRoleName('developer') || hasRoleName('super_admin');

  /**
   * Evaluates a raw access rule against the current identity. Every specified condition must
   * pass (AND); a real super-admin (not previewing) always passes.
   *
   * @param rule - The rule to evaluate.
   * @returns True when the current user satisfies the rule.
   */
  const canAccessRule = useCallback(
    (rule: SiteAccessRule): boolean => {
      const hasSuperAdminBypass = isSuperAdmin && effectiveAccessViewMode === 'actual';
      if (hasSuperAdminBypass) {
        return true;
      }
      if (rule.allowUnauthenticated) {
        return true;
      }
      if (!user) {
        return false;
      }
      if (rule.requireAuthenticated && !user) {
        return false;
      }
      if (rule.requireAdmin && !isAdmin) {
        return false;
      }
      if (rule.minStaffRank && !hasStaffRankAtLeast(rule.minStaffRank)) {
        return false;
      }
      if (rule.team && !canAccessTeamSection(rule.team)) {
        return false;
      }
      if (rule.team && rule.teamAtEveryRank && !isTeamMember?.(rule.team)) {
        return false;
      }
      if (
        rule.requiredRolesAll &&
        !rule.requiredRolesAll.every((roleName) => hasRoleName(roleName))
      ) {
        return false;
      }
      if (
        rule.requiredRolesAny &&
        !rule.requiredRolesAny.some((roleName) => hasRoleName(roleName))
      ) {
        return false;
      }
      if (
        rule.requiredPermissionsAll &&
        !rule.requiredPermissionsAll.every((permission) => hasPermission(permission))
      ) {
        return false;
      }
      if (rule.requiredPermissionsAny && !hasAnyPermission(rule.requiredPermissionsAny)) {
        return false;
      }
      return true;
    },
    [
      canAccessTeamSection,
      isTeamMember,
      hasAnyPermission,
      hasPermission,
      hasRoleName,
      hasStaffRankAtLeast,
      effectiveAccessViewMode,
      isAdmin,
      isSuperAdmin,
      user,
    ],
  );

  /**
   * Resolves access for a named route/nav key, layering special cases (super-admin/developer
   * bypass, the seasonal shell/full-experience scope gate, and per-area permission fallbacks)
   * on top of the declarative {@link SITE_ACCESS_POLICY} rule.
   *
   * @param key - The route/nav key to check.
   * @returns True when the current user may access the route.
   */
  const canAccessRoute = useCallback(
    (key: SiteAccessKey): boolean => {
      // Super admins and developers get every staff page — the hardcoded is_super_admin flag
      // plus the super_admin / developer RBAC roles (developers are technical admins who hold
      // the admin permissions but no clan staff rank). Gated to 'actual' mode so the
      // access-view preview tool can still simulate lower ranks without this forcing access.
      if (
        key.startsWith('staff.') &&
        effectiveAccessViewMode === 'actual' &&
        (isSuperAdmin || hasRoleName('super_admin') || hasRoleName('developer'))
      ) {
        return true;
      }
      // The staff shell is normally staff-rank gated, but developer/super-admin roles must
      // also be able to enter it to reach the Web Admin tab even without a clan staff rank.
      if (key === 'staff.root') {
        if (hasSuperAdminBypass) {
          return true;
        }
        if (!user) {
          return false;
        }
        // Staff rank OR the developer/super-admin roles (needed for the Web Admin tab) OR any
        // staff-level RBAC permission. The permission path ensures permissioned users are not
        // locked out of the whole staff area just because they lack a literal rank-name role.
        return (
          hasStaffRankAtLeast('staff') ||
          hasRoleName('developer') ||
          hasRoleName('super_admin') ||
          hasAnyPermission(STAFF_SHELL_PERMISSIONS)
        );
      }
      if (key === 'site.clan-skills') {
        if (hasSuperAdminBypass) {
          return true;
        }
        // Clan-skills shell (How to Participate) stays open to any signed-in user; the
        // scope gate controls the live Skills tab.
        return !!user;
      }
      // Seasonal console pages accept the seasonal team permission, the same rule the API uses for every
      // seasonal staff action (sign-ups, config, board setup). The /staff shell still needs staff rank.
      if (key === 'staff.seasonal.config' && user && hasPermission('is_seasonal_team_member')) {
        return true;
      }
      if (key === 'site.seasonal-event') {
        if (hasSuperAdminBypass) {
          return true;
        }
        if (!user) {
          return false;
        }
        // Admiral scope hides the seasonal page outright — the navbar entry and the
        // /seasonal-event URL both go through this key, so gating here is what stops
        // "hidden but still reachable". useSeasonalVisibility warms the cache at app start.
        const scope = readCachedSeasonalVisibilityScope() ?? 'admiral';
        // Seasonal team members (e.g. Delve players) get in without staff rank.
        return scope === 'admiral'
          ? hasStaffRankAtLeast('admiral') || hasPermission('is_seasonal_team_member')
          : true;
      }
      if (key === 'site.clan-skills.skills') {
        if (hasSuperAdminBypass) {
          return true;
        }
        if (!user) {
          return false;
        }
        // Default admiral until a cached scope says otherwise (matches API default).
        const scope = readCachedClanSkillsVisibilityScope() ?? 'admiral';
        return scope === 'admiral' ? hasStaffRankAtLeast('admiral') : true;
      }
      if (key === 'site.seasonal-event.full') {
        if (hasSuperAdminBypass) {
          return true;
        }
        if (!user) {
          return false;
        }
        // Admiral scope restricts live Overview + Submit Drop to admiral+; member scope
        // ("available to all users") unlocks them for every signed-in user. An unresolved
        // scope denies rather than leaks — useSeasonalVisibility warms the cache at app
        // start, so "unknown" is a sub-second window, not a steady state.
        const scope = readCachedSeasonalVisibilityScope() ?? 'admiral';
        return scope === 'admiral' ? hasStaffRankAtLeast('admiral') : true;
      }
      if (key === 'site.seasonal-event.overview') {
        if (hasSuperAdminBypass) {
          return true;
        }
        if (!user) {
          return false;
        }
        // Post-event Results: Iron Forged clan members only (plus admiral+ staff).
        // Live Overview still follows the admiral/member visibility scope.
        if (readCachedSeasonalEventEnded() === true) {
          return isIronForgedMember || hasStaffRankAtLeast('admiral');
        }
        const scope = readCachedSeasonalVisibilityScope() ?? 'admiral';
        return scope === 'admiral' ? hasStaffRankAtLeast('admiral') : true;
      }
      const rule: SiteAccessRule | undefined = SITE_ACCESS_POLICY[key];
      if (!rule) {
        return false;
      }
      if (canAccessRule(rule)) {
        return true;
      }
      // Permission-based fallback for staff areas: a matching RBAC permission can stand in for
      // the team/role the policy requires — but only when the user also meets the route's rank
      // minimum, so a permission (e.g. manage_users on a non-admiral role) cannot bypass a
      // rank gate.
      const fallbackPermissions = STAFF_ROUTE_PERMISSION_FALLBACKS[key];
      if (
        user &&
        fallbackPermissions &&
        hasAnyPermission(fallbackPermissions) &&
        (!rule.minStaffRank || hasStaffRankAtLeast(rule.minStaffRank))
      ) {
        return true;
      }
      return false;
    },
    [
      canAccessRule,
      effectiveAccessViewMode,
      hasAnyPermission,
      hasPermission,
      hasRoleName,
      hasStaffRankAtLeast,
      hasSuperAdminBypass,
      isIronForgedMember,
      isSuperAdmin,
      user,
    ],
  );

  return {
    loading,
    canAccessRoute,
    canAccessRule,
    policy: SITE_ACCESS_POLICY,
  };
}
