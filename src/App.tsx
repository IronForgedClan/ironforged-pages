/**
 * Root component: providers, the app shell (navbar, footer, forge backdrop) and the route table
 * for ironforged.gg and its dev Pages preview. ProtectedRoute gates by site access key,
 * StaffPermissionRoute by staff route key.
 */

import { Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import './index.css';

import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { useResourceAccess } from '@/hooks/useResourceAccess';
import { useSeasonalVisibility } from '@/hooks/useSeasonalVisibility';
import { useSiteAccess } from '@/hooks/useSiteAccess';
// Navbar + background are on every page, so keep them in the main bundle.
import { ForgeThemeProvider } from '@/contexts/ForgeThemeContext';
import { AnimatedForgeBackground } from '@/components/AnimatedForgeBackground';
import { ThemedNavbar } from '@/components/if/ThemedNavbar';
import { ThemedFooter } from '@/components/if/ThemedFooter';
import { ChunkErrorBoundary } from '@/components/ChunkErrorBoundary';
import { lazyRoute, preloadRouteChunks } from '@/lib/chunkReload';
import type { BackgroundState } from '@/components/ProfileLink';
import { isNonProductionSiteHost } from '@/lib/api-config';
import { INFOGRAPHIC_MAKER_ENABLED } from '@/lib/features';
import { SITE_ACCESS_POLICY, SiteAccessKey } from '@/lib/siteAccessPolicy';
import { Loader2, ShieldX } from 'lucide-react';

// Route components are code-split so heavy dependencies (Three.js, chart.js,
// markdown) only download when their page is actually visited. `lazyRoute` adds
// deploy-transition recovery: a stale chunk (404'd after a new build shipped) reloads the tab
// once instead of crashing to a blank/error screen. See lib/chunkReload.
const HomePage = lazyRoute(() => import('@/pages/HomePage'), 'HomePage');
// Single-surface public page, preview only on dev until it replaces the front page.
const OneSurfacePage = lazyRoute(() => import('@/pages/OneSurfacePage'), 'default');
const ForgePrototypePage = lazyRoute(() => import('@/pages/ForgePrototypePage'), 'default');
// Pixel design layer, phase 1 of the clan hall plan. Preview only.
const PixelKitPage = lazyRoute(() => import('@/pages/PixelKitPage'), 'default');
const ViewportDebugPage = lazyRoute(() => import('@/pages/ViewportDebugPage'), 'default');
const ClanHallPage = lazyRoute(() => import('@/pages/ClanHallPage'), 'default');
// Homepage theme prototype. Renders bare — it brings its own header.
const HomeThemePage = lazyRoute(() => import('@/pages/HomeThemePage'), 'default');
const ProfilePage = lazyRoute(() => import('@/pages/ProfilePage'), 'ProfilePage');
const ProfileDialog = lazyRoute(() => import('@/pages/ProfilePage'), 'ProfileDialog');
const SuggestionsPage = lazyRoute(() => import('@/pages/SuggestionsPage'), 'SuggestionsPage');
const AboutPage = lazyRoute(() => import('@/pages/AboutPage'), 'AboutPage');
const ChangelogPage = lazyRoute(() => import('@/pages/ChangelogPage'), 'ChangelogPage');
const SeasonalOffseasonPage = lazyRoute(
  () => import('@/pages/seasonal/SeasonalOffseasonPage'),
  'SeasonalOffseasonPage',
);
const DelveBoardPage = lazyRoute(() => import('@/pages/seasonal/DelveBoardPage'), 'DelveBoardPage');
const SeasonalSignupPage = lazyRoute(
  () => import('@/pages/seasonal/SeasonalSignupPage'),
  'default',
);
const SeasonalHowToPlayPage = lazyRoute(
  () => import('@/pages/seasonal/SeasonalHowToPlayPage'),
  'default',
);
// Seasonal configuration is the setup surface for *any* season, so it lives on the staff
// tree rather than inside the event subtree — it has to be reachable in the offseason to
// stand the next event up.
const SeasonalConfigurationPage = lazyRoute(
  () => import('@/pages/seasonal/SeasonalConfigurationPage'),
  'SeasonalConfigurationPage',
);
const SeasonalTeamsPage = lazyRoute(
  () => import('@/pages/seasonal/SeasonalTeamsPage'),
  'SeasonalTeamsPage',
);
const StaffSeasonalSignupsPage = lazyRoute(
  () => import('@/pages/staff/StaffSeasonalSignupsPage'),
  'default',
);
const StaffDelveSetupPage = lazyRoute(() => import('@/pages/staff/StaffDelveSetupPage'), 'default');
const SeasonalIndexRedirect = lazyRoute(
  () => import('@/pages/seasonal/console/SeasonalConsoleRail'),
  'SeasonalIndexRedirect',
);
const SeasonalConsoleLayout = lazyRoute(
  () => import('@/pages/seasonal/console/SeasonalConsoleLayout'),
  'SeasonalConsoleLayout',
);
const StaffDelveLivePage = lazyRoute(() => import('@/pages/staff/StaffDelveLivePage'), 'default');
const StaffPage = lazyRoute(() => import('@/pages/StaffPage'), 'StaffPage');
const StaffAttendancePage = lazyRoute(
  () => import('@/pages/staff/StaffAttendancePage'),
  'StaffAttendancePage',
);
const StaffUsersPage = lazyRoute(() => import('@/pages/staff/StaffUsersPage'), 'StaffUsersPage');
const StaffIronforgedSyncPage = lazyRoute(
  () => import('@/pages/staff/StaffIronforgedSyncPage'),
  'StaffIronforgedSyncPage',
);
const StaffEventParserPage = lazyRoute(
  () => import('@/pages/staff/StaffEventParserPage'),
  'StaffEventParserPage',
);
const StaffDropInboxPage = lazyRoute(
  () => import('@/pages/staff/StaffDropInboxPage'),
  'StaffDropInboxPage',
);
const StaffEventsCalendarPage = lazyRoute(
  () => import('@/pages/staff/StaffEventsCalendarPage'),
  'StaffEventsCalendarPage',
);
const StaffMentionMakerPage = lazyRoute(
  () => import('@/pages/staff/StaffMentionMakerPage'),
  'StaffMentionMakerPage',
);
const StaffInfographicMakerPage = lazyRoute(
  () => import('@/pages/staff/StaffInfographicMakerPage'),
  'StaffInfographicMakerPage',
);
const EventsConsoleLayout = lazyRoute(
  () => import('@/pages/staff/events/EventsConsoleLayout'),
  'EventsConsoleLayout',
);
const EventsIndexRedirect = lazyRoute(
  () => import('@/pages/staff/events/EventsConsoleLayout'),
  'EventsIndexRedirect',
);
const StaffEventPhotosPage = lazyRoute(
  () => import('@/pages/staff/StaffEventPhotosPage'),
  'StaffEventPhotosPage',
);
const StaffWeeklyRecapPage = lazyRoute(
  () => import('@/pages/staff/StaffWeeklyRecapPage'),
  'StaffWeeklyRecapPage',
);
const StaffTeamLandingPage = lazyRoute(
  () => import('@/pages/staff/StaffTeamLandingPage'),
  'StaffTeamLandingPage',
);
const StaffHomePage = lazyRoute(() => import('@/pages/staff/StaffHomePage'), 'StaffHomePage');
const StaffHealthPage = lazyRoute(() => import('@/pages/staff/StaffHealthPage'), 'StaffHealthPage');
const StaffMetricsPage = lazyRoute(
  () => import('@/pages/staff/StaffMetricsPage'),
  'StaffMetricsPage',
);
const StaffWebAdminPage = lazyRoute(
  () => import('@/pages/staff/StaffWebAdminPage'),
  'StaffWebAdminPage',
);
const StaffSeasonalIntegrationPage = lazyRoute(
  () => import('@/pages/staff/StaffSeasonalIntegrationPage'),
  'StaffSeasonalIntegrationPage',
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 2,
    },
  },
});

