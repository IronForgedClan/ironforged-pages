/**
 * Clan-skills Skills tab — treats the whole clan as one OSRS player.
 * Sums XP gained since race start (capped at 99 per skill), maps to levels via
 * the wiki XP table, and shows an OSRS-style skills grid with leaders.
 */

import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ProfileLink } from '@/components/ProfileLink';
import { Clock, Loader2, Lock, Trophy, X } from 'lucide-react';
import { ClanSkillsBrand } from '@/components/ClanSkillsBrand';
import { useClanSkillsMeta } from '@/hooks/useClanSkillsMeta';
import { API_URLS } from '@/lib/api-config';
import {
  normalizeClanSkillsDisplayName,
  writeCachedClanSkillsDisplayName,
} from '@/lib/clanSkillsDisplayName';
import {
  normalizeClanSkillsModelPath,
  resolveClanSkillsModelUrl,
  writeCachedClanSkillsModelPath,
} from '@/lib/clanSkillsModelUrl';
import { XP_FOR_99 } from '@/lib/osrsExperience';

/** Lazy so a Three.js failure cannot take down the Skills route module. */
const ClanSkillsModelViewer = lazy(() =>
  import('@/components/ClanSkillsModelViewer').then((mod) => ({
    default: mod.ClanSkillsModelViewer,
  })),
);

/** Local boundary so model/WebGL errors leave the rest of Skills usable. */
class ModelViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    // eslint-disable-next-line no-console
    console.error('Clan-skills model viewer failed:', error, info?.componentStack);
  }

  render(): ReactNode {
    if (this.state.failed) {
      return (
        <div className="flex min-h-[280px] items-center justify-center rounded-md border-2 border-[#5c4037] bg-[#14100e] text-xs text-stone-500 sm:min-h-[340px]">
          3D preview unavailable
        </div>
      );
    }
    return this.props.children;
  }
}

const OSRS_ICON_BASE = '/osrs-icons';

