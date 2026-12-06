/**
 * /staff/events/weekly-recap: events team, brigadier and up (staff.events.weekly-recap).
 *
 * Pulls the clan's Boss of the Week / Skill of the Week competitions that finished within the last
 * seven days directly from the public Wise Old Man API, and renders a ready-to-copy Discord message
 * for each — a medal/rank leaderboard of the top 10 gainers. Staff paste this into the clan Discord
 * to announce winners.
 */

import { Check, Coins, Copy, Loader2, RefreshCw, Swords, Trophy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS, IRONFORGED_WOM_GROUP_ID } from '@/lib/api-config';
import { normalizeRsnKey } from '@/lib/seasonalEventUtils';
import { jsonAuthHeaders } from '@/lib/apiClient';

/** Wise Old Man v2 API base. */
const WOM_API_BASE = 'https://api.wiseoldman.net/v2';
/** Public WOM group page, linked so staff can verify numbers at the source. */
const WOM_GROUP_LINK = `https://wiseoldman.net/groups/${IRONFORGED_WOM_GROUP_ID}`;
/** Base URL for WOM's metric icons (skill/boss art), suffixed with `<metric>.png`. */
const WOM_METRIC_ICON_BASE =
  'https://raw.githubusercontent.com/wise-old-man/wise-old-man/master/app/public/img/metrics';
/** How far back (in days) a finished competition can be and still count as "this week". */
const RECAP_WINDOW_DAYS = 7;
/** Number of leaderboard places included in the copyable message. */
const RECAP_PLACES = 10;
/** Medal emoji for the top three places, indexed by zero-based position. */
const MEDALS = ['🥇', '🥈', '🥉'];

/** The two competition types this tool recaps. */
type CompetitionKind = 'BOTW' | 'SOTW';

/** A WOM competition (list entry + hydrated detail form). */
interface WOMCompetition {
  id: number;
  title: string;
  metric: string;
  startsAt: string;
  endsAt: string;
  participantCount?: number;
  participations?: WOMCompetitionParticipation[];
}

/** One player's participation/progress within a competition. */
interface WOMCompetitionParticipation {
  player?: {
    displayName?: string;
    username?: string;
  };
  progress?: {
    gained?: number;
  };
  score?: number;
}

/** One leaderboard place: the WOM display name (RSN) and the gained score. */
interface LeaderboardRow {
  rsn: string;
  score: number;
}

/** A finished competition with its top-N leaderboard rows (message is built later, once
 * RSN->Discord identities are resolved). */
interface RecapEntry {
  competition: WOMCompetition;
  kind: CompetitionKind;
  rows: LeaderboardRow[];
}

/** Discord identity resolved for a normalized RSN key. */
interface ResolvedDiscordIdentity {
  discord_id: string | null;
  username: string | null;
  global_name: string | null;
  display_name: string | null;
}

/** Map of normalized-RSN -> resolved Discord identity, as returned by the API. */
type DiscordIdentityMap = Record<string, ResolvedDiscordIdentity>;

/**
 * Detects whether a competition title is BOTW/SOTW and returns the matching kind.
 *
 * @param title - Raw competition title from WOM.
 * @returns Competition kind when matched, otherwise null.
 */
function getCompetitionKindFromTitle(title: string): CompetitionKind | null {
  const normalized = title.trim().toUpperCase();
  if (/\bBOTW\b/.test(normalized) || normalized.includes('BOSS OF THE WEEK')) {
    return 'BOTW';
  }
  if (/\bSOTW\b/.test(normalized) || normalized.includes('SKILL OF THE WEEK')) {
    return 'SOTW';
  }
  return null;
}

/**
 * Checks whether a competition has already ended and did so within the recap window.
 *
 * @param endsAt - ISO end date of the competition.
 * @param windowDays - How many days back still counts as "recent".
 * @returns True when the competition ended in the last `windowDays` days.
 */
function endedWithinWindow(endsAt: string, windowDays: number): boolean {
  const endMs = new Date(endsAt).getTime();
  if (!Number.isFinite(endMs)) {
    return false;
  }
  const nowMs = Date.now();
  const windowMs = windowDays * 24 * 60 * 60 * 1000;
  return endMs <= nowMs && endMs >= nowMs - windowMs;
}

