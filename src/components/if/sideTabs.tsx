/** Homepage side panel tabs (profile quick view, events, seasonal, feeds). Used by HomeThemePage. */
import { useEffect, useState, type ReactNode } from 'react';

import { SeasonalTile } from '@/components/seasonal/SeasonalTile';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { prefetch, useCached } from '@/lib/panelCache';
import { fetchSeshEvents, type SeshEvent } from '@/lib/seshEvents';
import { EventsCalendarDialog } from './EventsCalendar';
import { useAuth } from '@/contexts/AuthContext';
import { ClanEventsList, RuneProfileFeed } from './Panels';
import { StoneLink } from './Stone';
import { FoldLayoutSwitch } from './FoldLayoutSwitch';
import { ProfileLink } from '@/components/ProfileLink';
import { IngotIcon } from '@/components/IngotIcon';
import { TrophyIcon, XpBarsIcon } from '@/components/StatIcons';
import { formatRelativeTime } from '@/components/ClanActivityFeedShared';
import { pickDefaultAvatar } from '@/lib/defaultAvatars';
import type { FeedItem } from '@/data/homepage.mock';

/**
 * The side panel's tab rail, after the game's inventory tabs.
 *
 * Every tab holds content. No tab is only a door to another page: those pages are
 * already reachable from the header or the menu.
 */

const MAP = '/osrs-assets/map';
const TABS_DIR = '/osrs-assets/tabs';
const OSRS = '/osrs-icons';
const RUNEPROFILE_CLAN_URL = 'https://www.runeprofile.com/clan/Iron%20Forged';

type SideTab = { id: string; label: string; icon: string };

const SIDE_TABS: SideTab[] = [
  { id: 'events', label: 'Clan events', icon: `${MAP}/Quest_start_icon.png` },
  { id: 'profile', label: 'Your profile', icon: `${TABS_DIR}/Stats_icon.png` },
  { id: 'news', label: 'Clan log', icon: `${MAP}/Poll_booth_icon.png` },
  { id: 'seasonal', label: 'Seasonal event', icon: `${TABS_DIR}/Leagues_icon.png` },
];

/* ---- profile quick view ------------------------------------------------ */

type PointRow = { name: string; points: number };
type RankStep = { name: string; minPoints: number };

/** The slice of /clan/profile/:rsn the quick view reads. */
type QuickProfile = {
  member?: { rsn?: string; display_name?: string; rank?: string; is_guest?: boolean };
  wom?: { combatLevel?: number } | null;
  points_source?: 'ironforged' | 'unavailable';
  points?: {
    total: number;
    breakdown: { skills: number; bosses: number; clues: number };
    details?: {
      skills?: Record<string, PointRow>;
      bosses?: Record<string, PointRow>;
      clues?: Record<string, PointRow>;
    };
  };
  rank?: { current: RankStep; next: RankStep | null; pointsToNext: number };
  activity?: QuickActivity;
  ironforged_mirror?: {
    score?: { synced_at: string | null } | null;
    ingots?: { ingots: number; synced_at: string | null } | null;
  } | null;
};

/** Collapses a free-text rank onto the key the rank icons are filed under. */
function rankKey(value: string | undefined | null): string {
  const key = String(value || '')
    .trim()
    .toLowerCase();
  for (const known of ['god', 'myth', 'legend', 'dragon', 'rune', 'adamant', 'mithril', 'iron']) {
    if (key.includes(known)) return known;
  }
  return 'iron';
}

/** The highest-scoring entry's icon, so each row is illustrated by its own best. */
function topIcon(
  rows: Record<string, PointRow> | undefined,
  dir: string,
  fallback: string,
): string {
  const best = Object.entries(rows ?? {}).sort(
    (a, b) => (b[1].points ?? 0) - (a[1].points ?? 0),
  )[0];
  return best ? `${OSRS}/${dir}/${best[0].toLowerCase()}.png` : fallback;
}

const profileKey = (rsn: string | null | undefined) =>
  rsn ? `profile:${rsn.toLowerCase()}` : null;

async function fetchQuickProfile(rsn: string): Promise<QuickProfile> {
  const headers = authHeaders();

  const res = await fetch(`${API_URLS.API}/clan/profile/${encodeURIComponent(rsn)}`, {
    credentials: 'include',
    headers,
  });
  if (!res.ok) throw new Error(`profile ${res.status}`);
  return (await res.json()) as QuickProfile;
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

type QuickActivity = {
  known?: boolean;
  monthlyXp: number;
  xpRequired: number;
  meetsRequirement: boolean;
};

/** The quick view's XP-this-month line. `known: false` means WOM didn't answer, so its 0 XP isn't real. */
export function xpThisMonth(a: QuickActivity): {
  value: string;
  tone: 'good' | 'warn' | undefined;
} {
  if (a.known === false) return { value: '—', tone: undefined };
  if (a.meetsRequirement) return { value: `✓ ${compact.format(a.monthlyXp)}`, tone: 'good' };
  return {
    value: `${compact.format(Math.max(0, a.xpRequired - a.monthlyXp))} to go`,
    tone: 'warn',
  };
}
const num = (n: number | undefined) =>
  typeof n === 'number' ? Math.floor(n).toLocaleString() : '—';

/** One icon + label + value line, the shape the profile page uses. `icon` is an image URL or a drawn icon. */
function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon: string | ReactNode;
  label: string;
  value: string;
  tone?: 'good' | 'warn';
}) {
  return (
    <div className="if-stat">
      {typeof icon === 'string' ? (
        <img
          className="if-ico"
          src={icon}
          alt=""
          width={22}
          height={22}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
          }}
        />
      ) : (
        icon
      )}
      <span className="if-small if-stat__label">{label}</span>
      <span className={`if-stat__value ${tone ? `if-stat__value--${tone}` : ''}`}>{value}</span>
    </div>
  );
}