interface ProtectedRouteProps {
  children: React.ReactNode;
  routeKey: SiteAccessKey;
  fallbackPath?: string;
  resourceId?: string;
}

export function ProtectedRoute({
  children,
  routeKey,
  fallbackPath = '/profile',
  resourceId,
}: ProtectedRouteProps) {
  const { user } = useAuth();
  const { loading, canAccessRoute } = useSiteAccess();
  const resourceAccess = useResourceAccess(resourceId || '');
  const useResourceCheck = !!resourceId;
  const routePolicy = SITE_ACCESS_POLICY[routeKey];
  const allowUnauthenticated = Boolean(
    routePolicy &&
    'allowUnauthenticated' in routePolicy &&
    routePolicy.allowUnauthenticated === true,
  );

  // Avoid blocking public routes on auth bootstrap; render immediately.
  // When a cached session user is already hydrated, keep the page mounted while /auth/me
  // revalidates — blanking to a spinner on every refresh is what caused the flicker.
  if (
    (!allowUnauthenticated && loading && !user) ||
    (useResourceCheck && user && resourceAccess.loading)
  ) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
        <span className="ml-3 text-stone-400">Loading...</span>
      </div>
    );
  }

  // Resource-based access check
  if (useResourceCheck && !user) {
    return <Navigate to="/" replace />;
  }

  if (useResourceCheck && !resourceAccess.hasAccess) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="text-center">
          <ShieldX className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Access Denied</h2>
          <p className="text-stone-400">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  if (!canAccessRoute(routeKey)) {
    if (!user) {
      return <Navigate to="/" replace />;
    }
    return <Navigate to={fallbackPath} replace />;
  }

  return <>{children}</>;
}