/** Local skill icon path for each OSRS skill. */
const SKILL_ICONS: Record<string, string> = {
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

interface SkillLeader {
  rsn: string;
  xp: number;
}

interface ClanSkillRow {
  skill: string;
  xp: number;
  level: number;
  virtualLevel: number;
  progress01: number;
  xpTo99: number;
  frozen?: boolean;
  etaHours: number | null;
  etaLabel: string | null;
  leaders: SkillLeader[];
}

interface XpRaceSyncMeta {
  pass?: number;
  cursor?: number;
  rosterSize?: number;
  syncedThisPass?: number;
  lastTickAt?: string | null;
}

interface XpRacePayload {
  status: 'ready' | 'warming' | 'computing' | 'unconfigured' | 'completed';
  startAt?: string | null;
  /** Set only once every tracked skill is capped. Records when completion was *observed*. */
  endedAt?: string | null;
  computedAt?: string;
  memberCount?: number;
  /** Members with any counted XP. Not `topContributors.length` — that array truncates at 200. */
  contributorCount?: number;
  trackedMembers?: number;
  elapsedHours?: number;
  skills?: ClanSkillRow[];
  topContributors?: SkillLeader[];
  totalLevel?: number;
  virtualTotalLevel?: number;
  totalGainedXp?: number;
  /** Remaining XP to 99 across all skills — not the race cap. */
  xpToMax?: number;
  xpPerHour?: number;
  etaHours?: number | null;
  etaLabel?: string | null;
  xpScale?: number;
  frozenSkillCount?: number;
  xpFor99Scaled?: number;
  displayName?: string;
  display_name?: string;
  modelUrl?: string | null;
  model_url?: string | null;
  hasCustomModel?: boolean;
  stale?: boolean;
  future?: boolean;
  error?: string;
  sync?: XpRaceSyncMeta;
}

/**
 * True when the race start is still in the future.
 *
 * @param data - XP race payload.
 */
function isRaceNotStarted(data: XpRacePayload | null | undefined): boolean {
  if (!data) return false;
  if (data.future) return true;
  if (!data.startAt) return false;
  const ms = Date.parse(data.startAt);
  return Number.isFinite(ms) && ms > Date.now();
}

/**
 * Formats a race start timestamp for display.
 *
 * @param startAt - ISO timestamp.
 */
function formatRaceStart(startAt: string): string {
  const ms = Date.parse(startAt);
  if (!Number.isFinite(ms)) return startAt;
  try {
    return new Date(ms).toLocaleString(undefined, {
      dateStyle: 'full',
      timeStyle: 'short',
    });
  } catch {
    return startAt;
  }
}

/**
 * Elapsed race time as a coarse `6d 5h` label.
 *
 * @param startAt - ISO race start.
 * @param endedAt - ISO completion timestamp.
 * @returns Label, or null when either bound is missing or out of order.
 */
function formatRaceDuration(startAt?: string | null, endedAt?: string | null): string | null {
  const start = Date.parse(startAt || '');
  const end = Date.parse(endedAt || '');
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const totalMinutes = Math.floor((end - start) / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${totalMinutes % 60}m`;
  return `${totalMinutes}m`;
}

/**
 * Formats a compact XP number for headers.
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
 * Compact XP for the live strip (e.g. 55.0M).
 *
 * @param value - XP amount.
 */
function formatXpMillions(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return Math.floor(value).toLocaleString();
}

/**
 * Overall naming-rights leader (snapshot topContributors, or skill-leader fallback).
 *
 * @param payload - XP race snapshot.
 * @returns Top RSN + XP, or null when nobody has counted XP yet.
 */
function namingRightsLeader(payload: XpRacePayload | null): { rsn: string; xp: number } | null {
  const fromSnapshot = (payload?.topContributors || []).filter(
    (row) => row.rsn && Number(row.xp) > 0,
  );
  if (fromSnapshot.length > 0) {
    return { rsn: fromSnapshot[0].rsn, xp: Number(fromSnapshot[0].xp) || 0 };
  }
  const totals = new Map<string, number>();
  for (const skill of payload?.skills || []) {
    for (const leader of skill.leaders || []) {
      const rsn = String(leader.rsn || '').trim();
      const xp = Math.max(0, Math.floor(Number(leader.xp) || 0));
      if (!rsn || xp <= 0) continue;
      totals.set(rsn, (totals.get(rsn) || 0) + xp);
    }
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (ranked.length === 0) return null;
  return { rsn: ranked[0][0], xp: ranked[0][1] };
}

/**
 * Progress bar color by fill amount (OSRS-ish green → amber).
 *
 * @param progress01 - 0–1 fill.
 */
function progressBarColor(progress01: number): string {
  if (progress01 >= 0.85) return 'bg-emerald-500';
  if (progress01 >= 0.5) return 'bg-lime-500';
  if (progress01 >= 0.25) return 'bg-amber-500';
  return 'bg-orange-600';
}

/**
 * Skill tile matching the in-game skills tab layout, forge-themed.
 */
function ClanSkillTile({ row, onClick }: { row: ClanSkillRow; onClick: () => void }) {
  const [imgError, setImgError] = useState(false);
  const displayLevel = row.virtualLevel;
  const baseLevel = Math.min(99, row.virtualLevel);
  const label = row.skill === 'runecrafting' ? 'Runecraft' : row.skill;

  const frozen = Boolean(row.frozen);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`mi-skill-tile group relative flex flex-col rounded-sm border bg-gradient-to-b from-[#2a221c] to-[#1a1512]
                 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]
                 transition hover:from-[#322820] focus:outline-none focus-visible:ring-2
                 focus-visible:ring-amber-500/60 ${
                   frozen
                     ? 'mi-skill-tile--frozen hover:border-emerald-500/70'
                     : 'border-[#6b5344] hover:border-amber-500/70'
                 }`}
      aria-label={`${label}: level ${displayLevel}${frozen ? ' (99 frozen)' : ''}`}
    >
      {frozen ? <Lock className="mi-skill-lock" aria-hidden="true" /> : null}
      <div className="flex items-center justify-between gap-1 pr-3">
        {!imgError ? (
          <img
            src={SKILL_ICONS[row.skill]}
            alt=""
            className="shrink-0 [image-rendering:pixelated]"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="mi-skill-fallback flex shrink-0 items-center justify-center rounded bg-stone-800 text-[10px] uppercase text-stone-400">
            {row.skill.slice(0, 2)}
          </div>
        )}
        <div className="mi-skill-levels shrink-0 font-mono tabular-nums tracking-tight">
          {frozen ? (
            <span className="whitespace-nowrap">
              99 <span aria-hidden="true">✓</span>
            </span>
          ) : (
            <span className="whitespace-nowrap text-[#ffe15a]">
              {displayLevel}
              <span className="text-[#c4a35a]">/</span>
              {baseLevel}
            </span>
          )}
        </div>
      </div>
      <div className="mi-skill-bar w-full overflow-hidden rounded-sm bg-black/50">
        <div
          className={`h-full transition-all ${
            frozen ? 'bg-[#5ec269]' : progressBarColor(row.progress01)
          }`}
          style={{ width: `${frozen ? 100 : Math.round(row.progress01 * 100)}%` }}
        />
      </div>
    </button>
  );
}

/**
 * Leaders modal for a single skill — portaled to body so outlet transforms
 * cannot trap `position: fixed`.
 */
function SkillLeadersModal({ row, onClose }: { row: ClanSkillRow; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const label = row.skill === 'runecrafting' ? 'Runecraft' : row.skill;
  const title = label.charAt(0).toUpperCase() + label.slice(1);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} XP leaders`}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="ui-modal-panel max-w-lg rounded-xl border border-[#6b5344] bg-[#1a1512] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-800 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <img src={SKILL_ICONS[row.skill]} alt="" className="h-8 w-8" />
            <div>
              <h2 className="text-lg font-semibold text-amber-300">{title}</h2>
              <p className="text-xs text-stone-400">
                Clan XP {formatXp(row.xp)} · Level {row.virtualLevel}
                {row.frozen ? ' · Frozen at 99' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-full border border-stone-700 bg-black/40 p-1.5 text-stone-300 hover:bg-stone-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="ui-modal-body px-3 py-3">
          {row.leaders.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-400">
              No counted XP in this skill since the race started.
            </p>
          ) : (
            <ol className="space-y-1">
              {row.leaders.map((leader, index) => (
                <li
                  key={leader.rsn}
                  className="flex items-center justify-between gap-3 rounded-lg border border-stone-800/80 bg-black/30 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-6 shrink-0 font-mono text-xs text-stone-500 tabular-nums">
                      {index + 1}
                    </span>
                    <ProfileLink
                      rsn={leader.rsn}
                      className="truncate font-medium text-stone-100 hover:text-amber-300"
                      onClick={onClose}
                    >
                      {leader.rsn}
                    </ProfileLink>
                  </div>
                  <span className="shrink-0 font-mono text-sm text-[#ffe15a] tabular-nums">
                    {leader.xp.toLocaleString()} XP
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Clan-skills Skills page (visibility-gated).
 */
export function ClanSkillsPage() {
  const { displayName, modelUrl: metaModelUrl } = useClanSkillsMeta();
  const [data, setData] = useState<XpRacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSkill, setSelectedSkill] = useState<ClanSkillRow | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const headers: Record<string, string> = {};
      const stagingToken = localStorage.getItem('staging_auth_token');
      if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;

      const res = await fetch(`${API_URLS.API}/clan/xp-race`, {
        credentials: 'include',
        headers,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || `Failed to load (${res.status})`);
      }
      const payload = (await res.json()) as XpRacePayload;
      setData(payload);
      if (payload?.displayName || payload?.display_name) {
        writeCachedClanSkillsDisplayName(
          normalizeClanSkillsDisplayName(payload.displayName ?? payload.display_name),
        );
      }
      if ('modelUrl' in (payload || {}) || 'model_url' in (payload || {})) {
        writeCachedClanSkillsModelPath(
          normalizeClanSkillsModelPath(payload.modelUrl ?? payload.model_url),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to load “${displayName}”`);
    } finally {
      setLoading(false);
    }
  }, [displayName]);

  const modelUrl = useMemo(() => {
    if (data && ('modelUrl' in data || 'model_url' in data)) {
      return resolveClanSkillsModelUrl(
        normalizeClanSkillsModelPath(data.modelUrl ?? data.model_url),
        API_URLS.API,
      );
    }
    return metaModelUrl;
  }, [data, metaModelUrl]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (data?.status !== 'warming' && data?.status !== 'computing') return undefined;
    const id = window.setInterval(() => {
      void load();
    }, 15000);
    return () => window.clearInterval(id);
  }, [data?.status, load]);

  const refreshedLabel = useMemo(() => {
    if (!data?.computedAt) return null;
    try {
      return new Date(data.computedAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return data.computedAt;
    }
  }, [data?.computedAt]);

  const raceDay = useMemo(() => {
    const hours = Number(data?.elapsedHours) || 0;
    return Math.max(1, Math.floor(hours / 24) + 1);
  }, [data?.elapsedHours]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-stone-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-400" />
        Loading <ClanSkillsBrand />…
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-red-300">{error}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="mt-4 rounded-lg border border-stone-700 px-4 py-2 text-sm text-stone-200 hover:bg-stone-800"
        >
          Retry
        </button>
      </div>
    );
  }

  if (data?.status === 'unconfigured') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Trophy className="mx-auto mb-3 h-10 w-10 text-amber-500/80" />
        <h1 className="text-2xl text-amber-200">
          <ClanSkillsBrand className="text-amber-200" />
        </h1>
        <p className="mt-2 text-stone-400">
          The race start time has not been set yet. An admiral can set it under Configuration.
        </p>
      </div>
    );
  }

  if (isRaceNotStarted(data)) {
    const startLabel = data?.startAt ? formatRaceStart(data.startAt) : null;
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Clock className="mx-auto mb-3 h-10 w-10 text-amber-500/80" />
        <h1 className="text-2xl text-amber-200">
          <ClanSkillsBrand className="text-amber-200" />
        </h1>
        <p className="mt-3 text-lg font-medium text-stone-200">
          This event hasn&apos;t started yet
        </p>
        <p className="mt-2 text-stone-400">
          XP tracking begins at the configured race start
          {startLabel ? (
            <>
              : <span className="font-medium text-amber-200/90">{startLabel}</span>
            </>
          ) : (
            '.'
          )}
        </p>
        <p className="mt-4 text-xs text-stone-500">
          Skills and the leaderboard will populate once the race is underway.
        </p>
        <Link
          to="/clan-skills/how-to-participate"
          className="mt-6 inline-block text-sm text-amber-300 hover:underline"
        >
          How to Participate
        </Link>
      </div>
    );
  }

  if (data?.status === 'warming' || data?.status === 'computing') {
    const sync = data.sync;
    const rosterSize = sync?.rosterSize || 0;
    const cursor = sync?.cursor || 0;
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-stone-300">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="text-sm">Warming clan XP cache…</p>
        <p className="max-w-md text-center text-xs text-stone-500">
          A background job pulls the full clan from Wise Old Man into cache. This page only reads
          that snapshot — hit Configuration → Sync now on staging, or wait for the next cron tick in
          production.
          {rosterSize > 0 ? ` Roster known: ${rosterSize} (cursor ${cursor}).` : ''}
        </p>
      </div>
    );
  }

  if (data?.status === 'completed') {
    const finalSkills = data.skills || [];
    const trackedCount = finalSkills.length || 24;
    const completeCount = data.frozenSkillCount ?? finalSkills.filter((row) => row.frozen).length;
    const duration = formatRaceDuration(data.startAt, data.endedAt);
    return (
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
        <header className="mb-5 text-center">
          <Trophy className="mx-auto mb-2 h-9 w-9 text-amber-400" />
          <h1 className="text-3xl tracking-tight text-amber-200 sm:text-4xl">
            <ClanSkillsBrand className="text-amber-200" />
          </h1>
          <p className="mt-1 text-sm text-stone-400">
            Race complete — every tracked skill reached 99.
          </p>
        </header>

        <div
          className="rounded-md border-2 border-[#5c4037] bg-[#14100e] p-2 shadow-[inset_0_0_40px_rgba(0,0,0,0.45)] sm:p-3"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at top, rgba(80,55,35,0.35), transparent 55%), linear-gradient(#1c1612, #0f0c0b)',
          }}
        >
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 md:grid-cols-6">
            {finalSkills.map((row) => (
              <ClanSkillTile key={row.skill} row={row} onClick={() => setSelectedSkill(row)} />
            ))}
          </div>
          <div className="mi-total-level mt-2 flex items-center justify-center rounded-sm border border-[#3d2e24] bg-black/70">
            <span className="font-mono font-semibold text-[#ffe15a] tabular-nums">
              Total level: {data.totalLevel ?? 0}
            </span>
          </div>
        </div>

        <dl className="mi-live-strip mt-3 md:mt-4" data-testid="race-complete-stats">
          <div>
            <dt>Counted XP</dt>
            <dd>{formatXpMillions(data.totalGainedXp ?? 0)}</dd>
          </div>
          <div>
            <dt>Skills complete</dt>
            <dd>
              {completeCount} <small>/ {trackedCount}</small>
            </dd>
          </div>
          <div>
            <dt>Contributors</dt>
            <dd>
              {data.contributorCount ?? 0} <small>/ {data.memberCount ?? 0}</small>
            </dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{duration ?? '—'}</dd>
          </div>
        </dl>

        <div className="mt-3 space-y-1 text-center text-xs text-stone-500">
          {data.startAt ? <p>Started {formatRaceStart(data.startAt)}</p> : null}
          {data.endedAt ? <p>Race ended {formatRaceStart(data.endedAt)}</p> : null}
          <p>
            The end time is when completion was recorded by the tracker, not the exact moment the
            final XP was earned.
          </p>
          <p>Click a skill for its counted XP leaders.</p>
        </div>

        {selectedSkill && (
          <SkillLeadersModal row={selectedSkill} onClose={() => setSelectedSkill(null)} />
        )}
      </div>
    );
  }

  const skills = data?.skills || [];
  const skillCount = skills.length || 24;
  const xpCap = data?.xpFor99Scaled ?? XP_FOR_99;
  const pooled = data?.totalGainedXp ?? 0;
  // Full 99-in-every-skill target. `xpToMax` is remaining XP, so it must not
  // be used as the denominator (that showed ~312.6M after 187k gained).
  const xpMax = xpCap * skillCount;
  const frozenCount = data?.frozenSkillCount ?? skills.filter((row) => row.frozen).length;
  const namingLead = namingRightsLeader(data);

  return (
    <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
      <header className="mb-5 text-center">
        <h1 className="text-3xl tracking-tight text-amber-200 sm:text-4xl">
          <ClanSkillsBrand className="text-amber-200" />
        </h1>
        <p className="mt-1 text-sm text-stone-400">
          Clan race to max one account — XP toward 99 in every skill since race start
          {data?.xpScale != null && data.xpScale !== 1 ? ` at ${data.xpScale}× XP per level` : ''}.
          XP past 99 does not count.
        </p>
      </header>

      <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-4">
        <ModelViewerBoundary>
          <Suspense
            fallback={
              <div className="flex min-h-[280px] items-center justify-center rounded-md border-2 border-[#5c4037] bg-[#14100e] sm:min-h-[340px]">
                <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
              </div>
            }
          >
            <ClanSkillsModelViewer modelUrl={modelUrl} />
          </Suspense>
        </ModelViewerBoundary>

        <div
          className="flex h-full flex-col rounded-md border-2 border-[#5c4037] bg-[#14100e] p-2 shadow-[inset_0_0_40px_rgba(0,0,0,0.45)] sm:p-3"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at top, rgba(80,55,35,0.35), transparent 55%), linear-gradient(#1c1612, #0f0c0b)',
          }}
        >
          <div className="grid flex-1 grid-cols-3 content-start gap-1.5 sm:gap-2">
            {skills.map((row) => (
              <ClanSkillTile key={row.skill} row={row} onClick={() => setSelectedSkill(row)} />
            ))}
          </div>
          <div className="mi-total-level mt-2 flex items-center justify-center rounded-sm border border-[#3d2e24] bg-black/70">
            <span className="font-mono font-semibold text-[#ffe15a] tabular-nums">
              Total level: {data?.totalLevel ?? 0}
              {data?.virtualTotalLevel != null && data.virtualTotalLevel !== data.totalLevel ? (
                <span className="ml-2 text-sm font-normal text-[#c4a35a]">
                  (virtual {data.virtualTotalLevel})
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </div>

      <dl className="mi-live-strip mt-3 md:mt-4">
        <div>
          <dt>Counted XP pooled</dt>
          <dd>
            {formatXpMillions(pooled)} <small>/ {formatXpMillions(xpMax)}</small>
          </dd>
        </div>
        <div>
          <dt>Skills frozen</dt>
          <dd>
            {frozenCount} <small>/ {skillCount}</small>
          </dd>
        </div>
        <div>
          <dt>Race day</dt>
          <dd>
            {data?.startAt ? (
              <>
                {raceDay} <small>elapsed</small>
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div>
          <dt className="mi-live-pulse">Naming rights</dt>
          <dd
            className="mi-live-leader"
            title={namingLead ? `${namingLead.rsn} (${formatXp(namingLead.xp)} XP)` : undefined}
          >
            {namingLead ? (
              <>
                <span className="truncate">{namingLead.rsn}</span>
                <small className="ml-1.5 shrink-0">({formatXp(namingLead.xp)})</small>
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>

      {(refreshedLabel || error) && (
        <div className="mt-2 space-y-1 text-center text-xs text-stone-500">
          {refreshedLabel ? (
            <p>
              Last aggregate {refreshedLabel}
              {data?.stale ? ' (refreshing…)' : ''}
            </p>
          ) : null}
          {error ? <p className="text-red-300">{error}</p> : null}
        </div>
      )}

      <p className="mt-3 text-center text-xs text-stone-500">
        Click a skill for counted XP leaders. Skills at 99 freeze — further XP is not tracked. See
        Leaderboard for naming-rights standings.
      </p>

      {selectedSkill && (
        <SkillLeadersModal row={selectedSkill} onClose={() => setSelectedSkill(null)} />
      )}
    </div>
  );
}
