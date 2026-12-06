/**
 * Member profile at /profile (your own) and /profile/:rsn (any member), for any signed-in user
 * (site.profile). Also opens as ProfileDialog over the page that linked to it (see App.tsx).
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { pickDefaultAvatar } from '@/lib/defaultAvatars';
import { formatRelativeTime } from '@/components/ClanActivityFeedShared';
import { StoneDialog, StonePanel } from '@/components/if/Stone';
import { useCached } from '@/lib/panelCache';
import type { LadderRank } from '@/lib/rankLadder';
import { OsrsPanel, RankLadder } from './profile/ProfileParts';
import { PointSourcesPanel } from './profile/PointSourcesPanel';
import { ProfileRail } from './profile/ProfileRail';
import {
  CACHE_KEY_PREFIX,
  CACHE_MAX_AGE,
  PROFILE_FETCH_TIMEOUT_MS,
  PROFILE_REFRESH_TIMEOUT_MS,
  TRACKED_UNSCORED_BOSSES,
  fetchRankLadder,
  formatNumber,
  rankIcon,
  type BossPointData,
  type PointCategory,
  type ProfileData,
  type SourceView,
} from './profile/profileData';
import { Loader2, RefreshCw, ExternalLink, User, LogOut, Home, ArrowLeft } from 'lucide-react';

/**
 * Member profile page.
 *
 * Shows a member's rank, points breakdown (skills, bosses/raids/waves/minigames, clues),
 * monthly XP progress, and live BOTW/SOTW competitions. Loads by the `:rsn` route param, or the signed-in
 * member's linked RSN when none is given. Serves a cached profile instantly and refreshes in
 * the background when stale.
 *
 * @param props.onClose - Set when rendered inside {@link ProfileDialog}: swaps the Home link
 *   for nothing (the dialog has its own close) and sizes the states to the dialog, not the screen.
 * @returns The profile page element.
 */