/**
 * Formats a WOM metric key into human-friendly text (e.g. `nex` -> `Nex`, `blast_furnace` ->
 * `Blast Furnace`).
 *
 * @param metric - WOM metric key.
 * @returns Readable metric label.
 */
function formatMetric(metric: string): string {
  return metric
    .split('_')
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(' ');
}

/**
 * Builds a WOM-hosted metric icon URL.
 *
 * @param metric - WOM metric key.
 * @returns Fully qualified icon URL.
 */
function getWomMetricIconUrl(metric: string): string {
  return `${WOM_METRIC_ICON_BASE}/${metric}.png`;
}

/**
 * Picks the best available numeric score (gained XP/KC) from a competition participation.
 *
 * @param participation - WOM participation object.
 * @returns Numeric gained amount when available, otherwise null.
 */
function getParticipationScore(participation: WOMCompetitionParticipation): number | null {
  if (typeof participation.progress?.gained === 'number') {
    return participation.progress.gained;
  }
  if (typeof participation.score === 'number') {
    return participation.score;
  }
  return null;
}

/**
 * Returns the ordinal suffix for a positive integer (1 -> "st", 2 -> "nd", 4 -> "th", 11 -> "th").
 *
 * @param value - Positive integer.
 * @returns The two-letter ordinal suffix.
 */
