/**
 * Member profile data: the API payload types, icon and rank lookups, scoring categories and
 * the rank-ladder fetch. Shared by ProfilePage and its parts in this folder.
 */

import { API_URLS } from '@/lib/api-config';
import type { LadderRank } from '@/lib/rankLadder';

/** localStorage key prefix for per-RSN cached profile payloads. */
export const CACHE_KEY_PREFIX = 'profile_cache_';
/** How long a cached profile is considered fresh (5 minutes) before a background refresh. */
export const CACHE_MAX_AGE = 5 * 60 * 1000;
/** Hard cap for the profile API fetch so a slow WOM/upstream cannot spin forever. */
export const PROFILE_FETCH_TIMEOUT_MS = 12_000;
/** Profile refresh also hits Iron Forged (score + ingots); give it more headroom. */
export const PROFILE_REFRESH_TIMEOUT_MS = 25_000;

/**
 * Local OSRS icon root (mirrored from the wiki into /public/osrs-icons).
 * Re-download with: node scripts/download-profile-icons.mjs
 */
export const OSRS_ICON_BASE = '/osrs-icons';

/** Clan ingots panel icon (OSRS silver bar detail render). */
export const CLAN_INGOTS_ICON = `${OSRS_ICON_BASE}/misc/silver-bar-detail.png`;
// Rank icons are self-hosted from /public/rank-icons. API-provided iconUrls on external
// image hosts are rewritten to these local paths below, so profiles need no external image host.
const RANK_ICON_BASE = '/rank-icons';

/** Local skill icon path for each OSRS skill, keyed by lowercase skill name. */
export const SKILL_ICONS: Record<string, string> = {
  attack: `${OSRS_ICON_BASE}/skills/attack.png`,
  strength: `${OSRS_ICON_BASE}/skills/strength.png`,
  defence: `${OSRS_ICON_BASE}/skills/defence.png`,
  ranged: `${OSRS_ICON_BASE}/skills/ranged.png`,
  prayer: `${OSRS_ICON_BASE}/skills/prayer.png`,
  magic: `${OSRS_ICON_BASE}/skills/magic.png`,
  runecrafting: `${OSRS_ICON_BASE}/skills/runecrafting.png`,
  hitpoints: `${OSRS_ICON_BASE}/skills/hitpoints.png`,
  crafting: `${OSRS_ICON_BASE}/skills/crafting.png`,
  mining: `${OSRS_ICON_BASE}/skills/mining.png`,
  smithing: `${OSRS_ICON_BASE}/skills/smithing.png`,
  fishing: `${OSRS_ICON_BASE}/skills/fishing.png`,
  cooking: `${OSRS_ICON_BASE}/skills/cooking.png`,
  firemaking: `${OSRS_ICON_BASE}/skills/firemaking.png`,
  woodcutting: `${OSRS_ICON_BASE}/skills/woodcutting.png`,
  agility: `${OSRS_ICON_BASE}/skills/agility.png`,
  herblore: `${OSRS_ICON_BASE}/skills/herblore.png`,
  thieving: `${OSRS_ICON_BASE}/skills/thieving.png`,
  fletching: `${OSRS_ICON_BASE}/skills/fletching.png`,
  slayer: `${OSRS_ICON_BASE}/skills/slayer.png`,
  farming: `${OSRS_ICON_BASE}/skills/farming.png`,
  construction: `${OSRS_ICON_BASE}/skills/construction.png`,
  hunter: `${OSRS_ICON_BASE}/skills/hunter.png`,
  sailing: `${OSRS_ICON_BASE}/skills/sailing.png`,
};

/**
 * Per-rank visual styling (text color, gradient, and default icon) keyed by normalized rank
 * key. The API may override `defaultIcon` with a custom `iconUrl` at render time.
 */