interface StaffPermissionRouteProps {
  children: React.ReactNode;
  routeKey: SiteAccessKey;
}

function StaffPermissionRoute({ children, routeKey }: StaffPermissionRouteProps) {
  return (
    <ProtectedRoute routeKey={routeKey} fallbackPath="/staff">
      {children}
    </ProtectedRoute>
  );
}

function isStagingHost(hostname: string): boolean {
  return (
    hostname.includes('.pages.dev') ||
    hostname.includes('staging.') ||
    hostname.includes('localhost') ||
    hostname.includes('127.0.0.1')
  );
}

/**
 * Old `/staff/attendance` links → current attendance path (or staff home if unavailable).
 *
 * @returns Navigate element for attendance or staff home.
 */
function StaffAttendanceRedirect() {
  const { loading, canAccessRoute } = useSiteAccess();

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  if (canAccessRoute('staff.events.attendance')) {
    return <Navigate to="/staff/events/attendance" replace />;
  }

  return <Navigate to="/staff" replace />;
}

function StagingBanner() {
  const hostname = window.location.hostname;
  const isStaging = isStagingHost(hostname);

  if (!isStaging) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-amber-500 text-black text-center py-1 text-xs font-medium">
      🚧 STAGING ENVIRONMENT - Changes here won't affect production
    </div>
  );
}