function getOrdinalSuffix(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return 'th';
  }
  switch (value % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

/**
 * Renders a leaderboard place label: medals for the top three, ordinals below that.
 *
 * @param position - One-based leaderboard position.
 * @returns A medal emoji (positions 1–3) or an ordinal like `4th`.
 */
function formatPlace(position: number): string {
  if (position <= MEDALS.length) {
    return MEDALS[position - 1];
  }
  return `${position}${getOrdinalSuffix(position)}`;
}

/**
 * Formats a gained score for the recap line. SOTW is XP shown in thousands (`7242k xp`, matching
 * the announcement style); BOTW is a raw kill count (`412 kc`).
 *
 * @param kind - Competition kind.
 * @param score - Gained XP (SOTW) or gained KC (BOTW).
 * @returns Formatted score with its unit.
 */
function formatScore(kind: CompetitionKind, score: number): string {
  if (kind === 'SOTW') {
    return `${Math.round(score / 1000)}k xp`;
  }
  return `${score.toLocaleString('en-US')} kc`;
}

/**
 * Extracts the top-N leaderboard rows (by gained score, descending) from a competition.
 *
 * @param competition - Hydrated competition with participations.
 * @returns Up to {@link RECAP_PLACES} rows with a positive gained score.
 */
function extractLeaderboardRows(competition: WOMCompetition): LeaderboardRow[] {
  return (competition.participations ?? [])
    .map((entry) => ({
      rsn: entry.player?.displayName || entry.player?.username || 'Unknown',
      score: getParticipationScore(entry),
    }))
    .filter((row): row is LeaderboardRow => row.score !== null && row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, RECAP_PLACES);
}

/**
 * Resolves the display handle for a leaderboard row: the member's true Discord username when we
 * could map their RSN, otherwise the RSN itself (graceful fallback when unmapped/lookup failed).
 *
 * @param rsn - The WOM RSN/display name.
 * @param identities - Resolved RSN->Discord identity map (may be empty).
 * @returns The Discord username/global name when known, else the original RSN.
 */
function resolveHandle(rsn: string, identities: DiscordIdentityMap): string {
  const identity = identities[normalizeRsnKey(rsn)];
  return identity?.username || identity?.global_name || rsn;
}

/**
 * Builds the copyable Discord recap message: one ranked line per top gainer, with `@` prefixed to
 * the member's Discord username (falling back to RSN when unmapped).
 *
 * @param entry - The competition recap entry (rows + kind).
 * @param identities - Resolved RSN->Discord identity map.
 * @returns The multi-line message string.
 */
function buildRecapMessage(entry: RecapEntry, identities: DiscordIdentityMap): string {
  return entry.rows
    .map(
      (row, index) =>
        `${formatPlace(index + 1)} - @${resolveHandle(row.rsn, identities)} - ${formatScore(
          entry.kind,
          row.score,
        )}`,
    )
    .join('\n');
}

/** Ingot payout tiers by finishing place: 1st→100k, 2nd→50k, 3rd→25k, 4th–10th→10k. */
const INGOT_TIER_AMOUNTS = [100_000, 50_000, 25_000, 10_000] as const;

/**
 * Returns the ingot payout for a one-based finishing place.
 *
 * @param place - One-based leaderboard place.
 * @returns Ingot amount for that place (0 when outside the paid places).
 */
function ingotsForPlace(place: number): number {
  if (place === 1) return 100_000;
  if (place === 2) return 50_000;
  if (place === 3) return 25_000;
  if (place >= 4 && place <= RECAP_PLACES) return 10_000;
  return 0;
}

/**
 * Builds the copyable ingot-payout slash command(s) for a competition, mirroring the events-team
 * `/add_remove_ingots` format. Winners are grouped by payout tier (1st: 100k, 2nd: 50k, 3rd: 25k,
 * 4th–10th: 10k), producing one command line per non-empty tier. Uses RSNs (the in-game names the
 * ingot bot tracks), not Discord handles. The `reason` is simply the competition kind (`BOTW` or
 * `SOTW`).
 *
 * @param entry - The competition recap entry (leaderboard rows + kind).
 * @returns One `/add_remove_ingots` line per payout tier, newline-joined ('' when there are no rows).
 */
function buildIngotsCommand(entry: RecapEntry): string {
  const playersByAmount = new Map<number, string[]>();
  entry.rows.forEach((row, index) => {
    const amount = ingotsForPlace(index + 1);
    if (amount <= 0) return;
    const rsn = row.rsn.trim();
    if (!rsn) return;
    const list = playersByAmount.get(amount) ?? [];
    list.push(rsn);
    playersByAmount.set(amount, list);
  });

  const lines: string[] = [];
  for (const amount of INGOT_TIER_AMOUNTS) {
    const players = playersByAmount.get(amount);
    if (!players || players.length === 0) continue;
    lines.push(
      `/add_remove_ingots players: ${players.join(', ')} ingots:${amount.toLocaleString(
        'en-US',
      )} reason:${entry.kind}`,
    );
  }
  return lines.join('\n');
}

/**
 * Formats an ISO date into a short local date (no time) for the "ended" label.
 *
 * @param isoDate - ISO date string.
 * @returns Formatted date, or `Unknown` when unparseable.
 */
function formatEndedDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (!Number.isFinite(parsed.getTime())) {
    return 'Unknown';
  }
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

/**
 * Fetches the group's competitions and returns BOTW/SOTW that finished within the recap window,
 * hydrated with participations and reduced to top-N leaderboard rows (newest first).
 *
 * @param signal - Optional abort signal for cancellation.
 * @returns Recap entries for recently finished competitions.
 * @throws Error when the WOM list request fails.
 */
async function fetchRecentRecaps(signal?: AbortSignal): Promise<RecapEntry[]> {
  const listResponse = await fetch(
    `${WOM_API_BASE}/groups/${IRONFORGED_WOM_GROUP_ID}/competitions?limit=100`,
    { signal },
  );
  if (!listResponse.ok) {
    throw new Error(`Unable to load competitions (${listResponse.status})`);
  }

  const competitions = (await listResponse.json()) as WOMCompetition[];
  const finished = competitions
    .filter((competition) => getCompetitionKindFromTitle(competition.title))
    .filter((competition) => endedWithinWindow(competition.endsAt, RECAP_WINDOW_DAYS))
    .sort((a, b) => new Date(b.endsAt).getTime() - new Date(a.endsAt).getTime());

  // Hydrate each finished competition with its full participation list (the list endpoint omits it).
  const detailed = await Promise.all(
    finished.map(async (competition) => {
      const detailsResponse = await fetch(`${WOM_API_BASE}/competitions/${competition.id}`, {
        signal,
      });
      if (!detailsResponse.ok) {
        return competition;
      }
      return (await detailsResponse.json()) as WOMCompetition;
    }),
  );

  const entries: RecapEntry[] = [];
  for (const competition of detailed) {
    const kind = getCompetitionKindFromTitle(competition.title);
    if (!kind) {
      continue;
    }
    entries.push({ competition, kind, rows: extractLeaderboardRows(competition) });
  }
  return entries;
}

/**
 * Resolves a batch of RSNs to their Discord identities via the gateway. Failures are non-fatal —
 * an empty map is returned so the recap still renders with RSN fallbacks.
 *
 * @param rsns - Unique RSNs to resolve.
 * @param signal - Optional abort signal for cancellation.
 * @returns Normalized-RSN -> Discord identity map (empty on any error).
 */
async function resolveDiscordIdentities(
  rsns: string[],
  signal?: AbortSignal,
): Promise<DiscordIdentityMap> {
  if (rsns.length === 0) {
    return {};
  }
  const headers = jsonAuthHeaders();
  try {
    const response = await fetch(`${API_URLS.API}/clan/resolve-rsns`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ rsns }),
      signal,
    });
    if (!response.ok) {
      return {};
    }
    const data = (await response.json()) as { map?: DiscordIdentityMap };
    return data.map ?? {};
  } catch {
    return {};
  }
}