const RANK_STYLES: Record<string, { color: string; gradient: string; defaultIcon: string }> = {
  iron: {
    color: 'text-gray-400',
    gradient: 'from-gray-600 to-gray-800',
    defaultIcon: `${RANK_ICON_BASE}/iron.png`,
  },
  mithril: {
    color: 'text-blue-400',
    gradient: 'from-blue-600 to-blue-800',
    defaultIcon: `${RANK_ICON_BASE}/mithril.png`,
  },
  adamant: {
    color: 'text-green-400',
    gradient: 'from-green-600 to-green-800',
    defaultIcon: `${RANK_ICON_BASE}/adamant.png`,
  },
  rune: {
    color: 'text-cyan-400',
    gradient: 'from-cyan-600 to-cyan-800',
    defaultIcon: `${RANK_ICON_BASE}/rune.png`,
  },
  dragon: {
    color: 'text-red-400',
    gradient: 'from-red-600 to-red-800',
    defaultIcon: `${RANK_ICON_BASE}/dragon.png`,
  },
  legend: {
    color: 'text-purple-400',
    gradient: 'from-purple-600 to-purple-800',
    defaultIcon: `${RANK_ICON_BASE}/legend.png`,
  },
  myth: {
    color: 'text-amber-400',
    gradient: 'from-amber-600 to-amber-800',
    defaultIcon: `${RANK_ICON_BASE}/myth.png`,
  },
  god: {
    color: 'text-yellow-300',
    gradient: 'from-yellow-500 to-amber-600',
    defaultIcon: `${RANK_ICON_BASE}/god.gif`,
  },
  adamantite: {
    color: 'text-green-400',
    gradient: 'from-green-600 to-green-800',
    defaultIcon: `${RANK_ICON_BASE}/adamant.png`,
  },
};

/**
 * Collapses a free-text rank label onto a canonical rank key used for styling/icon lookups.
 *
 * @param value - Raw rank label (may be null/undefined or contain extra words).
 * @returns A canonical key (e.g. `god`, `myth`, `iron`), defaulting to `iron` when empty.
 */
function normalizeRankKey(value: string | undefined | null): string {
  const key = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/_/g, '-');
  if (!key) return 'iron';
  if (key.includes('god')) return 'god';
  if (key.includes('myth')) return 'myth';
  if (key.includes('legend')) return 'legend';
  if (key.includes('dragon')) return 'dragon';
  if (key.includes('rune')) return 'rune';
  if (key.includes('adamant')) return 'adamant';
  if (key.includes('mithril')) return 'mithril';
  if (key.includes('iron')) return 'iron';
  return key;
}

/**
 * Boss/activity → local icon path, keyed by lowercase snake_case boss name.
 * Files live under /public/osrs-icons/bosses (mirrored from the wiki).
 */
