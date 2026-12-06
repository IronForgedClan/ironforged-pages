/**
 * Clan-skills leaderboard — counted XP toward clan 99s (naming-rights race).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProfileLink } from '@/components/ProfileLink';
import { ChevronLeft, ChevronRight, Clock, Loader2, RefreshCw, Trophy } from 'lucide-react';
import { ClanSkillsBrand } from '@/components/ClanSkillsBrand';
import { API_URLS } from '@/lib/api-config';

/** Rows per leaderboard page (keeps the list short — no page scrollbar). */
const PAGE_SIZE = 8;

interface Contributor {
  rsn: string;
  xp: number;
}

interface SkillLeaderRow {
  skill?: string;
  leaders?: Contributor[];
}

interface LeaderboardPayload {
  status: 'ready' | 'warming' | 'computing' | 'unconfigured';
  startAt?: string | null;
  topContributors?: Contributor[];
  skills?: SkillLeaderRow[];
  totalGainedXp?: number;
  frozenSkillCount?: number;
  xpScale?: number;
  future?: boolean;
  error?: string;
}

/**
 * True when the race start is still in the future.
 */
function isRaceNotStarted(data: LeaderboardPayload | null | undefined): boolean {
  if (!data) return false;
  if (data.future) return true;
  if (!data.startAt) return false;
  const ms = Date.parse(data.startAt);
  return Number.isFinite(ms) && ms > Date.now();
}

/**
 * Formats a compact XP number.
 *
 * @param value - XP amount.
 */