/** Props for {@link RecapCard}. */
interface RecapCardProps {
  entry: RecapEntry;
  message: string;
}

/**
 * Renders one finished competition with its copyable recap message.
 *
 * @param props - The recap entry and its prebuilt copyable message.
 * @returns A card showing competition metadata, a message preview, and a copy button.
 */
function RecapCard({ entry, message }: RecapCardProps) {
  const { competition, kind } = entry;
  const placeCount = entry.rows.length;
  const [copied, setCopied] = useState(false);
  const [ingotsCopied, setIngotsCopied] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);

  // Ingot payout command(s) don't depend on Discord identities (they use RSNs), so build here.
  const ingotsCommand = useMemo(() => buildIngotsCommand(entry), [entry]);

  const handleCopy = useCallback(async () => {
    if (!message) {
      return;
    }
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked by permissions/context; the preview stays selectable as a fallback.
    }
  }, [message]);

  const handleCopyIngots = useCallback(async () => {
    if (!ingotsCommand) {
      return;
    }
    try {
      await navigator.clipboard.writeText(ingotsCommand);
      setIngotsCopied(true);
      window.setTimeout(() => setIngotsCopied(false), 2000);
    } catch {
      // Clipboard can be blocked by permissions/context; the preview stays selectable as a fallback.
    }
  }, [ingotsCommand]);

  const fallbackIcon =
    kind === 'BOTW' ? (
      <Swords className="h-5 w-5 text-[#e8a060]" />
    ) : (
      <Trophy className="h-5 w-5 text-[#e8a060]" />
    );

  return (
    <StaffSheet
      title={competition.title}
      description={`${kind} · ${formatMetric(competition.metric)} · Ended ${formatEndedDate(competition.endsAt)}`}
      actions={
        <span className="flex h-7 w-7 items-center justify-center overflow-hidden border border-[#5c4037] bg-[#0e0c0a]">
          {iconFailed ? (
            fallbackIcon
          ) : (
            <img
              src={getWomMetricIconUrl(competition.metric)}
              alt={`${formatMetric(competition.metric)} icon`}
              className="h-5 w-5 object-contain"
              loading="lazy"
              onError={() => setIconFailed(true)}
            />
          )}
        </span>
      }
    >
      <div className="space-y-3">
        {placeCount === 0 ? (
          <p className="text-sm text-[#b9a89a]">
            No participants with recorded gains for this competition.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Announcement
              </p>
              <pre className="staff-mono max-h-80 overflow-auto whitespace-pre-wrap border border-[#3a2a22] bg-[#0e0c0a] p-3 text-sm text-[#f3e8df]">
                {message}
              </pre>
              <StaffButton variant="primary" onClick={() => void handleCopy()} className="w-full">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied!' : 'Copy message'}
              </StaffButton>
            </div>

            {ingotsCommand && (
              <div className="space-y-2">
                <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                  Ingot payout (1st: 100k · 2nd: 50k · 3rd: 25k · 4th–10th: 10k)
                </p>
                <pre className="staff-mono max-h-80 overflow-auto whitespace-pre-wrap border border-[#3a2a22] bg-[#0e0c0a] p-3 text-sm text-[#f3e8df]">
                  {ingotsCommand}
                </pre>
                <StaffButton
                  variant="secondary"
                  onClick={() => void handleCopyIngots()}
                  className="w-full"
                >
                  {ingotsCopied ? <Check className="h-4 w-4" /> : <Coins className="h-4 w-4" />}
                  {ingotsCopied ? 'Copied!' : 'Copy ingots command'}
                </StaffButton>
              </div>
            )}
          </>
        )}
      </div>
    </StaffSheet>
  );
}