const BOSS_ICONS: Record<string, string> = {
  chambers_of_xeric: `${OSRS_ICON_BASE}/bosses/chambers_of_xeric.png`,
  chambers_of_xeric_challenge_mode: `${OSRS_ICON_BASE}/bosses/chambers_of_xeric_challenge_mode.png`,
  theatre_of_blood: `${OSRS_ICON_BASE}/bosses/theatre_of_blood.png`,
  theatre_of_blood_hard_mode: `${OSRS_ICON_BASE}/bosses/theatre_of_blood_hard_mode.png`,
  tombs_of_amascut: `${OSRS_ICON_BASE}/bosses/tombs_of_amascut.png`,
  tombs_of_amascut_expert: `${OSRS_ICON_BASE}/bosses/tombs_of_amascut_expert.png`,
  the_fractured_archive: `${OSRS_ICON_BASE}/bosses/the_fractured_archive.png`,
  tztok_jad: `${OSRS_ICON_BASE}/bosses/tztok_jad.png`,
  tzkal_zuk: `${OSRS_ICON_BASE}/bosses/tzkal_zuk.png`,
  sol_heredit: `${OSRS_ICON_BASE}/bosses/sol_heredit.png`,
  fortis_colosseum: `${OSRS_ICON_BASE}/bosses/fortis_colosseum.png`,
  commander_zilyana: `${OSRS_ICON_BASE}/bosses/commander_zilyana.png`,
  general_graardor: `${OSRS_ICON_BASE}/bosses/general_graardor.png`,
  kril_tsutsaroth: `${OSRS_ICON_BASE}/bosses/kril_tsutsaroth.png`,
  kreearra: `${OSRS_ICON_BASE}/bosses/kreearra.png`,
  nex: `${OSRS_ICON_BASE}/bosses/nex.png`,
  cerberus: `${OSRS_ICON_BASE}/bosses/cerberus.png`,
  abyssal_sire: `${OSRS_ICON_BASE}/bosses/abyssal_sire.png`,
  kraken: `${OSRS_ICON_BASE}/bosses/kraken.png`,
  thermonuclear_smoke_devil: `${OSRS_ICON_BASE}/bosses/thermonuclear_smoke_devil.png`,
  grotesque_guardians: `${OSRS_ICON_BASE}/bosses/grotesque_guardians.png`,
  alchemical_hydra: `${OSRS_ICON_BASE}/bosses/alchemical_hydra.png`,
  callisto: `${OSRS_ICON_BASE}/bosses/callisto.png`,
  artio: `${OSRS_ICON_BASE}/bosses/artio.png`,
  vetion: `${OSRS_ICON_BASE}/bosses/vetion.png`,
  calvarion: `${OSRS_ICON_BASE}/bosses/calvarion.png`,
  venenatis: `${OSRS_ICON_BASE}/bosses/venenatis.png`,
  spindel: `${OSRS_ICON_BASE}/bosses/spindel.png`,
  chaos_elemental: `${OSRS_ICON_BASE}/bosses/chaos_elemental.png`,
  chaos_fanatic: `${OSRS_ICON_BASE}/bosses/chaos_fanatic.png`,
  crazy_archaeologist: `${OSRS_ICON_BASE}/bosses/crazy_archaeologist.png`,
  scorpia: `${OSRS_ICON_BASE}/bosses/scorpia.png`,
  king_black_dragon: `${OSRS_ICON_BASE}/bosses/king_black_dragon.png`,
  duke_sucellus: `${OSRS_ICON_BASE}/bosses/duke_sucellus.png`,
  vardorvis: `${OSRS_ICON_BASE}/bosses/vardorvis.png`,
  the_leviathan: `${OSRS_ICON_BASE}/bosses/the_leviathan.png`,
  the_whisperer: `${OSRS_ICON_BASE}/bosses/the_whisperer.png`,
  zulrah: `${OSRS_ICON_BASE}/bosses/zulrah.png`,
  vorkath: `${OSRS_ICON_BASE}/bosses/vorkath.png`,
  corporeal_beast: `${OSRS_ICON_BASE}/bosses/corporeal_beast.png`,
  giant_mole: `${OSRS_ICON_BASE}/bosses/giant_mole.png`,
  kalphite_queen: `${OSRS_ICON_BASE}/bosses/kalphite_queen.png`,
  dagannoth_rex: `${OSRS_ICON_BASE}/bosses/dagannoth_rex.png`,
  dagannoth_prime: `${OSRS_ICON_BASE}/bosses/dagannoth_prime.png`,
  dagannoth_supreme: `${OSRS_ICON_BASE}/bosses/dagannoth_supreme.png`,
  sarachnis: `${OSRS_ICON_BASE}/bosses/sarachnis.png`,
  phantom_muspah: `${OSRS_ICON_BASE}/bosses/phantom_muspah.png`,
  the_nightmare: `${OSRS_ICON_BASE}/bosses/the_nightmare.png`,
  phosanis_nightmare: `${OSRS_ICON_BASE}/bosses/phosanis_nightmare.png`,
  the_gauntlet: `${OSRS_ICON_BASE}/bosses/the_gauntlet.png`,
  the_corrupted_gauntlet: `${OSRS_ICON_BASE}/bosses/the_corrupted_gauntlet.png`,
  skotizo: `${OSRS_ICON_BASE}/bosses/skotizo.png`,
  hespori: `${OSRS_ICON_BASE}/bosses/hespori.png`,
  mimic: `${OSRS_ICON_BASE}/bosses/mimic.png`,
  obor: `${OSRS_ICON_BASE}/bosses/obor.png`,
  bryophyta: `${OSRS_ICON_BASE}/bosses/bryophyta.png`,
  the_hueycoatl: `${OSRS_ICON_BASE}/bosses/the_hueycoatl.png`,
  the_royal_titans: `${OSRS_ICON_BASE}/bosses/the_royal_titans.png`,
  araxxor: `${OSRS_ICON_BASE}/bosses/araxxor.png`,
  scurrius: `${OSRS_ICON_BASE}/bosses/scurrius.png`,
  amoxliatl: `${OSRS_ICON_BASE}/bosses/amoxliatl.png`,
  yama: `${OSRS_ICON_BASE}/bosses/yama.png`,
  brutus: `${OSRS_ICON_BASE}/bosses/brutus.png`,
  deranged_archaeologist: `${OSRS_ICON_BASE}/bosses/deranged_archaeologist.png`,
  doom_of_mokhaiotl: `${OSRS_ICON_BASE}/bosses/doom_of_mokhaiotl.png`,
  shellbane_gryphon: `${OSRS_ICON_BASE}/bosses/shellbane_gryphon.png`,
  glory: `${OSRS_ICON_BASE}/bosses/glory.png`,
  moons_of_peril: `${OSRS_ICON_BASE}/bosses/moons_of_peril.png`,
  maggot_king: `${OSRS_ICON_BASE}/bosses/maggot_king.png`,
  mad_angel: `${OSRS_ICON_BASE}/bosses/mad_angel.png`,
  wintertodt: `${OSRS_ICON_BASE}/bosses/wintertodt.png`,
  tempoross: `${OSRS_ICON_BASE}/bosses/tempoross.png`,
  zalcano: `${OSRS_ICON_BASE}/bosses/zalcano.png`,
  guardians_of_the_rift: `${OSRS_ICON_BASE}/bosses/guardians_of_the_rift.png`,
  barrows_chests: `${OSRS_ICON_BASE}/bosses/barrows_chests.png`,
  lunar_chests: `${OSRS_ICON_BASE}/bosses/lunar_chests.png`,
};

