/**
 * Central site access policy map for route and navigation visibility.
 * Update this file when role/rank access behavior changes.
 */

/** Staff seniority ladder, lowest to highest; `none` means non-staff. */
type StaffRank = 'none' | 'staff' | 'brigadier' | 'admiral' | 'marshal' | 'owner';

/** Functional teams a member can belong to, gating team-specific tools. */
export type TeamKey = 'events' | 'discord' | 'recruitment' | 'pvm_mentor' | 'seasonal';

type NonNoneStaffRank = Exclude<StaffRank, 'none'>;

/**
 * Declarative access requirements for a single route/nav key. All specified conditions
 * must hold for access to be granted (they are combined with AND).
 */
export interface SiteAccessRule {
  /** Human-readable explanation of the rule (also surfaced in tooling). */
  description: string;
  /** When true, unauthenticated visitors are allowed (public route). */
  allowUnauthenticated?: boolean;
  /** When true, the viewer must be signed in. */
  requireAuthenticated?: boolean;
  /** When true, the viewer must be a site admin. */
  requireAdmin?: boolean;
  /** Minimum staff rank required (inclusive). */
  minStaffRank?: NonNoneStaffRank;
  /** Team membership required to access the resource. */
  team?: TeamKey;
  /** Require real team membership even for admiral+ (who otherwise pass every team section). */
  teamAtEveryRank?: boolean;
  /** All of these role names must be present. */
  requiredRolesAll?: string[];
  /** At least one of these role names must be present. */
  requiredRolesAny?: string[];
  /** All of these permission names must be present. */
  requiredPermissionsAll?: string[];
  /** At least one of these permission names must be present. */
  requiredPermissionsAny?: string[];
}

/** Canonical access policy keyed by route/nav key. The single source of truth for gating. */
export const SITE_ACCESS_POLICY = {
  'site.home': {
    description: 'Home page is public.',
    allowUnauthenticated: true,
  },
  // Clan skills is archived — the routes are off the router but the keys and
  // their rules stay so restoring it is a one-block change.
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
  'site.seasonal-event': {
    description: 'Seasonal event page visibility is controlled by seasonal scope.',
    requireAuthenticated: true,
  },
  'site.seasonal-event.full': {
    description:
      'Live Event Overview + Submit Drop under admiral scope require admiral+ rank. ' +
      'Post-event Results uses site.seasonal-event.overview instead.',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
  'site.seasonal-event.overview': {
    description:
      'Event Overview while live follows seasonal visibility scope (admiral+ or all signed-in). ' +
      'After the event ends, Results is available to Iron Forged clan members.',
    requireAuthenticated: true,
  },
  'site.profile': {
    description: 'Profile is available to authenticated users.',
    requireAuthenticated: true,
  },
  'site.suggestions': {
    description: 'Suggestion box is available to authenticated members.',
    requireAuthenticated: true,
  },
  'staff.root': {
    description: 'Top-level Staff area requires staff rank or higher.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
  },
  'staff.events.workspace': {
    description: 'Events team overview requires events team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'events',
  },
  'staff.events.attendance': {
    description: 'Attendance requires events team and brigadier+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'brigadier',
    team: 'events',
  },
  'staff.events.parser': {
    description: 'Event parser requires events team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'events',
  },
  'staff.events.calendar': {
    description: 'Events calendar controls require events team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'events',
  },
  'staff.events.mention-maker': {
    description: 'Mention maker requires events team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'events',
  },
  'staff.events.infographic-maker': {
    // Nav is visible but disabled while INFOGRAPHIC_MAKER_ENABLED is false.
    description: 'Infographic maker requires events team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'events',
  },
  'staff.events.photos': {
    description: 'Event Photos (homepage slider) requires events team and brigadier+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'brigadier',
    team: 'events',
    // Matches the API gate: admirals and marshals need the Events Team too.
    teamAtEveryRank: true,
  },
  'staff.events.weekly-recap': {
    description: 'Weekly BOTW/SOTW recap requires events team and brigadier+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'brigadier',
    team: 'events',
  },
  'staff.discord.workspace': {
    description: 'Discord team workspace requires discord team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'discord',
  },
  'staff.discord.if-sync': {
    description: 'Iron Forged user sync requires admiral+ (or manage_users).',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
  'staff.recruitment.workspace': {
    description: 'Recruitment workspace requires recruitment team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'recruitment',
  },
  'staff.pvm-mentor.workspace': {
    description: 'PvM mentor workspace requires pvm mentor team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'pvm_mentor',
  },
  'staff.users': {
    description: 'User management requires admiral+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
  'staff.leadership.workspace': {
    description: 'Leadership overview requires admiral+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
  'staff.seasonal.workspace': {
    description: 'Seasonal team overview requires seasonal team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'seasonal',
  },
  'staff.seasonal.drop-inbox': {
    description: 'Drop inbox review requires seasonal team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'seasonal',
  },
  'staff.seasonal.integration': {
    description: 'Seasonal integration settings require seasonal team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'seasonal',
  },
  'staff.seasonal.catalog': {
    description: 'Drop catalog toggles require seasonal team and staff+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'staff',
    team: 'seasonal',
  },
  'staff.seasonal.config': {
    description: 'Seasonal analytics/settings require admiral+ rank.',
    requireAuthenticated: true,
    minStaffRank: 'admiral',
  },
  'staff.web-admin': {
    description: 'Web Admin tools are restricted to developer and super admin roles.',
    requireAuthenticated: true,
    requiredRolesAny: ['developer', 'super_admin'],
  },
} as const satisfies Record<string, SiteAccessRule>;

/** Union of every valid access key defined in {@link SITE_ACCESS_POLICY}. */
export type SiteAccessKey = keyof typeof SITE_ACCESS_POLICY;
