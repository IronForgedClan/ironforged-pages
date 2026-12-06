/** Tests useSiteAccess: seasonal route scopes, post-event Results, staff rank gates and team-only pages. */
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import type { SiteAccessRule } from '@/lib/siteAccessPolicy';

const mockUseAuth = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('useSiteAccess', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseAuth.mockReset();
  });

  /** Non-staff clan member — the viewer the admiral scope has to shut out. */
  function mockMember(): void {
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      clanMember: { rsn: 'Test' },
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: (roleName: string) => roleName === 'member',
      hasStaffRankAtLeast: () => false,
      canAccessTeamSection: () => false,
    });
  }

  it('allows seasonal route for authenticated members under member scope', async () => {
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'member');
    mockMember();

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('site.seasonal-event')).toBe(true);
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
  });

  it('hides the seasonal route from non-admirals under admiral scope', async () => {
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'admiral');
    mockMember();

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    // Same key drives the navbar entry and the /seasonal-event route guard, so a false here
    // means both unlinked and unreachable.
    expect(result.current.canAccessRoute('site.seasonal-event')).toBe(false);
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
  });

  it('keeps the seasonal route open to admiral+ under admiral scope', async () => {
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'admiral');
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      clanMember: { rsn: 'Test' },
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: () => false,
      hasStaffRankAtLeast: (rank: string) => rank === 'admiral' || rank === 'staff',
      canAccessTeamSection: () => false,
    });

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('site.seasonal-event')).toBe(true);
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
  });

  it('opens the admiral-scoped seasonal route to seasonal team members without staff rank', async () => {
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'admiral');
    mockMember();
    const value = mockUseAuth();
    mockUseAuth.mockReturnValue({
      ...value,
      hasPermission: (key: string) => key === 'is_seasonal_team_member',
    });

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('site.seasonal-event')).toBe(true);
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
  });

  it('denies the seasonal route to non-admirals while the scope is unresolved', async () => {
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
    mockMember();

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    // Cold cache must not leak an admiral-scoped season; useSeasonalVisibility resolves it.
    expect(result.current.canAccessRoute('site.seasonal-event')).toBe(false);
  });

  it('allows post-event Results overview for Iron Forged members', async () => {
    window.localStorage.setItem('ironforged_seasonal_event_ended', '1');
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'admiral');
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      clanMember: { rsn: 'Test' },
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: () => false,
      hasStaffRankAtLeast: () => false,
      canAccessTeamSection: () => false,
    });

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('site.seasonal-event.overview')).toBe(true);
    expect(result.current.canAccessRoute('site.seasonal-event.full')).toBe(false);
    window.localStorage.removeItem('ironforged_seasonal_event_ended');
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
  });

  it('allows post-event Results for developer test accounts without clan_members', async () => {
    window.localStorage.setItem('ironforged_seasonal_event_ended', '1');
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'admiral');
    mockUseAuth.mockReturnValue({
      user: { id: '2' },
      clanMember: null,
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: (roleName: string) => roleName === 'developer',
      hasStaffRankAtLeast: () => false,
      canAccessTeamSection: () => false,
    });

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('site.seasonal-event.overview')).toBe(true);
    window.localStorage.removeItem('ironforged_seasonal_event_ended');
    window.localStorage.removeItem('ironforged_seasonal_visibility_scope');
  });

  it('denies staff route when unauthenticated', async () => {
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: () => false,
      hasStaffRankAtLeast: () => false,
      canAccessTeamSection: () => false,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 })),
    );

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('staff.root')).toBe(false);
  });

  it('applies minStaffRank rule checks consistently', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: () => false,
      hasStaffRankAtLeast: (rank: string) => rank === 'staff',
      canAccessTeamSection: () => false,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 })),
    );

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const rule: SiteAccessRule = {
      description: 'test',
      requireAuthenticated: true,
      minStaffRank: 'admiral',
    };
    expect(result.current.canAccessRule(rule)).toBe(false);
  });

  it('allows clan-skills Configuration for admiral+ rank', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      clanMember: null,
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: () => false,
      hasStaffRankAtLeast: (rank: string) => rank === 'admiral' || rank === 'staff',
      canAccessTeamSection: () => false,
    });

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('staff.clan-skills.config')).toBe(true);
  });

  it('denies clan-skills Configuration when user only has manage_osrs (no admiral rank)', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      clanMember: null,
      loading: false,
      isAdmin: false,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: (p: string) => p === 'manage_osrs',
      hasAnyPermission: (perms: string[]) => perms.includes('manage_osrs'),
      hasRoleName: () => false,
      hasStaffRankAtLeast: () => false,
      canAccessTeamSection: () => false,
    });

    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('staff.clan-skills.config')).toBe(false);
  });
});

describe('useSiteAccess: team required at every rank (Event Photos)', () => {
  function mockMarshal(onTeam: boolean): void {
    mockUseAuth.mockReturnValue({
      user: { id: '1' },
      clanMember: { rsn: 'Test' },
      loading: false,
      isAdmin: true,
      isSuperAdmin: false,
      effectiveAccessViewMode: 'actual',
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasRoleName: (roleName: string) => roleName === 'marshal',
      hasStaffRankAtLeast: () => true,
      // Admiral+ passes every team section; Event Photos must still check real membership.
      canAccessTeamSection: () => true,
      isTeamMember: () => onTeam,
    });
  }

  it('keeps a marshal off the Events Team out of Event Photos', async () => {
    mockMarshal(false);
    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('staff.events.photos')).toBe(false);
  });

  it('lets a marshal on the Events Team in', async () => {
    mockMarshal(true);
    const { result } = renderHook(() => useSiteAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.canAccessRoute('staff.events.photos')).toBe(true);
  });
});
