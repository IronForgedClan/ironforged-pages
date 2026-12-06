/**
 * The site's sections, named after what they are in the Clan Hall.
 *
 * The mapping is not decoration: OSRS already calls the drop and achievement
 * feed "broadcasts", the coffer already is where a clan's value sits, and
 * clan settings already is where ranks and permissions are managed. Using the
 * game's own words means a member does not have to learn ours.
 *
 * Icons are the game's own map markers, already in public/osrs-assets/map.
 */

export type ClanTab = {
  /** Route slug under /hall. */
  id: string;
  /** What it is called in the Clan Hall. */
  label: string;
  /** What it holds on this site. */
  holds: string;
  icon: string;
  /** Staff-only tabs are hidden rather than disabled, as RBAC does today. */
  staffOnly?: boolean;
  /** Content too big for a pane; sends you to the existing page instead. */
  page?: string;
};

const MAP = '/osrs-assets/map';

export const CLAN_TABS: ClanTab[] = [
  {
    id: 'broadcasts',
    label: 'Broadcasts',
    holds: 'Drops, levels and achievements as they land',
    icon: `${MAP}/Clan_Hub_icon.png`,
  },
  {
    id: 'board',
    label: 'Notice board',
    holds: 'Newsletters and clan notices',
    icon: `${MAP}/Newspaper_trader_icon.png`,
  },
  {
    id: 'events',
    label: 'Party chest',
    holds: 'The events calendar and sign-ups',
    icon: `${MAP}/Holiday_event_icon.png`,
  },
  {
    id: 'ring',
    label: 'Combat ring',
    holds: 'Boss and skill of the week',
    icon: `${MAP}/Map_icon_-_Trophy.png`,
  },
  {
    id: 'chapel',
    label: 'Chapel',
    holds: 'The seasonal event',
    icon: `${MAP}/Altar_icon.png`,
    page: '/seasonal-event',
  },
  {
    id: 'coffer',
    label: 'Clan coffer',
    holds: 'Ingots, points and what the clan is worth',
    icon: `${MAP}/Bank_icon.png`,
  },
  {
    id: 'forge',
    label: 'The forge',
    holds: 'Clan skills and John Ironforged',
    icon: `${MAP}/Anvil_icon.png`,
    page: '/clan-skills',
  },
  {
    id: 'members',
    label: 'The bar',
    holds: 'Who is in the clan, and when they were last seen',
    icon: `${MAP}/Pub_icon.png`,
  },
  {
    id: 'you',
    label: 'Your colours',
    holds: 'Your rank, your ingots, your drops',
    icon: `${MAP}/Map_icon_-_Saradomin_Standard.png`,
  },
  {
    id: 'settings',
    label: 'Clan settings',
    holds: 'Ranks, permissions and staff tools',
    icon: `${MAP}/Ledger_table_icon.png`,
    staffOnly: true,
    page: '/staff',
  },
];

export const tabBySlug = (slug?: string) => CLAN_TABS.find((t) => t.id === slug) ?? CLAN_TABS[0];