function AppLayout({ children }: { children: React.ReactNode }) {
  // On staging the outer wrapper adds pt-6 (1.5rem) to clear the fixed banner.
  // Shrink the full-height floor by that offset so a full-viewport page (e.g.
  // the seasonal overview) doesn't overflow the viewport by the banner height.
  const isStaging = isStagingHost(window.location.hostname);
  const location = useLocation();
  // Under the profile dialog the page behind is still the section on screen.
  const shown = (location.state as BackgroundState | null)?.background ?? location;
  const mainRef = useRef<HTMLElement>(null);
  // Only re-animate <main> when the top-level section changes (e.g. staff → seasonal).
  // Nested staff/seasonal tab switches use AnimatedOutlet instead — animating main
  // on every sub-route was flashing the whole screen.
  const sectionKey = shown.pathname.split('/').filter(Boolean)[0] || 'home';

  // Pull down the chunks behind the header's destinations once the current
  // page has settled, so moving between them is a render, not a download.
  // Deliberately not the forge prototype or the clan hall: those carry three.js.
  useEffect(() => {
    preloadRouteChunks([
      () => import('@/pages/ProfilePage'),
      () => import('@/pages/StaffPage'),
      () => import('@/pages/seasonal/SeasonalOffseasonPage'),
      () => import('@/pages/SuggestionsPage'),
    ]);
  }, []);

  useEffect(() => {
    const node = mainRef.current;
    if (!node) return;
    node.classList.remove('forge-page-enter');
    void node.offsetWidth;
    node.classList.add('forge-page-enter');
  }, [sectionKey]);

  return (
    // ForgeThemeProvider wraps both the backdrop and the routed pages so a page (e.g. the
    // seasonal event tab) can retint the shared background by team while it's mounted.
    // Viewport-locked shell: nav + footer stay put; only <main> (or nested inner panes) scroll.
    <ForgeThemeProvider>
      <div
        // if-theme carries the token context and the port's chrome rules
        // (square corners, pixel type, hard text shadow) so every routed page
        // is the same theme as the homepage rather than only "/".
        className={`if-theme relative isolate flex flex-col overflow-hidden ${
          isStaging ? 'h-[calc(100dvh-1.5rem)]' : 'h-dvh'
        }`}
      >
        <AnimatedForgeBackground />
        <ThemedNavbar />
        <main
          ref={mainRef}
          className="relative z-0 flex min-h-0 w-full flex-1 flex-col overflow-y-auto"
        >
          {children}
        </main>
        <ThemedFooter />
      </div>
    </ForgeThemeProvider>
  );
}

/**
 * Suspense fallback shown while a lazily-loaded route chunk downloads.
 *
 * @returns Centered spinner over the transparent app background.
 */
function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
    </div>
  );
}