/** Local clue-scroll icon path for each tier. */
export const CLUE_ICONS: Record<string, string> = {
  beginner: `${OSRS_ICON_BASE}/clues/beginner.png`,
  easy: `${OSRS_ICON_BASE}/clues/easy.png`,
  medium: `${OSRS_ICON_BASE}/clues/medium.png`,
  hard: `${OSRS_ICON_BASE}/clues/hard.png`,
  elite: `${OSRS_ICON_BASE}/clues/elite.png`,
  master: `${OSRS_ICON_BASE}/clues/master.png`,
};

/**
 * Resolves a boss icon from {@link BOSS_ICONS}, falling back to the local path convention
 * `/osrs-icons/bosses/{key}.png` (or iron-bar fallback when unknown).
 *
 * @param bossName - Boss/activity name (any casing; underscores allowed).
 * @returns A local icon path.
 */
export function getBossIcon(bossName: string): string {
  const key = bossName.toLowerCase().replace(/\s+/g, '_');
  if (BOSS_ICONS[key]) return BOSS_ICONS[key];
  return `${OSRS_ICON_BASE}/bosses/${key}.png`;
}

/** Per-skill points data from the Iron Forged score breakdown. */
export interface SkillPointData {
  xp: number;
  level: number;
  points: number;
}

/** Per-boss points data from the Iron Forged score breakdown. */
export interface BossPointData {
  kills: number;
  points: number;
  category?: string;
  /** True when KC is tracked but clan points do not score this boss yet. */
  pointsUnused?: boolean;
}

/**
 * Bosses tracked for KC on the profile even when Iron Forged scoring does not
 * include them yet. KC is filled from the WOM snapshot when available.
 */
