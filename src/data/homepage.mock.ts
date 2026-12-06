/**
 * Mock data for the homepage theme pass.
 *
 * The clan feed and the competitions come from ironforged-services and are fetched live
 * by the page; everything here is a stand-in with no endpoint yet.
 */

export type Slide = { id: string; imageUrl: string; alt: string; caption?: string };

export type FeedItem =
  | { id: string; at: string; rsn: string; type: 'drop'; item: string; value?: number }
  | { id: string; at: string; rsn: string; type: 'collectionLog'; item: string }
  | { id: string; at: string; rsn: string; type: 'level'; skill: string; level: number }
  | { id: string; at: string; rsn: string; type: 'xpMilestone'; skill: string; xp: number }
  | { id: string; at: string; rsn: string; type: 'maxed' }
  | { id: string; at: string; rsn: string; type: 'combatTask'; task: string; tier?: string }
  | { id: string; at: string; rsn: string; type: 'combatTier'; tier: string }
  | { id: string; at: string; rsn: string; type: 'diary'; area: string; tier: string }
  | { id: string; at: string; rsn: string; type: 'quest'; quest: string };

export type Competition = {
  id: string;
  kind: 'botw' | 'sotw';
  target: string;
  iconUrl?: string;
  endsAt: string;
  standings: { rsn: string; value: number }[];
  standingsUrl: string;
};

// The slider photos come from ironforged-services (/clan/homepage-slides); its seed holds the original 14.

export const HERO_TAGLINE =
  'An established ironman-only clan for players who want to hang out and have a good time. ' +
  'Skiller, PvMer, or just here for the people — there is a place for you in the ranks.';

export const MOCK_FEED: FeedItem[] = [
  { id: '1', at: '', rsn: 'Faal Kun', type: 'drop', item: 'Venator shard', value: 12_410_404 },
  { id: '2', at: '', rsn: 'ok cody', type: 'drop', item: 'Burning claw', value: 1_870_175 },
  { id: '3', at: '', rsn: 'Bizoro', type: 'level', skill: 'Fishing', level: 99 },
  { id: '4', at: '', rsn: 'GIM NoArN', type: 'quest', quest: 'Swan Song' },
  { id: '5', at: '', rsn: 'Im Stupid', type: 'combatTier', tier: 'Master' },
  { id: '6', at: '', rsn: 'Wars IM', type: 'collectionLog', item: 'Dragon pickaxe' },
  { id: '7', at: '', rsn: 'Frankyy', type: 'xpMilestone', skill: 'Slayer', xp: 50_000_000 },
];

/** OSRS-style gp: 1.2M, 940K, 812. */
export function formatGp(value: number): string {
  if (value >= 1e6) return `${(value / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
  return String(value);
}

/** "in 2 days", "in 4 hours", "ended". */
export function relativeTo(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return '';
  if (ms <= 0) return 'ended';
  const hours = Math.round(ms / 36e5);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}
