# Clan Skills (archived)

Clan Skills, shown on the site as "John Ironforged", was a clan XP race. The clan "maxed" one
shared character by summing each member's skill XP gained since a start time staff set. Members
saw the shared skill board with a 3D character, a contribution leaderboard and a how-to page;
admiral+ staff configured the race (name, model, start, XP scale, visibility) and ran the sync.

The owner archived it on 2026-09-25, when its routes came off the router. On 2026-12-06 the code
moved here out of `src/` and `public/`, so it is no longer type-checked, linted, formatted,
tested or bundled. The API half is archived the same way in `ironforged-services` under
`archive/clan-skills/`.

## Files

Paths below mirror where each file lived, relative to the repo root. Every file is byte-for-byte
as it was, except `src/styles/site/clan-skills.css`, which holds the rules cut out of
`src/styles/site/foundation.css`.

| File | What it was |
|---|---|
| `src/pages/ClanSkillsLayoutPage.tsx` | `/clan-skills` shell with the sub-navigation |
| `src/pages/ClanSkillsPage.tsx` | Skills tab: the shared skill board and live race strip |
| `src/pages/ClanSkillsLeaderboardPage.tsx` | Contribution leaderboard |
| `src/pages/ClanSkillsHowToPage.tsx` | How to Participate |
| `src/pages/ClanSkillsConfigurationPage.tsx` | Staff configuration (admiral+) |
| `src/pages/ClanSkillsPage.completed.test.tsx` | Test: the Skills tab once the race has ended |
| `src/components/ClanSkillsBrand.tsx` | The configured display name, in the brand font |
| `src/components/ClanSkillsModelViewer.tsx` | Three.js viewer for the character `.glb` |
| `src/components/SubNavTooltip.tsx` | Icon sub-nav links; only the layout page used them |
| `src/hooks/useClanSkillsMeta.ts` | Display name, model URL and visibility scope, cached |
| `src/lib/clanSkillsDisplayName.ts` (+ test) | Display name normalising and cache |
| `src/lib/clanSkillsModelUrl.ts` (+ test) | Model URL resolving and cache |
| `src/lib/clanSkillsVisibilityScope.ts` | Visibility scope (`member` / `admiral`) cache |
| `src/lib/osrsExperience.ts` (+ test) | XP table maths; only the race used it |
| `src/styles/site/clan-skills.css` | Brand mark, skill tiles and live race strip styles |
| `public/clan-skills/yume-itai.glb` | Default character model |

## API it needs

All on `ironforged-services` (archived there, so these answer 404 until it is restored too):

| Method | Path | Used by |
|---|---|---|
| GET | `/clan/xp-race` | Skills, Leaderboard |
| GET | `/clan/xp-race/visibility` | `useClanSkillsMeta`, layout |
| GET / POST / DELETE | `/clan/xp-race/model` | viewer; Configuration upload and reset |
| GET / PUT | `/clan/xp-race/config` | Configuration |
| POST | `/clan/xp-race/sync-tick` | Configuration (manual sync) |

Tables (`EVENT_TRACK_DB`): `clan_xp_race_config`, `clan_xp_race_member_xp`,
`clan_xp_race_bulk_staging`, and `clan_app_config` rows keyed `clan_xp_race::*`. Details are in
the services archive README.

## Restoring it

The code blocks below are the removed lines verbatim, with their original indentation.

1. Restore the API first (`ironforged-services` `archive/clan-skills/README.md`).
2. Move every file under `archive/clan-skills/` back to the same path at the repo root, except
   `src/styles/site/clan-skills.css`: paste its rules back into
   `src/styles/site/foundation.css`, after the RuneScape `@font-face` rules.
3. `src/lib/siteAccessPolicy.ts`: add these keys to `SITE_ACCESS_POLICY`, after `site.home`.

```ts
  'site.clan-skills': {
    // Shell (How to Participate). Skills tab uses site.clan-skills.skills + visibility scope.
    description: 'Clan-skills shell is available to authenticated users.',
    requireAuthenticated: true,
  },
  'site.clan-skills.skills': {
    description:
      'Clan-skills Skills tab follows visibility scope (default admiral+; member scope unlocks all signed-in users).',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
  'staff.clan-skills.config': {
    description: 'Clan-skills configuration requires admiral+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
```

4. `src/hooks/useSiteAccess.ts`: add the import, the entry in
   `STAFF_ROUTE_PERMISSION_FALLBACKS`, and the two branches inside `canAccessRoute` (the first
   after the `staff.root` branch, the second after the `site.seasonal-event` branch).

