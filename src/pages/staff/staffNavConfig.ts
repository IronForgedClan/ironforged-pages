/**
 * Staff navigation: the workspaces and tools in the staff shell's picker, search and
 * console rails, each with its route and access key.
 */
import type { ComponentType } from 'react';
import {
  Activity,
  HeartPulse,
  KeyRound,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Images,
  Code2,
  FileText,
  Flame,
  Home,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Medal,
  Megaphone,
  MessageSquare,
  Palette,
  SlidersHorizontal,
  RefreshCw,
  Settings,
  Swords,
  UserPlus,
  Users,
} from 'lucide-react';
import type { SiteAccessKey } from '@/lib/siteAccessPolicy';
import { INFOGRAPHIC_MAKER_ENABLED } from '@/lib/features';

/** A single staff tool or team landing link. */
export interface StaffNavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  accessKey: SiteAccessKey;
  /** Team overview — always pinned first; not alphabetically sorted with tools. */
  isLanding?: boolean;
  /** One line shown under the section title where a workspace renders its own console (Seasonal). */
  summary?: string;
  /** Visible in nav but not navigable (feature stashed / not ready). */
  disabled?: boolean;
  /** Tooltip / status label when `disabled` is true. */
  disabledReason?: string;
}

/** A staff workspace (team or leadership area). */
export interface StaffNavSection {
  key: string;
  title: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  accent: string;
  items: StaffNavItem[];
  /** Listed greyed out in the workspace picker; its pages send visitors back to Staff Home. */
  disabled?: boolean;
  /** Hover text when `disabled` is true. */
  disabledReason?: string;
}

const NOT_IN_USE = "This workspace isn't being used right now, so it's disabled.";

/**
 * Full staff navigation model. Landing items stay first; tools are sorted A–Z at render.
 */