export function ProfilePage({ onClose }: { onClose?: () => void } = {}) {
  const { user, clanMember, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Full-height on the page; inside the dialog the states only need room to breathe.
  const shell = onClose ? 'min-h-[40vh]' : 'min-h-screen';
  // When present, :rsn selects whose profile to show; otherwise we default to the
  // signed-in member's own linked RSN. React Router already URL-decodes the param, so
  // spaced names like "y u m e" arrive intact — don't decode again.
  const { rsn: rsnParam } = useParams<{ rsn?: string }>();
  const ownRsn = clanMember?.rsn ?? null;
  const targetRsn = rsnParam ?? ownRsn;
  const isViewingOther =
    Boolean(rsnParam) && rsnParam!.trim().toLowerCase() !== (ownRsn ?? '').trim().toLowerCase();
  // Stable default portrait for this profile (used when there's no linked Discord avatar).
  const profileDefaultAvatar = pickDefaultAvatar(targetRsn ?? user?.id ?? null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingIngots, setSyncingIngots] = useState(false);
  const [ingotsSyncMessage, setIngotsSyncMessage] = useState<string | null>(null);
  const [syncingPoints, setSyncingPoints] = useState(false);
  const [pointsSyncMessage, setPointsSyncMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cacheTimestamp, setCacheTimestamp] = useState<number | null>(null);
  const [sourceFilter, setSourceFilter] = useState<PointCategory | 'all'>('all');
  const [showAllSources, setShowAllSources] = useState(false);
  const [sourceView, setSourceView] = useState<SourceView>('list');
  const rankLadder = useCached<LadderRank[]>('rank-ladder', fetchRankLadder).value ?? [];

  /** Builds the localStorage cache key for an RSN (case-insensitive). */
  const getCacheKey = useCallback((rsn: string) => `${CACHE_KEY_PREFIX}${rsn.toLowerCase()}`, []);

  /** Reads a cached profile (and its timestamp) for an RSN, or null when absent/unreadable. */
  const getCachedProfile = useCallback(
    (rsn: string): { data: ProfileData; timestamp: number } | null => {
      try {
        const cached = localStorage.getItem(getCacheKey(rsn));
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.data && parsed.timestamp) return parsed;
        }
      } catch {
        /* ignore */
      }
      return null;
    },
    [getCacheKey],
  );

  /** Writes a profile to the cache for an RSN and records the timestamp. */
  const setCachedProfile = useCallback(
    (rsn: string, data: ProfileData) => {
      try {
        localStorage.setItem(getCacheKey(rsn), JSON.stringify({ data, timestamp: Date.now() }));
        setCacheTimestamp(Date.now());
      } catch {
        /* ignore */
      }
    },
    [getCacheKey],
  );

  /**
   * Loads the target profile. Without `forceRefresh`, paints from cache first and only hits
   * the network when the cache is missing or stale; with it, always refetches from the API.
   *
   * @param forceRefresh - When true, bypass the cache and request a fresh snapshot.
   */
  const fetchProfile = useCallback(
    async (forceRefresh = false) => {
      if (!targetRsn) {
        setError('No RSN linked to your account');
        setLoading(false);
        return;
      }

      if (!forceRefresh) {
        const cached = getCachedProfile(targetRsn);
        if (cached) {
          setProfile(cached.data);
          setCacheTimestamp(cached.timestamp);
          setLoading(false);
          if (Date.now() - cached.timestamp < CACHE_MAX_AGE) return;
          setRefreshing(true);
        } else {
          setLoading(true);
        }
      } else {
        setRefreshing(true);
      }

      setError(null);

      try {
        const headers = authHeaders();

        const url = `${API_URLS.API}/clan/profile/${encodeURIComponent(targetRsn)}${forceRefresh ? '?refresh=true' : ''}`;
        const res = await fetch(url, {
          credentials: 'include',
          headers,
          signal: AbortSignal.timeout(
            forceRefresh ? PROFILE_REFRESH_TIMEOUT_MS : PROFILE_FETCH_TIMEOUT_MS,
          ),
        });

        if (!res.ok) throw new Error('Failed to fetch profile');
        const data = await res.json();

        setProfile(data);
        setCachedProfile(targetRsn, data);
      } catch (err) {
        const timedOut =
          err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
        setError(
          timedOut
            ? 'Profile request timed out — try again in a moment'
            : err instanceof Error
              ? err.message
              : 'Failed to load profile',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [targetRsn, getCachedProfile, setCachedProfile],
  );

  /**
   * Pulls clan ingots for the viewed RSN from Iron Forged into the D1 mirror, then updates
   * the in-memory (and cached) profile panel.
   */
  const syncClanIngots = useCallback(async () => {
    if (!targetRsn || syncingIngots) return;
    setSyncingIngots(true);
    setIngotsSyncMessage(null);
    try {
      const headers = authHeaders();

      const res = await fetch(
        `${API_URLS.API}/clan/profile/${encodeURIComponent(targetRsn)}/sync-ingots`,
        { method: 'POST', credentials: 'include', headers },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string' ? data.error : 'Failed to sync clan ingots',
        );
      }

      const nextIngots = data?.ingots;
      if (nextIngots && profile) {
        const nextProfile: ProfileData = {
          ...profile,
          ironforged_mirror: {
            score: profile.ironforged_mirror?.score ?? null,
            breakdown: profile.ironforged_mirror?.breakdown ?? null,
            ingots: {
              ingots: Number(nextIngots.ingots) || 0,
              nickname: nextIngots.nickname ?? null,
              synced_at: nextIngots.synced_at ?? new Date().toISOString(),
            },
          },
        };
        setProfile(nextProfile);
        setCachedProfile(targetRsn, nextProfile);
      }

      setIngotsSyncMessage(
        data?.skipped ? 'Already up to date — try again in a minute' : 'Ingots updated',
      );
    } catch (err) {
      setIngotsSyncMessage(err instanceof Error ? err.message : 'Failed to sync clan ingots');
    } finally {
      setSyncingIngots(false);
    }
  }, [targetRsn, syncingIngots, profile, setCachedProfile]);

  /**
   * Pulls clan score + breakdown for the viewed RSN from Iron Forged into the D1 mirror,
   * then updates the in-memory (and cached) points panels. Rank progress is refreshed via
   * a follow-up profile fetch so next-rank thresholds stay accurate.
   */
  const syncClanPoints = useCallback(async () => {
    if (!targetRsn || syncingPoints) return;
    setSyncingPoints(true);
    setPointsSyncMessage(null);
    try {
      const headers = authHeaders();

      const res = await fetch(
        `${API_URLS.API}/clan/profile/${encodeURIComponent(targetRsn)}/sync-points`,
        { method: 'POST', credentials: 'include', headers },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string' ? data.error : 'Failed to sync clan points',
        );
      }

      if (profile && data?.points) {
        const nextProfile: ProfileData = {
          ...profile,
          points: data.points,
          points_source: data.points_source ?? profile.points_source,
          ironforged_mirror: {
            score: data.ironforged_mirror?.score ?? profile.ironforged_mirror?.score ?? null,
            breakdown:
              data.ironforged_mirror?.breakdown ?? profile.ironforged_mirror?.breakdown ?? null,
            ingots: profile.ironforged_mirror?.ingots ?? null,
          },
        };
        setProfile(nextProfile);
        setCachedProfile(targetRsn, nextProfile);
      }

      setPointsSyncMessage(
        data?.skipped ? 'Already up to date — try again in a minute' : 'Clan points updated',
      );

      // Refresh rank progress / full profile after a real pull (not cooldown skip).
      if (!data?.skipped) {
        void fetchProfile(true);
      }
    } catch (err) {
      setPointsSyncMessage(err instanceof Error ? err.message : 'Failed to sync clan points');
    } finally {
      setSyncingPoints(false);
    }
  }, [targetRsn, syncingPoints, profile, setCachedProfile, fetchProfile]);

  // Clear painted state only when the viewed RSN changes (not on every auth revalidate).
  useEffect(() => {
    setProfile(null);
    setCacheTimestamp(null);
    setIngotsSyncMessage(null);
    setPointsSyncMessage(null);
    setError(null);
    setLoading(Boolean(targetRsn));
  }, [targetRsn]);

  useEffect(() => {
    // Start as soon as we know the RSN — do not wait for auth revalidation to finish.
    // Waiting on authLoading left the page stuck on "Loading profile..." whenever
    // /auth/me or clan-member enrichment was slow.
    if (targetRsn) {
      void fetchProfile(false);
      return;
    }
    if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, targetRsn, fetchProfile]);

  /** Formats a cache timestamp as a short relative age (e.g. "just now", "5m ago", "2h ago"). */
  const formatCacheAge = formatRelativeTime;

  const allBosses = useMemo(() => {
    const canonicalBossKey = (name: string): string => {
      const normalized = name.toLowerCase().replace(/\s/g, '_');
      // Stored data can carry both spellings of Royal Titans.
      if (normalized === 'the_royal_titans') return 'royal_titans';
      return normalized;
    };

    const deduped = new Map<string, [string, BossPointData]>();
    for (const [name, data] of Object.entries(profile?.points?.details?.bosses || {})) {
      const normalized = name.toLowerCase().replace(/\s/g, '_');
      if (normalized === 'raids' || normalized === 'default') continue;

      const key = canonicalBossKey(name);
      const current = deduped.get(key);
      if (!current || (data?.points ?? 0) >= (current[1]?.points ?? 0)) {
        deduped.set(key, [name, data]);
      }
    }

    // Always surface Maggot King / Mad Angel for KC tracking. Prefer WOM kill counts when
    // Iron Forged scoring does not include them yet (pointsUnused tooltip).
    const womBosses =
      (
        profile?.wom?.latestSnapshot as
          | { data?: { bosses?: Record<string, { kills?: number }> } }
          | null
          | undefined
      )?.data?.bosses || {};

    for (const key of TRACKED_UNSCORED_BOSSES) {
      const existing = deduped.get(key);
      const scoredByIronforged = Boolean(existing && (existing[1].points || 0) > 0);
      if (scoredByIronforged) continue;

      const womKills = Number(womBosses[key]?.kills);
      const kills = Math.max(
        existing?.[1].kills || 0,
        Number.isFinite(womKills) && womKills > 0 ? womKills : 0,
      );
      deduped.set(key, [
        key,
        {
          kills,
          points: 0,
          category: 'bosses',
          pointsUnused: true,
        },
      ]);
    }

    return Array.from(deduped.values());
  }, [profile?.points?.details?.bosses, profile?.wom?.latestSnapshot]);

  // Only block the page when we have nothing to paint yet. Cached profiles and in-flight
  // refreshes render the shell instead of a full-screen spinner.
  if (!profile && (loading || (authLoading && !targetRsn))) {
    return (
      <div className={`${shell} bg-transparent flex items-center justify-center`}>
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-amber-400 mx-auto mb-4" />
          <span className="text-stone-400">Loading profile...</span>
        </div>
      </div>
    );
  }

  if (!targetRsn) {
    return (
      <div className={`${shell} bg-transparent flex items-center justify-center p-6`}>
        <OsrsPanel title="RSN Not Linked" className="max-w-md w-full">
          <div className="space-y-4 text-center">
            <User className="w-16 h-16 mx-auto text-stone-600" />
            <p className="text-stone-300">
              Your Discord account is not linked to a RuneScape name.
            </p>
            <p className="text-stone-500 text-sm">
              Please contact an admin in Discord to have your RSN linked to your account.
            </p>
            <div className="flex flex-wrap gap-2 justify-center pt-4">
              <a
                href="https://discord.gg/ironforged"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-stone-900 font-bold text-sm"
              >
                Join Discord
              </a>
              <button
                onClick={() => navigate('/')}
                className="px-3 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 text-sm"
              >
                <Home className="w-4 h-4 inline mr-1" /> Home
              </button>
              <button
                onClick={logout}
                className="px-3 py-1.5 rounded bg-red-900/50 hover:bg-red-900/70 text-red-400 text-sm"
              >
                <LogOut className="w-4 h-4 inline mr-1" /> Sign Out
              </button>
            </div>
          </div>
        </OsrsPanel>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className={`${shell} bg-transparent flex items-center justify-center`}>
        <OsrsPanel title="Error" className="max-w-sm">
          <div className="text-center space-y-4">
            <p className="text-red-400">{error || 'Profile not found'}</p>
            <button
              onClick={() => fetchProfile(true)}
              disabled={refreshing}
              className="px-4 py-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 inline mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Loading...' : 'Try Again'}
            </button>
          </div>
        </OsrsPanel>
      </div>
    );
  }

  const totalPoints = Math.floor(profile.points?.total || 0);
  const pointsUnavailable = profile.points_source === 'unavailable';
  const pointsSyncedAt = Date.parse(
    profile.ironforged_mirror?.breakdown?.synced_at ||
      profile.ironforged_mirror?.score?.synced_at ||
      '',
  );
  const currentRank = profile.rank?.current;
  const nextRank = profile.rank?.next;

  return (
    <div className={`if-prof ${onClose ? 'if-prof--dialog' : ''}`}>
      {/* Who, where they stand on the ladder, and how far the next rung is. */}
      <StonePanel as="section" className="if-prof__head" aria-label="Member">
        <div className="if-prof__top">
          <img
            className="if-prof__avatar"
            src={
              !isViewingOther && user?.avatar
                ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
                : profileDefaultAvatar
            }
            alt=""
            width={64}
            height={64}
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.src.endsWith(profileDefaultAvatar)) img.src = profileDefaultAvatar;
            }}
          />
          <div className="if-prof__who">
            {isViewingOther ? <span className="if-prof__eyebrow">Viewing member</span> : null}
            <h1 className="if-prof__name">{profile.member.display_name || profile.member.rsn}</h1>
            <span className="if-small if-prof__rank">
              {profile.member.is_prospect ? (
                <>
                  <img src="/rank-icons/prospect.png" alt="" />
                  Prospect
                  {currentRank ? ` · becomes ${currentRank.name} after the trial` : ''}
                </>
              ) : currentRank ? (
                <>
                  <img src={rankIcon(currentRank.icon || currentRank.name)} alt="" />
                  {currentRank.name}
                </>
              ) : null}
              {profile.wom?.combatLevel ? <span>· Combat {profile.wom.combatLevel}</span> : null}
            </span>
          </div>

          <div className="if-prof__actions">
            {!onClose ? (
              <Link to="/" className="if-btn" aria-label="Home" title="Home">
                <Home className="h-4 w-4" />
              </Link>
            ) : null}
            {isViewingOther ? (
              <button
                type="button"
                className="if-btn"
                // In the dialog, swap profiles in place so one Close still returns to the page behind.
                onClick={() =>
                  navigate(
                    '/profile',
                    onClose ? { replace: true, state: location.state } : undefined,
                  )
                }
              >
                <ArrowLeft className="h-4 w-4" /> Mine
              </button>
            ) : null}
            <a
              className="if-btn"
              href={`https://wiseoldman.net/players/${encodeURIComponent(profile.member.rsn)}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open on Wise Old Man"
            >
              WOM <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              className="if-btn"
              onClick={() => fetchProfile(true)}
              disabled={refreshing}
              aria-label="Refresh profile"
              title={
                cacheTimestamp ? `Refresh (loaded ${formatCacheAge(cacheTimestamp)})` : 'Refresh'
              }
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            {!isViewingOther ? (
              <button
                type="button"
                className="if-btn"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        {profile.wom_error ? (
          <p className="if-small if-prof__notice">
            {/* The API skips WOM for names outside the clan; that isn't WOM failing. */}
            {profile.wom_error.includes('clan members only') ? (
              'Wise Old Man stats are shown for clan members only.'
            ) : (
              <>
                Wise Old Man didn&rsquo;t answer, so combat level and this month&rsquo;s XP may be
                missing.
              </>
            )}
          </p>
        ) : null}

        <div className="if-prof__score">
          <span className="if-prof__total">
            {pointsUnavailable ? '—' : totalPoints.toLocaleString()}
          </span>
          <span className="if-small">clan points</span>
          {nextRank ? (
            <span className="if-prof__togo">
              {formatNumber(profile.rank?.pointsToNext ?? 0)} to {nextRank.name}
            </span>
          ) : currentRank ? (
            <span className="if-prof__togo">Top rank</span>
          ) : null}
          <span className="if-small if-prof__synced">
            {Number.isFinite(pointsSyncedAt) ? `Updated ${formatCacheAge(pointsSyncedAt)}` : null}
            <button
              type="button"
              className="if-link if-hit"
              onClick={() => void syncClanPoints()}
              disabled={syncingPoints}
            >
              {syncingPoints ? 'Syncing…' : 'Sync'}
            </button>
            {pointsSyncMessage ? <span>· {pointsSyncMessage}</span> : null}
          </span>
        </div>

        {!pointsUnavailable ? <RankLadder ranks={rankLadder} total={totalPoints} /> : null}
      </StonePanel>

      <div className="if-prof__cols">
        {/* Where the points came from: the mix, then every source ranked. */}
        <PointSourcesPanel
          profile={profile}
          allBosses={allBosses}
          refreshing={refreshing}
          onRetry={() => fetchProfile(true)}
          sourceFilter={sourceFilter}
          setSourceFilter={setSourceFilter}
          showAllSources={showAllSources}
          setShowAllSources={setShowAllSources}
          sourceView={sourceView}
          setSourceView={setSourceView}
        />

        <ProfileRail
          profile={profile}
          syncingIngots={syncingIngots}
          ingotsSyncMessage={ingotsSyncMessage}
          onSyncIngots={syncClanIngots}
        />
      </div>
    </div>
  );
}

/**
 * The profile as a dialog over whatever page linked to it.
 *
 * Rendered by the background-location route in `App.tsx` when a {@link ProfileLink} was
 * followed; a direct visit to `/profile/:rsn` still gets the full page.
 */
export function ProfileDialog() {
  const navigate = useNavigate();
  const { rsn } = useParams<{ rsn?: string }>();
  const close = useCallback(() => navigate(-1), [navigate]);

  return (
    <StoneDialog
      title={rsn ? 'Member profile' : 'Your profile'}
      onClose={close}
      className="if-dialog--profile"
    >
      <ProfilePage onClose={close} />
    </StoneDialog>
  );
}
