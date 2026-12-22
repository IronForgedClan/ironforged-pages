/**
 * Seasonal Teams (route /seasonal-teams, shown while the event is visible). Your own team leads as a
 * large roster with you marked; every other team sits beside it as a compact row. Names only: no
 * team's progress appears here (GET /clan/seasonal-event/delve/teams, the roster the plugin syncs).
 */
import { StonePanel } from '@/components/if/Stone';
import { SeasonalFrame } from '@/components/seasonal/SeasonalFrame';
import { useAuth } from '@/contexts/AuthContext';
import { fetchDelveTeams, type DelveTeam } from '@/lib/delve';
import { useCached } from '@/lib/panelCache';
import { normalizeRsnKey } from '@/lib/seasonalEventUtils';

const MUTED = { color: 'var(--if-text-muted)' } as const;
const UI = { fontFamily: 'var(--if-font-ui)' } as const;
const FALLBACK = '#e8a060';

const teamName = (t: DelveTeam) => t.name ?? `Team ${t.slot}`;
const colorOf = (t: DelveTeam) => t.color ?? FALLBACK;
const players = (n: number) => `${n} ${n === 1 ? 'player' : 'players'}`;

/** Small uppercase label above a section. */
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm uppercase tracking-[0.2em]" style={{ ...UI, ...MUTED }}>
      {children}
    </p>
  );
}

/** Your team: colour band, big name, and every player as a tile, with yours marked. */
function YourTeam({ team, myKey }: { team: DelveTeam; myKey: string }) {
  const color = colorOf(team);
  return (
    <StonePanel
      as="section"
      aria-label="Your team"
      className="relative flex min-w-0 flex-col gap-4 overflow-hidden p-5 sm:p-6"
      style={{
        borderColor: `${color}66`,
        background: `linear-gradient(160deg, ${color}2e 0%, rgba(20, 16, 12, 0.7) 55%)`,
      }}
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: color }} />
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div className="min-w-0">
          <Eyebrow>Your team</Eyebrow>
          <h2 className="if-title break-words text-4xl sm:text-5xl" style={{ color }}>
            {teamName(team)}
          </h2>
        </div>
        <p className="text-lg" style={MUTED}>
          {players(team.members.length)}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        {team.members.map((rsn) => {
          const you = normalizeRsnKey(rsn) === myKey;
          return (
            <li
              key={rsn}
              className="flex min-h-[44px] min-w-0 items-center justify-between gap-2 border px-3 py-2 text-lg"
              style={{
                borderColor: you ? color : 'rgba(255, 178, 92, 0.14)',
                background: you ? `${color}26` : 'rgba(14, 12, 10, 0.55)',
              }}
            >
              <span className="min-w-0 break-words">{rsn}</span>
              {you ? (
                <span className="shrink-0 text-sm uppercase" style={{ ...UI, color }}>
                  You
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </StonePanel>
  );
}

/** One other team as a compact row: swatch, name, count, then its players on one muted line. */
function TeamRow({ team }: { team: DelveTeam }) {
  return (
    <li className="flex min-w-0 gap-3 py-3">
      <span aria-hidden className="mt-1 w-1.5 shrink-0" style={{ background: colorOf(team) }} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="if-title break-words text-xl">{teamName(team)}</h3>
          <span className="text-sm" style={MUTED}>
            {players(team.members.length)}
          </span>
        </div>
        <p className="break-words text-sm" style={MUTED}>
          {team.members.join(' · ')}
        </p>
      </div>
    </li>
  );
}

/** The other teams as a list; spread into columns when it is the whole page. */
function TeamList({
  label,
  teams,
  wide = false,
}: {
  label: string;
  teams: DelveTeam[];
  wide?: boolean;
}) {
  return (
    <StonePanel as="section" aria-label={label} className="flex min-w-0 flex-col gap-1 p-4 sm:p-5">
      <Eyebrow>{label}</Eyebrow>
      <ul
        className={
          wide
            ? 'grid gap-x-8 md:grid-cols-2 lg:grid-cols-3'
            : 'flex flex-col divide-y divide-[rgba(255,178,92,0.1)]'
        }
      >
        {teams.map((t) => (
          <TeamRow key={t.slot} team={t} />
        ))}
      </ul>
    </StonePanel>
  );
}

export default function SeasonalTeamsDashboardPage() {
  const { user } = useAuth();
  const { value, error } = useCached('seasonal-teams', fetchDelveTeams);
  const teams = value?.teams;
  const mine = teams?.find((t) => t.slot === value?.your_slot) ?? null;
  const others = teams?.filter((t) => t !== mine) ?? [];

  return (
    <SeasonalFrame>
      <div className="flex flex-col gap-4">
        <h1 className="if-title text-3xl">Teams</h1>
        {error ? (
          <p style={MUTED}>Couldn’t load the teams. Try again in a moment.</p>
        ) : !teams ? (
          <p style={MUTED}>Loading teams…</p>
        ) : teams.length === 0 ? (
          <p style={MUTED}>Teams haven’t been announced yet.</p>
        ) : mine ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
            <YourTeam team={mine} myKey={normalizeRsnKey(user?.rsn)} />
            {others.length ? <TeamList label="Other teams" teams={others} /> : null}
          </div>
        ) : (
          <>
            <p style={MUTED}>You’re not on a team for this event.</p>
            <TeamList label="Teams" teams={others} wide />
          </>
        )}
      </div>
    </SeasonalFrame>
  );
}