function formatXp(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}b`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return Math.floor(value).toLocaleString();
}

/**
 * Builds auth headers for staging/preview (bearer) + cookie sessions.
 */
function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const stagingToken = localStorage.getItem('staging_auth_token');
  if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;
  return headers;
}

/**
 * Aggregates per-skill leaders into an overall ranking (fallback when the
 * published snapshot predates `topContributors`).
 *
 * @param skills - Snapshot skill rows with leaders.
 * @returns Sorted contributors by combined XP.
 */
function contributorsFromSkillLeaders(skills: SkillLeaderRow[] | undefined): Contributor[] {
  const totals = new Map<string, number>();
  for (const skill of skills || []) {
    for (const leader of skill.leaders || []) {
      const rsn = String(leader.rsn || '').trim();
      const xp = Math.max(0, Math.floor(Number(leader.xp) || 0));
      if (!rsn || xp <= 0) continue;
      totals.set(rsn, (totals.get(rsn) || 0) + xp);
    }
  }
  return [...totals.entries()]
    .map(([rsn, xp]) => ({ rsn, xp }))
    .sort((a, b) => b.xp - a.xp || a.rsn.localeCompare(b.rsn));
}

/**
 * Overall contribution leaderboard for clan-skills.
 *
 * @returns Leaderboard page.
 */
export function ClanSkillsLeaderboardPage() {
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`${API_URLS.API}/clan/xp-race`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const payload = (await res.json().catch(() => null)) as LeaderboardPayload | null;
      if (!res.ok) {
        throw new Error(payload?.error || `Failed to load (${res.status})`);
      }
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const leaders = useMemo(() => {
    const fromSnapshot = (data?.topContributors || []).filter(
      (row) => row.rsn && Number(row.xp) > 0,
    );
    if (fromSnapshot.length > 0) return fromSnapshot;
    return contributorsFromSkillLeaders(data?.skills);
  }, [data?.skills, data?.topContributors]);

  const totalPages = Math.max(1, Math.ceil(leaders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageLeaders = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return leaders.slice(start, start + PAGE_SIZE);
  }, [leaders, safePage]);

  useEffect(() => {
    setPage(0);
  }, [data?.topContributors, data?.skills]);

  const totalCounted = useMemo(() => {
    const fromLeaders = leaders.reduce((sum, row) => sum + (Number(row.xp) || 0), 0);
    // Prefer the sum of ranked contributors so % shares add up on this page.
    if (fromLeaders > 0) return fromLeaders;
    return Number(data?.totalGainedXp) || 0;
  }, [data?.totalGainedXp, leaders]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-stone-300">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="text-sm">Loading leaderboard…</p>
      </div>
    );
  }

  if (data?.status === 'unconfigured') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Trophy className="mx-auto mb-3 h-10 w-10 text-amber-500/80" />
        <h1 className="text-2xl font-bold text-amber-200">Leaderboard</h1>
        <p className="mt-2 text-stone-400">
          The race start has not been set yet. Check back once{' '}
          <ClanSkillsBrand className="text-amber-200" /> is configured.
        </p>
      </div>
    );
  }

  if (isRaceNotStarted(data)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Clock className="mx-auto mb-3 h-10 w-10 text-amber-500/80" />
        <h1 className="text-2xl font-bold text-amber-200">Leaderboard</h1>
        <p className="mt-3 text-lg font-medium text-stone-200">
          This event hasn&apos;t started yet
        </p>
        <p className="mt-2 text-stone-400">
          Contribution rankings will appear once <ClanSkillsBrand className="text-amber-200" />{' '}
          begins.
        </p>
        <Link
          to="/clan-skills/skills"
          className="mt-6 inline-block text-sm text-amber-300 hover:underline"
        >
          Back to Skills
        </Link>
      </div>
    );
  }

  if (data?.status === 'warming' || data?.status === 'computing') {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-stone-300">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="text-sm">Warming clan XP cache…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col px-4 py-4 sm:py-5">
      <header className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-amber-200">Leaderboard</h1>
          <p className="mt-0.5 truncate text-xs text-stone-400 sm:whitespace-normal">
            Counted XP toward clan 99s — top names the next{' '}
            <ClanSkillsBrand className="text-amber-200" /> account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-stone-700 px-2 py-1 text-xs text-stone-300 hover:border-amber-600/50 hover:text-amber-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      <div className="forge-panel carved-panel mb-3 grid grid-cols-3 gap-2 px-3 py-2.5 text-xs">
        <div>
          <div className="text-stone-500">Counted XP</div>
          <div className="font-mono text-base text-amber-200 tabular-nums">
            {formatXp(totalCounted)}
          </div>
        </div>
        <div>
          <div className="text-stone-500">Skills at 99</div>
          <div className="font-mono text-base text-amber-200 tabular-nums">
            {data?.frozenSkillCount ?? 0}
          </div>
        </div>
        <div>
          <div className="text-stone-500">Ranked</div>
          <div className="font-mono text-base text-amber-200 tabular-nums">{leaders.length}</div>
        </div>
      </div>

      {error && <p className="mb-2 text-sm text-red-300">{error}</p>}

      {leaders.length === 0 ? (
        <p className="py-8 text-center text-sm text-stone-400">
          No counted XP yet. If Skills already shows progress, hit Refresh.
        </p>
      ) : (
        <>
          <ol className="space-y-1">
            {pageLeaders.map((leader, index) => {
              const rank = safePage * PAGE_SIZE + index + 1;
              const xp = Number(leader.xp) || 0;
              const share = totalCounted > 0 ? Math.round((xp / totalCounted) * 1000) / 10 : 0;
              const isLead = rank === 1;
              return (
                <li
                  key={leader.rsn}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5 ${
                    isLead
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-stone-800/80 bg-black/30'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`w-7 shrink-0 font-mono text-sm tabular-nums ${
                        isLead ? 'text-amber-300' : 'text-stone-500'
                      }`}
                    >
                      {rank}
                    </span>
                    <ProfileLink
                      rsn={leader.rsn}
                      className={`truncate text-sm font-medium hover:text-amber-300 ${
                        isLead ? 'text-amber-100' : 'text-stone-100'
                      }`}
                    >
                      {leader.rsn}
                    </ProfileLink>
                    {isLead ? (
                      <span className="hidden shrink-0 text-[10px] uppercase tracking-wide text-amber-400/90 sm:inline">
                        Lead
                      </span>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-sm text-[#ffe15a] tabular-nums">
                      {xp.toLocaleString()} XP
                    </div>
                    <div className="text-[10px] text-stone-500 tabular-nums">{share}%</div>
                  </div>
                </li>
              );
            })}
          </ol>

          {totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-between gap-3 px-0.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={safePage <= 0}
                className="inline-flex items-center gap-1.5 rounded border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-amber-600/50 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" />
                Prev
              </button>
              <span className="font-mono text-sm text-stone-400 tabular-nums">
                Page {safePage + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={safePage >= totalPages - 1}
                className="inline-flex items-center gap-1.5 rounded border border-stone-700 px-3 py-1.5 text-sm text-stone-300 hover:border-amber-600/50 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default ClanSkillsLeaderboardPage;
