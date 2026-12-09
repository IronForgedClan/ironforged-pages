/**
 * Canonical list of ironforged.gg routes for access + smoke testing.
 * Keep in sync with `App.tsx` route table.
 */

export type RouteAccess = 'public' | 'authenticated' | 'staff';

export type AppRouteEntry = {
  /** Absolute path (no trailing slash except `/`). */
  path: string;
  /** SITE_ACCESS_POLICY / staff key used by ProtectedRoute, if any. */
  routeKey?: string;
  access: RouteAccess;
  /** Short label for reports. */
  label: string;
  /** Text for redirect-only / alias paths that still must resolve. */
  isView?: boolean;
};

export const APP_ROUTES: AppRouteEntry[] = [
  { path: '/', routeKey: 'site.home', access: 'public', label: 'Home' },
  {
    path: '/suggestions',
    routeKey: 'site.suggestions',
    access: 'authenticated',
    label: 'Suggestions',
  },
  { path: '/profile', routeKey: 'site.profile', access: 'authenticated', label: 'Profile' },
  {
    path: '/profile/TestRsn',
    routeKey: 'site.profile',
    access: 'authenticated',
    label: 'Profile by RSN',
  },

  // The seasonal subtree is one page (Delve board or offseason). It is still scope-gated
  // (admiral scope must not be reachable by URL).
  {
    path: '/seasonal-event',
    routeKey: 'site.seasonal-event',
    access: 'authenticated',
    label: 'Seasonal (offseason)',
  },

  { path: '/staff', routeKey: 'staff.root', access: 'staff', label: 'Staff home' },
  {
    path: '/staff/events',
    routeKey: 'staff.events.workspace',
    access: 'staff',
    label: 'Events workspace',
  },
  {
    path: '/staff/events/attendance',
    routeKey: 'staff.events.attendance',
    access: 'staff',
    label: 'Attendance',
  },
  {
    path: '/staff/events/calendar',
    routeKey: 'staff.events.calendar',
    access: 'staff',
    label: 'Events calendar',
  },
  {
    path: '/staff/events/parser',
    routeKey: 'staff.events.parser',
    access: 'staff',
    label: 'Event parser',
  },
  {
    path: '/staff/events/drop-inbox',
    routeKey: 'staff.seasonal.drop-inbox',
    access: 'staff',
    label: 'Drop inbox (redirect)',
  },
  {
    path: '/staff/seasonal',
    routeKey: 'staff.seasonal.config',
    access: 'staff',
    label: 'Seasonal console (redirects to Event)',
  },
  {
    path: '/staff/seasonal/drop-inbox',
    routeKey: 'staff.seasonal.drop-inbox',
    access: 'staff',
    label: 'Drop inbox',
  },
  {
    path: '/staff/seasonal/integration',
    routeKey: 'staff.seasonal.integration',
    access: 'staff',
    label: 'Seasonal integration',
  },
  {
    path: '/staff/seasonal/config',
    routeKey: 'staff.seasonal.config',
    access: 'staff',
    label: 'Seasonal configuration',
  },
  {
    path: '/staff/seasonal/teams',
    routeKey: 'staff.seasonal.config',
    access: 'staff',
    label: 'Seasonal teams',
  },
  {
    path: '/staff/seasonal/delve',
    routeKey: 'staff.seasonal.config',
    access: 'staff',
    label: 'Delve setup',
  },
  {
    path: '/staff/seasonal/delve/live',
    routeKey: 'staff.seasonal.config',
    access: 'staff',
    label: 'Delve live',
  },
  {
    path: '/staff/events/mention-maker',
    routeKey: 'staff.events.mention-maker',
    access: 'staff',
    label: 'Mention maker',
  },
  {
    path: '/staff/events/infographic-maker',
    routeKey: 'staff.events.infographic-maker',
    access: 'staff',
    label: 'Infographic maker',
  },
  {
    path: '/staff/events/photos',
    routeKey: 'staff.events.photos',
    access: 'staff',
    label: 'Event Photos',
  },
  {
    path: '/staff/events/weekly-recap',
    routeKey: 'staff.events.weekly-recap',
    access: 'staff',
    label: 'Weekly recap',
  },
  {
    path: '/staff/discord',
    routeKey: 'staff.discord.workspace',
    access: 'staff',
    label: 'Discord workspace',
  },
  {
    path: '/staff/recruitment',
    routeKey: 'staff.recruitment.workspace',
    access: 'staff',
    label: 'Recruitment',
  },
  {
    path: '/staff/pvm-mentor',
    routeKey: 'staff.pvm-mentor.workspace',
    access: 'staff',
    label: 'PvM mentor',
  },
  { path: '/staff/users', routeKey: 'staff.users', access: 'staff', label: 'Users' },
  {
    path: '/staff/leadership',
    routeKey: 'staff.leadership.workspace',
    access: 'staff',
    label: 'Leadership',
  },
  { path: '/staff/web-admin', routeKey: 'staff.web-admin', access: 'staff', label: 'Web admin' },
  {
    path: '/staff/web-admin/controls',
    routeKey: 'staff.web-admin',
    access: 'staff',
    label: 'Web admin controls',
  },
  {
    path: '/staff/web-admin/health',
    routeKey: 'staff.web-admin',
    access: 'staff',
    label: 'Web admin health',
  },
  {
    path: '/staff/web-admin/api-clients',
    routeKey: 'staff.web-admin.api-clients',
    access: 'staff',
    label: 'Web admin API clients',
  },
  {
    path: '/staff/web-admin/seasonal-integration',
    routeKey: 'staff.seasonal.integration',
    access: 'staff',
    label: 'Seasonal integration (redirect)',
  },
];

export const PUBLIC_ROUTES = APP_ROUTES.filter((r) => r.access === 'public');
export const AUTH_ROUTES = APP_ROUTES.filter((r) => r.access === 'authenticated');
export const STAFF_ROUTES = APP_ROUTES.filter((r) => r.access === 'staff');