function AppRoutes() {
  const hostname = window.location.hostname;
  const isStaging = isStagingHost(hostname);
  // Resolves the seasonal visibility scope once for the whole app. Re-rendering here is what
  // lets the navbar and the /seasonal-event guard both react to the answer.
  const { eventType } = useSeasonalVisibility();
  // Set by ProfileLink: render that page underneath and the profile as a dialog on top.
  const location = useLocation();
  const background = (location.state as BackgroundState | null)?.background;

  return (
    <div className={`h-full overflow-hidden ${isStaging ? 'pt-6' : ''}`}>
      <StagingBanner />
      <AppLayout>
        {/* A rejected lazy import (stale chunk after a deploy) throws past Suspense; the
            boundary catches it and reloads for fresh assets instead of blanking the app. */}
        <ChunkErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes location={background ?? location}>
              <Route
                path="/"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <HomeThemePage />
                  </ProtectedRoute>
                }
              />
              {/* The previous homepage, kept reachable for comparison during
                  the port. Remove once the new one has settled. */}
              <Route
                path="/classic"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <HomePage />
                  </ProtectedRoute>
                }
              />
              {/* The calendar lives on the homepage now. Kept as a redirect so
                  the links already posted in Discord still land somewhere. */}
              <Route path="/events" element={<Navigate to="/" replace />} />
              <Route
                path="/one"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <OneSurfacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/hall"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <ClanHallPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/hall/:room"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <ClanHallPage />
                  </ProtectedRoute>
                }
              />
              {/* Foldable measuring tool: staging hosts only, so ironforged.gg never has the route. */}
              {isNonProductionSiteHost() ? (
                <Route
                  path="/debug/viewport"
                  element={
                    <ProtectedRoute routeKey="site.home" fallbackPath="/">
                      <ViewportDebugPage />
                    </ProtectedRoute>
                  }
                />
              ) : null}
              <Route
                path="/pixel"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <PixelKitPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/forge"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <ForgePrototypePage />
                  </ProtectedRoute>
                }
              />
              {/* Clan skills ("John Ironforged") is archived. The pages, their
                  access keys and the useSiteAccess rules all stay put; only
                  the routes are gone, so restoring it is re-adding this block. */}
              <Route
                path="/seasonal-event/*"
                element={
                  <ProtectedRoute routeKey="site.seasonal-event" fallbackPath="/">
                    {eventType === 'delve' ? <DelveBoardPage /> : <SeasonalOffseasonPage />}
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seasonal-signup"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <SeasonalSignupPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seasonal-how-to-play"
                element={
                  <ProtectedRoute routeKey="site.home" fallbackPath="/">
                    <SeasonalHowToPlayPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute routeKey="site.profile" fallbackPath="/">
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              {/* /profile/:rsn lets anyone with profile access view another player's profile.
              Same permission gate as the self view — the RSN just selects whose data to load.
              RSNs with spaces (e.g. "y u m e") arrive URL-encoded and are decoded by the router.
              Gated by site.profile (authenticated) rather than a separate resource ACL check so a
              hung/failed /auth/resources/check cannot blank the page or hide the nav menu. */}
              <Route
                path="/profile/:rsn"
                element={
                  <ProtectedRoute routeKey="site.profile" fallbackPath="/">
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route path="/about" element={<AboutPage />} />
              <Route
                path="/changelog"
                element={<ChangelogPage showPending={isStagingHost(window.location.hostname)} />}
              />
              <Route
                path="/suggestions"
                element={
                  <ProtectedRoute routeKey="site.suggestions" fallbackPath="/">
                    <SuggestionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedRoute routeKey="staff.root">
                    <StaffPage />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StaffHomePage />} />
                <Route path="attendance" element={<StaffAttendanceRedirect />} />
                {/* Events console: shared frame with the Events header; each section keeps its own gate. */}
                <Route path="events" element={<EventsConsoleLayout />}>
                  <Route index element={<EventsIndexRedirect />} />
                  <Route
                    path="attendance"
                    element={
                      <StaffPermissionRoute routeKey="staff.events.attendance">
                        <StaffAttendancePage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="calendar"
                    element={
                      <StaffPermissionRoute routeKey="staff.events.calendar">
                        <StaffEventsCalendarPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="parser"
                    element={
                      <StaffPermissionRoute routeKey="staff.events.parser">
                        <StaffEventParserPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="drop-inbox"
                    element={<Navigate to="/staff/seasonal/drop-inbox" replace />}
                  />
                  <Route
                    path="mention-maker"
                    element={
                      <StaffPermissionRoute routeKey="staff.events.mention-maker">
                        <StaffMentionMakerPage />
                      </StaffPermissionRoute>
                    }
                  />
                  {INFOGRAPHIC_MAKER_ENABLED ? (
                    <Route
                      path="infographic-maker"
                      element={
                        <StaffPermissionRoute routeKey="staff.events.infographic-maker">
                          <StaffInfographicMakerPage />
                        </StaffPermissionRoute>
                      }
                    />
                  ) : null}
                  <Route
                    path="photos"
                    element={
                      <StaffPermissionRoute routeKey="staff.events.photos">
                        <StaffEventPhotosPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="weekly-recap"
                    element={
                      <StaffPermissionRoute routeKey="staff.events.weekly-recap">
                        <StaffWeeklyRecapPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="seasonal-breakdown"
                    element={<Navigate to="/seasonal-event/breakdown" replace />}
                  />
                </Route>
                <Route
                  path="discord"
                  element={
                    <StaffPermissionRoute routeKey="staff.discord.workspace">
                      <StaffTeamLandingPage teamKey="discord-team" />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="discord/if-sync"
                  element={
                    <StaffPermissionRoute routeKey="staff.discord.if-sync">
                      <StaffIronforgedSyncPage />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="recruitment"
                  element={
                    <StaffPermissionRoute routeKey="staff.recruitment.workspace">
                      <StaffTeamLandingPage teamKey="recruitment-team" />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="pvm-mentor"
                  element={
                    <StaffPermissionRoute routeKey="staff.pvm-mentor.workspace">
                      <StaffTeamLandingPage teamKey="pvm-mentor-team" />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="users"
                  element={
                    <StaffPermissionRoute routeKey="staff.users">
                      <StaffUsersPage />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="leadership"
                  element={
                    <StaffPermissionRoute routeKey="staff.leadership.workspace">
                      <StaffTeamLandingPage teamKey="leadership" />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="web-admin"
                  element={
                    <StaffPermissionRoute routeKey="staff.web-admin">
                      <StaffTeamLandingPage teamKey="web-admin" />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="web-admin/controls"
                  element={
                    <StaffPermissionRoute routeKey="staff.web-admin">
                      <StaffWebAdminPage />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="web-admin/metrics"
                  element={
                    <StaffPermissionRoute routeKey="staff.web-admin">
                      <StaffMetricsPage />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="web-admin/health"
                  element={
                    <StaffPermissionRoute routeKey="staff.web-admin">
                      <StaffHealthPage />
                    </StaffPermissionRoute>
                  }
                />
                <Route
                  path="web-admin/seasonal-integration"
                  element={<Navigate to="/staff/seasonal/integration" replace />}
                />
                {/* Seasonal console: one header + section rail around every seasonal section. */}
                <Route path="seasonal" element={<SeasonalConsoleLayout />}>
                  <Route index element={<SeasonalIndexRedirect />} />
                  <Route
                    path="config"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.config">
                        <SeasonalConfigurationPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="teams"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.config">
                        <SeasonalTeamsPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="signups"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.config">
                        <StaffSeasonalSignupsPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="delve"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.config">
                        <StaffDelveSetupPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="delve/live"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.config">
                        <StaffDelveLivePage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="drop-inbox"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.drop-inbox">
                        <StaffDropInboxPage />
                      </StaffPermissionRoute>
                    }
                  />
                  <Route
                    path="integration"
                    element={
                      <StaffPermissionRoute routeKey="staff.seasonal.integration">
                        <StaffSeasonalIntegrationPage />
                      </StaffPermissionRoute>
                    }
                  />
                  {/* Drop Catalog is retired for now. The page file, its access key and the
                      catalog API all stay (the plugin's drop submit still checks the catalog); restoring
                      it is putting the StaffDropCatalogPage route and nav entry back. */}
                  <Route
                    path="catalog"
                    element={<Navigate to="/staff/seasonal/integration" replace />}
                  />
                </Route>
                {/* Existing bookmark — keep it pointed at the canonical staff path. */}
                <Route
                  path="events/seasonal-config"
                  element={<Navigate to="/staff/seasonal/config" replace />}
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          {background ? (
            // Its own boundary, so the page behind never swaps to a loader.
            <Suspense fallback={null}>
              <Routes>
                {['/profile', '/profile/:rsn'].map((path) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <ProtectedRoute routeKey="site.profile" fallbackPath="/">
                        <ProfileDialog />
                      </ProtectedRoute>
                    }
                  />
                ))}
              </Routes>
            </Suspense>
          ) : null}
        </ChunkErrorBoundary>
      </AppLayout>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter
          future={{
            // Keep the previous route painted while lazy chunks load (no Suspense blank flash).
            v7_startTransition: true,
          }}
        >
          <AppRoutes />
          <Toaster
            position="bottom-right"
            theme="dark"
            toastOptions={{
              style: {
                background: '#202020',
                border: '1px solid #5c4037',
                color: '#e5e2e1',
              },
            }}
          />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