export const TRACKED_UNSCORED_BOSSES = ['maggot_king', 'mad_angel'] as const;

/** Per-clue-tier points data from the Iron Forged score breakdown. */
interface CluePointData {
  count: number;
  points: number;
}

/** A clan rank definition (thresholds + icon), as returned by the profile API. */
interface RankData {
  name: string;
  minPoints: number;
  xpRequired: number;
  icon: string;
  iconUrl?: string; // Custom icon URL (overrides default)
}

/** A WOM competition the member participated in, summarized for the profile. */
interface CompetitionData {
  id: number;
  title: string;
  metric: string;
  competitionType: 'BOTW' | 'SOTW' | 'OTHER';
  startsAt: string;
  endsAt: string;
  rank: number | null;
  gained: number;
  gainedLabel: string;
  totalParticipants: number;
}

/** Full profile payload from the clan API: membership, WOM data, points, rank, and activity. */
export interface ProfileData {
  member: {
    discord_id?: string;
    rsn: string;
    display_name?: string;
    rank?: string;
    join_date?: string;
    is_guest?: boolean;
    /** True when the member holds the `prospect` RBAC role (on a trial period). */
    is_prospect?: boolean;
  };
  wom: {
    id: number;
    username: string;
    displayName: string;
    type: string;
    build: string;
    combatLevel: number;
    latestSnapshot?: unknown;
  } | null;
  wom_error?: string;
  wom_cached?: boolean;
  /** Where clan points came from (IF mirror preferred; WOM when IF has no lookup). */
  points_source?: 'ironforged' | 'unavailable';
  /** Non-points enrichment (combat / XP / competitions) when present. */
  enrichment_source?: 'wom' | null;
  points: {
    total: number;
    breakdown: { skills: number; bosses: number; clues: number };
    details: {
      skills: Record<string, SkillPointData>;
      bosses: Record<string, BossPointData>;
      clues: Record<string, CluePointData>;
    };
  };
  rank?: {
    current: RankData;
    next: RankData | null;
    pointsToNext: number;
  };
  activity?: {
    /** False when WOM's monthly gain didn't come back, so monthlyXp 0 is unknown. */
    known?: boolean;
    monthlyXp: number;
    xpRequired: number;
    xpProgress: number;
    meetsRequirement: boolean;
  };
  competitions?: CompetitionData[];
  /** Mirrored Iron Forged API data (ironforged-services D1 sync). Breakdown feeds `points` when available. */
  ironforged_mirror?: {
    score: {
      total_points: number | null;
      rank: string | null;
      player_name: string | null;
      synced_at: string | null;
    } | null;
    breakdown: {
      total_points: number | null;
      rank: string | null;
      player_name: string | null;
      synced_at: string | null;
      data?: unknown;
    } | null;
    ingots: {
      ingots: number;
      nickname: string | null;
      synced_at: string | null;
    } | null;
  } | null;
}

/** Scoring categories, in the order the points mix draws them. */
export type PointCategory = 'skills' | 'bosses' | 'raids' | 'waves' | 'minigames' | 'clues';

export const POINT_CATEGORIES: { id: PointCategory; label: string; color: string }[] = [
  { id: 'skills', label: 'Skills', color: '#4f9a3a' },
  { id: 'bosses', label: 'Bosses', color: '#c2361b' },
  { id: 'raids', label: 'Raids', color: '#d9a521' },
  { id: 'waves', label: 'Waves', color: '#e8622a' },
  { id: 'minigames', label: 'Minigames', color: '#2b9fb0' },
  { id: 'clues', label: 'Clues', color: '#8e5bc4' },
];

/** One line of "where the points came from": a skill, boss, raid or clue tier. */
export type PointSource = {
  id: string;
  name: string;
  icon: string;
  detail: string;
  points: number;
  cat: PointCategory;
};

/** How many sources show before "Show all". */
export const SOURCES_PREVIEW = 10;

/** `theatre_of_blood` → `Theatre Of Blood`. */
export function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
}

