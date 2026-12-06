/** Tests that seasonal team members at staff rank can open the seasonal console pages. */
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSiteAccess } from '@/hooks/useSiteAccess';

let perms: string[] = [];
let rank: 'staff' | 'admiral' = 'staff';
const ORDER = ['staff', 'brigadier', 'marshal', 'admiral'];
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', discord_id: '1' },
    clanMember: { rsn: 'x' },
    loading: false,
    isAdmin: false,
    isSuperAdmin: false,
    effectiveAccessViewMode: 'actual',
    hasPermission: (p: string) => perms.includes(p),
    hasAnyPermission: (ps: string[]) => ps.some((p) => perms.includes(p)),
    hasRoleName: () => false,
    hasStaffRankAtLeast: (r: string) => ORDER.indexOf(rank) >= ORDER.indexOf(r),
    canAccessTeamSection: () => false,
    isTeamMember: () => false,
  }),
}));

describe('seasonal staff pages follow the API: seasonal team counts as seasonal staff', () => {
  it('a staff-rank seasonal team member can open the seasonal console pages', () => {
    perms = ['is_seasonal_team_member'];
    rank = 'staff';
    expect(
      renderHook(() => useSiteAccess()).result.current.canAccessRoute('staff.seasonal.config'),
    ).toBe(true);
  });
  it('staff rank without the seasonal team permission still cannot', () => {
    perms = [];
    rank = 'staff';
    expect(
      renderHook(() => useSiteAccess()).result.current.canAccessRoute('staff.seasonal.config'),
    ).toBe(false);
  });
  it('admiral+ still can', () => {
    perms = [];
    rank = 'admiral';
    expect(
      renderHook(() => useSiteAccess()).result.current.canAccessRoute('staff.seasonal.config'),
    ).toBe(true);
  });
});