```ts
import { readCachedClanSkillsVisibilityScope } from '@/lib/clanSkillsVisibilityScope';
```

```ts
  'staff.clan-skills.config': ['manage_osrs'],
```

```ts
      if (key === 'site.clan-skills') {
        if (hasSuperAdminBypass) {
          return true;
        }
        // Clan-skills shell (How to Participate) stays open to any signed-in user; the
        // scope gate controls the live Skills tab.
        return !!user;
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
```

5. Tests that went with the access rules. In `src/lib/siteAccessPolicy.test.ts`, the first five
   lines go in `defines seasonal and staff leadership keys`, the last in
   `enforces admiral minimum rank for leadership and seasonal config`:

```ts
    expect(SITE_ACCESS_POLICY['site.clan-skills']).toBeDefined();
    expect(SITE_ACCESS_POLICY['site.clan-skills'].requireAuthenticated).toBe(true);
    expect(SITE_ACCESS_POLICY['site.clan-skills.skills']).toBeDefined();
    expect(SITE_ACCESS_POLICY['staff.clan-skills.config']).toBeDefined();

    expect(SITE_ACCESS_POLICY['staff.clan-skills.config'].minStaffRank).toBe('admiral');
```

   In `src/hooks/useSiteAccess.test.tsx`, at the end of the first `describe`:

```ts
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
```

6. `src/App.tsx`: add the lazy imports (with the other route components), the index redirect
   (above `StagingBanner`) and the route block (inside `<Routes>`, after `/forge`). `useAuth`,
   `useSiteAccess`, `Navigate` and `Loader2` are already imported there.

```tsx
const ClanSkillsPage = lazyRoute(() => import('@/pages/ClanSkillsPage'), 'ClanSkillsPage');
const ClanSkillsLayoutPage = lazyRoute(
  () => import('@/pages/ClanSkillsLayoutPage'),
  'ClanSkillsLayoutPage',
);
const ClanSkillsConfigurationPage = lazyRoute(
  () => import('@/pages/ClanSkillsConfigurationPage'),
  'ClanSkillsConfigurationPage',
);
const ClanSkillsHowToPage = lazyRoute(
  () => import('@/pages/ClanSkillsHowToPage'),
  'ClanSkillsHowToPage',
);
const ClanSkillsLeaderboardPage = lazyRoute(
  () => import('@/pages/ClanSkillsLeaderboardPage'),
  'ClanSkillsLeaderboardPage',
);
```

```tsx
/**
 * Sends users landing on /clan-skills to Skills (when allowed) or How to Participate.
 *
 * @returns Navigate element for the appropriate clan-skills sub-route.
 */
function ClanSkillsIndexRedirect() {
  const { user, loading } = useAuth();
  const { canAccessRoute } = useSiteAccess();

  if (loading && !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  const target = canAccessRoute('site.clan-skills.skills')
    ? '/clan-skills/skills'
    : '/clan-skills/how-to-participate';

  return <Navigate to={target} replace />;
}
```

```tsx
              <Route
                path="/clan-skills"
                element={
                  <ProtectedRoute routeKey="site.clan-skills" fallbackPath="/">
                    <ClanSkillsLayoutPage />
                  </ProtectedRoute>
                }
              >
                <Route index element={<ClanSkillsIndexRedirect />} />
                <Route
                  path="skills"
                  element={
                    <ProtectedRoute
                      routeKey="site.clan-skills.skills"
                      fallbackPath="/clan-skills/how-to-participate"
                    >
                      <ClanSkillsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="leaderboard"
                  element={
                    <ProtectedRoute
                      routeKey="site.clan-skills.skills"
                      fallbackPath="/clan-skills/how-to-participate"
                    >
                      <ClanSkillsLeaderboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="how-to-participate" element={<ClanSkillsHowToPage />} />
                <Route
                  path="configuration"
                  element={
                    <ProtectedRoute
                      routeKey="staff.clan-skills.config"
                      fallbackPath="/clan-skills/how-to-participate"
                    >
                      <ClanSkillsConfigurationPage />
                    </ProtectedRoute>
                  }
                />
              </Route>
```

7. `vite.config.ts`: add `'src/lib/clanSkillsModel*'` back to the coverage `exclude` list (a
   Three.js helper, not a unit target).
8. The `/hall` and `/one` prototypes still link to `/clan-skills`, so those links work again.
9. Run the gate: `npm run lint`, `npm test`, `npm run format:check`, `npm run build`,
   `npm run test:e2e`.