/** Points toward the next rank: the one number a member actually checks. */
function RankMeter({ total, rank }: { total: number; rank: NonNullable<QuickProfile['rank']> }) {
  if (!rank.next) {
    return <p className="if-small if-pq__note">Top rank. Nothing left to climb.</p>;
  }
  const span = rank.next.minPoints - rank.current.minPoints;
  const pct =
    span > 0 ? Math.max(0, Math.min(100, ((total - rank.current.minPoints) / span) * 100)) : 0;
  return (
    <div className="if-pq__meter">
      <div className="if-pq__meterline">
        <span className="if-small">
          Next: <strong>{rank.next.name}</strong>
        </span>
        <span className="if-pq__togo">{num(rank.pointsToNext)} to go</span>
      </div>
      <span
        className="if-heatbar__track if-pq__track"
        role="progressbar"
        aria-label={`Progress to ${rank.next.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <span className="if-heatbar__fill" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

function ProfileQuickView({
  rsn,
  onSearch,
}: {
  /** Whose profile to show; null means the signed-in member's own. */
  rsn: string | null;
  onSearch: (rsn: string | null) => void;
}) {
  const { user, login } = useAuth();
  const [query, setQuery] = useState('');
  const own = user?.rsn ?? null;
  const target = rsn ?? own;
  const {
    value: profile,
    error,
    loading,
  } = useCached<QuickProfile>(profileKey(target), () => fetchQuickProfile(target as string));

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const next = query.trim();
    onSearch(next || null);
  };

  const box = (
    <form className="if-search" onSubmit={search} role="search">
      <input
        className="if-search__input"
        type="search"
        value={query}
        placeholder="Look up a member"
        aria-label="Look up a member by RSN"
        enterKeyHint="search"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => setQuery(e.target.value)}
      />
      <button type="submit" className="if-search__go" aria-label="Search">
        <img src={`${TABS_DIR}/World_map_icon.png`} alt="" width={20} height={20} />
      </button>
    </form>
  );

  const back = rsn ? (
    <button
      type="button"
      className="if-link if-search__back"
      onClick={() => {
        setQuery('');
        onSearch(null);
      }}
    >
      ‹ Back to your profile
    </button>
  ) : null;

  if (!user) {
    return (
      <>
        {box}
        <p className="if-small" style={{ margin: 0 }}>
          Sign in to see your own rank, ingots and points.
        </p>
        <button type="button" className="if-btn if-btn--primary if-sidebody__go" onClick={login}>
          Sign in with Discord
        </button>
      </>
    );
  }

  if (!target) {
    return (
      <>
        {box}
        <p className="if-small if-pq__note">
          Your Discord isn&rsquo;t linked to an RSN yet. Ask staff in Discord to link it, and your
          rank and points show up here.
        </p>
      </>
    );
  }

  if (loading || error || !profile) {
    return (
      <>
        {box}
        {back}
        <p className="if-small if-pq__note" role="status">
          {error ? `Couldn’t load ${target}. Try again in a moment.` : `Loading ${target}…`}
        </p>
      </>
    );
  }

  const name = profile.member?.display_name || profile.member?.rsn || target;
  // The API answers 200 for any name; a guest is someone it couldn't find on the roster.
  if (profile.member?.is_guest || profile.points_source === 'unavailable') {
    return (
      <>
        {box}
        {back}
        <p className="if-small if-pq__note">
          {rsn
            ? `${name} isn’t on the Iron Forged roster. Check the spelling.`
            : `${name} isn’t on the clan roster yet, so there are no clan points to show. Ask staff if that’s wrong.`}
        </p>
      </>
    );
  }

  const rank = profile.member?.rank || profile.rank?.current?.name || '—';
  const points = profile.points;
  const activity = profile.activity;
  const avatar =
    !rsn && user.avatar
      ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
      : pickDefaultAvatar(profile.member?.rsn ?? target);
  const syncedAt = Date.parse(profile.ironforged_mirror?.score?.synced_at ?? '');

  return (
    <>
      {box}
      {back}

      <div className="if-pq__head">
        <img className="if-pq__avatar" src={avatar} alt="" width={44} height={44} />
        <div className="if-pq__who">
          <span className="if-pq__name">{name}</span>
          <span className="if-small if-pq__rank">
            <img src={`/rank-icons/${rankKey(rank)}.png`} alt="" width={16} height={16} />
            {rank}
            {profile.wom?.combatLevel ? ` · Combat ${profile.wom.combatLevel}` : ''}
          </span>
        </div>
      </div>

      {profile.rank && points ? <RankMeter total={points.total} rank={profile.rank} /> : null}

      <div className="if-stats">
        <Stat icon={<TrophyIcon />} label="Clan points" value={num(points?.total)} />
        <Stat
          // The row's gap already spaces the icon, so drop IngotIcon's own margin.
          icon={<IngotIcon size={22} className="!mr-0" />}
          label="Ingots"
          value={num(profile.ironforged_mirror?.ingots?.ingots)}
        />
        {activity ? (
          <Stat icon={<XpBarsIcon />} label="XP this month" {...xpThisMonth(activity)} />
        ) : null}
      </div>

      <h3 className="if-title if-stats__head">Where the points came from</h3>
      <div className="if-stats">
        <Stat
          icon={topIcon(points?.details?.skills, 'skills', `${OSRS}/skills/smithing.png`)}
          label="Skills"
          value={num(points?.breakdown.skills)}
        />
        <Stat
          icon={topIcon(points?.details?.bosses, 'bosses', `${OSRS}/skills/attack.png`)}
          // The API's "bosses" bucket also holds raids, waves and minigames.
          label="Bosses & raids"
          value={num(points?.breakdown.bosses)}
        />
        <Stat
          icon={topIcon(points?.details?.clues, 'clues', `${OSRS}/clues/master.png`)}
          label="Clues"
          value={num(points?.breakdown.clues)}
        />
      </div>

      {Number.isFinite(syncedAt) ? (
        <p className="if-small if-pq__synced">Points updated {formatRelativeTime(syncedAt)}</p>
      ) : null}
    </>
  );
}

/* ---- the rail ---------------------------------------------------------- */

/**
 * Opens the whole calendar. It reads the same cache entry the events list
 * does, so the dialog is already populated by the time you click it.
 */
function OpenCalendarButton() {
  const [open, setOpen] = useState(false);
  const { value: events } = useCached<SeshEvent[]>('clan-events', fetchSeshEvents);

  return (
    <>
      <button
        type="button"
        className="if-calbtn"
        aria-label="Open the full calendar"
        title="Open the full calendar"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <img src={`${MAP}/Port_task_board_icon.png`} alt="" width={22} height={22} />
      </button>

      {open ? <EventsCalendarDialog events={events ?? []} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function SidePanelTabs({ feed, feedError }: { feed: FeedItem[]; feedError?: boolean }) {
  const { user } = useAuth();
  const [active, setActive] = useState('events');
  // null means the signed-in member's own profile.
  const [profileRsn, setProfileRsn] = useState<string | null>(null);
  const tab = SIDE_TABS.find((t) => t.id === active) ?? SIDE_TABS[0];

  // This rail is always mounted, so it is the right place to warm what the
  // tabs will need. Both the events list and the calendar dialog read the
  // 'clan-events' entry, so one warm-up covers all three surfaces.
  const ownRsn = user?.rsn ?? null;
  useEffect(() => {
    const warm = () => {
      prefetch('clan-events', fetchSeshEvents);
      prefetch(profileKey(ownRsn), () => fetchQuickProfile(ownRsn as string));
    };

    // Idle, so preloading never competes with the first paint.
    const idle = window.requestIdleCallback?.bind(window);
    if (idle) {
      const handle = idle(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(timer);
  }, [ownRsn]);

  return (
    <>
      <div className="if-sidetabs" role="tablist" aria-label="Side panel">
        {SIDE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="if-sidetab"
            aria-selected={t.id === active}
            aria-label={t.label}
            title={t.label}
            onClick={() => setActive(t.id)}
          >
            <img src={t.icon} alt="" width={24} height={24} />
          </button>
        ))}
      </div>

      <div className="if-sidebody" role="tabpanel" aria-label={tab.label}>
        <div className="if-sidebody__head">
          <h2 className="if-title">{tab.label}</h2>
          {tab.id === 'events' ? <OpenCalendarButton /> : null}
          {tab.id === 'profile' ? (
            <ProfileLink
              className="if-calbtn"
              rsn={profileRsn}
              aria-label="Open the full profile"
              title="Open the full profile"
            >
              <img src={`${MAP}/Clan_Hub_icon.png`} alt="" width={22} height={22} />
            </ProfileLink>
          ) : null}
        </div>

        {tab.id === 'events' ? (
          <ClanEventsList />
        ) : tab.id === 'profile' ? (
          <>
            <ProfileQuickView rsn={profileRsn} onSearch={setProfileRsn} />
            <FoldLayoutSwitch onlyOnFoldables />
          </>
        ) : tab.id === 'news' ? (
          <>
            <RuneProfileFeed items={feed} error={feedError} />
            <StoneLink href={RUNEPROFILE_CLAN_URL} className="if-sidebody__go">
              Open clan RuneProfile
            </StoneLink>
          </>
        ) : (
          <SeasonalTile />
        )}
      </div>
    </>
  );
}