export const STAFF_NAV_SECTIONS: StaffNavSection[] = [
  {
    key: 'staff-home',
    title: 'Home',
    subtitle: 'Shared staff landing.',
    icon: Home,
    accent: '#e8a060',
    items: [
      {
        to: '/staff',
        label: 'Staff Home',
        icon: Home,
        accessKey: 'staff.root',
        isLanding: true,
      },
    ],
  },
  {
    key: 'events-team',
    title: 'Events',
    subtitle: 'Clan nights, attendance, graphics, and recaps.',
    icon: CalendarDays,
    accent: '#e8a060',
    items: [
      {
        to: '/staff/events/attendance',
        label: 'Attendance',
        icon: CalendarDays,
        accessKey: 'staff.events.attendance',
        summary: 'Pick an event to see who came. Add, import and cleanup are in the bar above.',
      },
      {
        to: '/staff/events/calendar',
        label: 'Calendar',
        icon: CalendarRange,
        accessKey: 'staff.events.calendar',
        summary: 'Live Sesh.fyi feed. Reparse forces a fresh pull and Google Sheet re-sync.',
      },
      {
        to: '/staff/events/photos',
        label: 'Event Photos',
        icon: Images,
        accessKey: 'staff.events.photos',
        summary:
          'The homepage slider photos after the landing slide, in order. Changes show within about a minute.',
      },
      {
        to: '/staff/events/infographic-maker',
        label: 'Infographic',
        icon: Palette,
        accessKey: 'staff.events.infographic-maker',
        summary: 'Make event infographics.',
        disabled: !INFOGRAPHIC_MAKER_ENABLED,
        disabledReason: 'Temporarily unavailable',
      },
      {
        to: '/staff/events/mention-maker',
        label: 'Mentions',
        icon: Megaphone,
        accessKey: 'staff.events.mention-maker',
        summary: 'Timezone-aware region mentions for Discord announcements.',
      },
      {
        to: '/staff/events/parser',
        label: 'Parser',
        icon: FileText,
        accessKey: 'staff.events.parser',
        summary: 'Parse attendance logs. Copy Output also saves the records.',
      },
      {
        to: '/staff/events/weekly-recap',
        label: 'Weekly Recap',
        icon: Medal,
        accessKey: 'staff.events.weekly-recap',
        summary: 'BOTW and SOTW results for the weekly recap post.',
      },
    ],
  },
  {
    key: 'seasonal-team',
    title: 'Seasonal',
    subtitle: 'Delve setup, notable drops, and shared plugin wiring.',
    icon: Flame,
    accent: '#e24f12',
    items: [
      // Seasonal console rail order (the shell sorts A-Z; the console keeps this order).
      {
        to: '/staff/seasonal/config',
        label: 'Event',
        summary: 'Name, dates, type, board size and who can see the event.',
        icon: Settings,
        accessKey: 'staff.seasonal.config',
        isLanding: true,
      },
      {
        to: '/staff/seasonal/teams',
        label: 'Teams',
        summary: 'Team names, colours and members.',
        icon: Users,
        accessKey: 'staff.seasonal.config',
      },
      {
        to: '/staff/seasonal/signups',
        label: 'Sign-ups',
        summary: 'Who signed up, their groups and ingots.',
        icon: ClipboardList,
        accessKey: 'staff.seasonal.config',
      },
      {
        to: '/staff/seasonal/delve',
        label: 'Board',
        summary: 'Delve tasks for each row, icons, order, and generating boards.',
        icon: ListChecks,
        accessKey: 'staff.seasonal.config',
      },
      {
        to: '/staff/seasonal/delve/live',
        label: 'Live',
        summary: "Every team's progress and board.",
        icon: Flame,
        accessKey: 'staff.seasonal.config',
      },
      {
        to: '/staff/seasonal/drop-inbox',
        label: 'Inbox',
        summary: 'Review submitted claims and drops.',
        icon: Inbox,
        accessKey: 'staff.seasonal.drop-inbox',
      },
      {
        to: '/staff/seasonal/integration',
        label: 'Submissions',
        summary: 'Event passphrase, Claude auto-approve and drop relays.',
        icon: SlidersHorizontal,
        accessKey: 'staff.seasonal.integration',
      },
    ],
  },
  {
    key: 'discord-team',
    title: 'Discord',
    subtitle: 'Server ops, roles, and member account tooling.',
    icon: MessageSquare,
    accent: '#7aa2f7',
    items: [
      {
        to: '/staff/discord',
        label: 'Overview',
        icon: LayoutDashboard,
        accessKey: 'staff.discord.workspace',
        isLanding: true,
      },
      {
        to: '/staff/discord/if-sync',
        label: 'IF Sync',
        icon: RefreshCw,
        accessKey: 'staff.discord.if-sync',
      },
      {
        to: '/staff/users',
        label: 'Users',
        icon: Users,
        accessKey: 'staff.users',
      },
    ],
  },
  {
    key: 'recruitment-team',
    disabled: true,
    disabledReason: NOT_IN_USE,
    title: 'Recruitment',
    subtitle: 'Prospect intake, applications, and onboarding.',
    icon: UserPlus,
    accent: '#3dba7a',
    items: [
      {
        to: '/staff/recruitment',
        label: 'Overview',
        icon: LayoutDashboard,
        accessKey: 'staff.recruitment.workspace',
        isLanding: true,
      },
    ],
  },
  {
    key: 'pvm-mentor-team',
    disabled: true,
    disabledReason: NOT_IN_USE,
    title: 'PvM Mentor',
    subtitle: 'Raid teaching, learning groups, and mentor support.',
    icon: Swords,
    accent: '#d4a017',
    items: [
      {
        to: '/staff/pvm-mentor',
        label: 'Overview',
        icon: LayoutDashboard,
        accessKey: 'staff.pvm-mentor.workspace',
        isLanding: true,
      },
    ],
  },
  {
    key: 'leadership',
    disabled: true,
    disabledReason: NOT_IN_USE,
    title: 'Leadership',
    subtitle: 'Leadership controls and oversight.',
    icon: Settings,
    accent: '#ffb454',
    items: [
      {
        to: '/staff/leadership',
        label: 'Overview',
        icon: LayoutDashboard,
        accessKey: 'staff.leadership.workspace',
        isLanding: true,
      },
    ],
  },
  {
    key: 'web-admin',
    title: 'Web Admin',
    subtitle: 'Developer site controls and access preview.',
    icon: Code2,
    accent: '#c792ea',
    items: [
      {
        to: '/staff/web-admin',
        label: 'Overview',
        icon: LayoutDashboard,
        accessKey: 'staff.web-admin',
        isLanding: true,
      },
      {
        to: '/staff/web-admin/controls',
        label: 'Controls',
        icon: Code2,
        accessKey: 'staff.web-admin',
      },
      {
        to: '/staff/web-admin/metrics',
        label: 'Metrics',
        icon: Activity,
        accessKey: 'staff.web-admin',
      },
      {
        to: '/staff/web-admin/health',
        label: 'Health',
        icon: HeartPulse,
        accessKey: 'staff.web-admin',
      },
      {
        to: '/staff/web-admin/api-clients',
        label: 'API clients',
        icon: KeyRound,
        accessKey: 'staff.web-admin.api-clients',
      },
    ],
  },
];

/**
 * Orders nav items: landing first (if present), then remaining tools A–Z by label.
 */
export function orderStaffNavItems(items: StaffNavItem[]): StaffNavItem[] {
  const landing = items.find((item) => item.isLanding);
  const tools = items
    .filter((item) => !item.isLanding)
    .slice()
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  return landing ? [landing, ...tools] : tools;
}