/**
 * Weekly BOTW/SOTW recap page for the events team.
 *
 * @returns The recap tool with a copyable message per recently finished competition.
 */
export function StaffWeeklyRecapPage() {
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [entries, setEntries] = useState<RecapEntry[]>([]);
  const [identities, setIdentities] = useState<DiscordIdentityMap>({});
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const abortController = new AbortController();

    async function load(): Promise<void> {
      setLoading(true);
      setErrorMessage(null);
      try {
        const fetched = await fetchRecentRecaps(abortController.signal);
        setEntries(fetched);
        // Resolve RSNs -> Discord usernames in one batched call. Non-fatal: on failure the
        // recap still renders with RSN fallbacks.
        const uniqueRsns = Array.from(
          new Set(fetched.flatMap((entry) => entry.rows.map((row) => row.rsn))),
        );
        const resolved = await resolveDiscordIdentities(uniqueRsns, abortController.signal);
        setIdentities(resolved);
      } catch (error) {
        if ((error as Error)?.name === 'AbortError') {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : 'Failed to load WOM competitions.',
        );
      } finally {
        setLoading(false);
      }
    }

    void load();
    return () => abortController.abort();
  }, [reloadToken]);

  // Precompute each competition's copyable message once identities (or their fallbacks) are known.
  const messages = useMemo(
    () => entries.map((entry) => buildRecapMessage(entry, identities)),
    [entries, identities],
  );

  const hasEntries = entries.length > 0;
  const headerSubtitle = useMemo(
    () => `Boss/Skill of the Week competitions that ended in the last ${RECAP_WINDOW_DAYS} days.`,
    [],
  );

  return (
    <div className={staffSurface.page}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={staffSurface.mono}>{headerSubtitle}</p>
        <div className="flex flex-wrap gap-2">
          <StaffButton
            variant="secondary"
            onClick={() => setReloadToken((token) => token + 1)}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </StaffButton>
        </div>
      </div>

      {loading && !hasEntries ? (
        <StaffSheet>
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-[#e8a060]" />
            <span className="ml-3 text-sm text-[#b9a89a]">Loading recent competitions…</span>
          </div>
        </StaffSheet>
      ) : errorMessage ? (
        <div className="border border-[#f07178] bg-[#f07178]/10 px-4 py-3 text-sm text-[#f07178]">
          {errorMessage}. You can verify competitions directly on{' '}
          <a
            className="underline text-[#e8a060]"
            href={WOM_GROUP_LINK}
            target="_blank"
            rel="noopener noreferrer"
          >
            Wise Old Man
          </a>
          .
        </div>
      ) : !hasEntries ? (
        <StaffSheet>
          <p className="text-sm text-[#b9a89a]">
            No BOTW or SOTW competitions have finished in the last {RECAP_WINDOW_DAYS} days.
          </p>
        </StaffSheet>
      ) : (
        entries.map((entry, index) => (
          <RecapCard key={entry.competition.id} entry={entry} message={messages[index]} />
        ))
      )}
    </div>
  );
}
