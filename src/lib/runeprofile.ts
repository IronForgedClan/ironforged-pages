/**
 * RuneProfile clan feed via the gateway (/osrs/runeprofile/clans/:name/feed), cached in
 * localStorage. Feeds the homepage activity panel through lib/clanFeed.
 */

import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';

/** Live RuneProfile activity types (includes two undocumented-but-returned variants). */
type RuneProfileActivityType =
  | 'level_up'
  | 'new_item_obtained'
  | 'achievement_diary_tier_completed'
  | 'combat_achievement_tier_completed'
  | 'combat_achievement_tier_reached'
  | 'combat_achievement_task_completed'
  | 'quest_completed'
  | 'maxed'
  | 'xp_milestone'
  | 'valuable_drop';

export type RuneProfileAccountType = {
  id: number;
  key: string;
  name: string;
};

export type RuneProfileActivity = {
  id: string;
  type: string;
  data: Record<string, unknown>;
  enriched?: Record<string, string>;
  createdAt: string;
  createdAtMs: number | null;
  description: string;
  itemId: number | null;
  itemName: string | null;
  itemIconUrl: string | null;
  itemWikiUrl: string | null;
  accountUsername: string | null;
  accountProfileUrl: string | null;
  accountOgImageUrl: string | null;
  account?: {
    username: string;
    accountType: RuneProfileAccountType;
  };
};

type RuneProfileClanFeed = {
  clan: string;
  limit: number;
  count: number;
  truncated: boolean;
  activities: RuneProfileActivity[];
  activityTypes: string[];
};

/** Default Iron Forged clan name on RuneProfile. */
const RUNEPROFILE_CLAN_NAME = 'Iron Forged';

/** Client TTL — aligned with ironforged-services D1 cache for clan feed/activities. */
const RUNEPROFILE_CLIENT_TTL_MS = 10 * 60 * 1000;
const RUNEPROFILE_FEED_CACHE_PREFIX = 'ironforged_rp_feed_v1:';

/**
 * @param key - Cache key suffix.
 * @returns Fresh cached JSON or null.
 */
function readClientCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: T };
    if (!parsed?.ts || Date.now() - parsed.ts > RUNEPROFILE_CLIENT_TTL_MS) return null;
    return parsed.data ?? null;
  } catch {
    return null;
  }
}

/**
 * @param key - Cache key suffix.
 * @param data - Payload to store.
 */
function writeClientCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    /* ignore quota */
  }
}

/**
 * Homepage-friendly clan activity feed (server pages RuneProfile for you).
 * Uses localStorage while fresh so tab remounts skip the network.
 *
 * @param opts.limit - Max activities to return (1–200, default 40).
 * @param opts.activityTypes - Optional CSV / array filter.
 * @param opts.clan - Clan name (default Iron Forged).
 * @param opts.forceRefresh - Bypass client cache.
 */
export async function fetchClanActivityFeed(opts?: {
  clan?: string;
  limit?: number;
  maxPages?: number;
  activityTypes?: RuneProfileActivityType[] | string;
  from?: string;
  to?: string;
  forceRefresh?: boolean;
}): Promise<RuneProfileClanFeed> {
  const clanName = opts?.clan || RUNEPROFILE_CLAN_NAME;
  const clan = encodeURIComponent(clanName);
  const params = new URLSearchParams();
  if (opts?.limit != null) params.set('limit', String(opts.limit));
  if (opts?.maxPages != null) params.set('maxPages', String(opts.maxPages));
  if (opts?.from) params.set('from', opts.from);
  if (opts?.to) params.set('to', opts.to);
  if (opts?.activityTypes) {
    params.set(
      'activityTypes',
      Array.isArray(opts.activityTypes) ? opts.activityTypes.join(',') : opts.activityTypes,
    );
  }
  const qs = params.toString();
  const cacheKey = `${RUNEPROFILE_FEED_CACHE_PREFIX}${clanName}:${qs || 'default'}`;

  if (!opts?.forceRefresh) {
    const cached = readClientCache<RuneProfileClanFeed>(cacheKey);
    if (cached?.activities) return cached;
  }

  const res = await fetch(
    `${API_URLS.API}/osrs/runeprofile/clans/${clan}/feed${qs ? `?${qs}` : ''}`,
    { credentials: 'include', headers: authHeaders() },
  );
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : `RuneProfile feed failed (${res.status})`,
    );
  }
  const feed = data as RuneProfileClanFeed;
  writeClientCache(cacheKey, feed);
  return feed;
}