/** Local icon for a rank name or icon key. */
export function rankIcon(value: string | undefined | null): string {
  const key = normalizeRankKey(value);
  return RANK_STYLES[key]?.defaultIcon ?? `${RANK_ICON_BASE}/${key}.png`;
}

/**
 * The clan's ranks, lowest first, from the public rank config. Rows may carry
 * `name`/`id` or `display_name`/`rank_name`, so both shapes are read.
 */
export async function fetchRankLadder(): Promise<LadderRank[]> {
  const res = await fetch(`${API_URLS.API}/clan/ranks/config`);
  if (!res.ok) throw new Error(`ranks ${res.status}`);
  const body = (await res.json()) as { ranks?: Record<string, unknown>[] };
  return (body.ranks ?? [])
    .map((row) => {
      const name = String(row.name ?? row.display_name ?? row.rank_name ?? row.id ?? '');
      return {
        name,
        key: normalizeRankKey(String(row.icon ?? row.id ?? name)),
        minPoints: Number(row.min_points) || 0,
      };
    })
    .filter((rank) => rank.name)
    .sort((a, b) => a.minPoints - b.minPoints);
}

/** Skill order of the in-game skills tab, read row by row (three columns). */
export const SKILL_ORDER = [
  'attack',
  'hitpoints',
  'mining',
  'strength',
  'agility',
  'smithing',
  'defence',
  'herblore',
  'fishing',
  'ranged',
  'thieving',
  'cooking',
  'prayer',
  'crafting',
  'firemaking',
  'magic',
  'fletching',
  'woodcutting',
  'runecrafting',
  'slayer',
  'farming',
  'construction',
  'hunter',
  'sailing',
];

export type SourceView = 'list' | 'skills' | 'activities';

export const SOURCE_VIEWS: { id: SourceView; label: string; icon: string }[] = [
  { id: 'list', label: 'Ranked', icon: '/osrs-assets/map/Map_icon_-_Trophy.png' },
  { id: 'skills', label: 'Skills', icon: '/osrs-assets/tabs/Stats_icon.png' },
  { id: 'activities', label: 'Activities', icon: `${OSRS_ICON_BASE}/skills/attack.png` },
];

/** Each raid above its harder variant: one column per raid, normal row then hard row. */
export const RAID_PAIRS: { id: string; name: string; hard?: string; tag?: string }[] = [
  {
    id: 'chambers_of_xeric',
    name: 'Chambers of Xeric',
    hard: 'chambers_of_xeric_challenge_mode',
    tag: 'CM',
  },
  {
    id: 'theatre_of_blood',
    name: 'Theatre of Blood',
    hard: 'theatre_of_blood_hard_mode',
    tag: 'HM',
  },
  {
    id: 'tombs_of_amascut',
    name: 'Tombs of Amascut',
    hard: 'tombs_of_amascut_expert',
    tag: 'Expert',
  },
  // No hard mode; last column, so the hard row stays aligned without it.
  { id: 'the_fractured_archive', name: 'The Fractured Archive' },
];

// Activity ids grouped by scoring category, used to split the boss list into raids, wave
// (endurance) encounters, and minigames. Anything not listed is treated as a regular boss.
export const RAID_IDS = [
  'chambers_of_xeric',
  'chambers_of_xeric_challenge_mode',
  'theatre_of_blood',
  'theatre_of_blood_hard_mode',
  'tombs_of_amascut',
  'tombs_of_amascut_expert',
  'the_fractured_archive',
];
export const WAVE_IDS = ['sol_heredit', 'tzkal_zuk', 'tztok_jad'];
export const MINIGAME_IDS = ['guardians_of_the_rift', 'tempoross', 'wintertodt', 'zalcano'];

/** Formats a number with a K/M/B suffix (e.g. 1_250_000 → "1.25M"). */
export function formatNumber(num: number) {
  if (num >= 1000000000) return `${(num / 1000000000).toFixed(2)}B`;
  if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toLocaleString();
}
