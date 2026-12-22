/**
 * Every published seasonal team and its players, read from the same public roster the RuneLite plugin
 * syncs (GET /plugins/seasonal/teams), so the page and the game always agree.
 * Route /seasonal-teams, shown while the event is visible (site.seasonal-event).
 */
import { StonePanel } from '@/components/if/Stone';
import { SeasonalFrame } from '@/components/seasonal/SeasonalFrame';
import { API_URLS } from '@/lib/api-config';
import { useCached } from '@/lib/panelCache';

interface Team {
  slot: number;
  name: string | null;
  color: string | null;
  members: string[];
}

const MUTED = { color: 'var(--if-text-muted)' } as const;

async function fetchTeams(): Promise<Team[]> {
  const res = await fetch(`${API_URLS.API}/plugins/seasonal/teams`);
  if (!res.ok) throw new Error(`teams ${res.status}`);
  const body = (await res.json()) as { teams?: Team[] };
  return body.teams ?? [];
}

function TeamCard({ team }: { team: Team }) {
  const name = team.name ?? `Team ${team.slot}`;
  const count = team.members.length;
  return (
    <StonePanel
      as="section"
      aria-label={name}
      className="flex min-w-0 flex-col gap-2 border-l-4 p-4"
      style={{ borderLeftColor: team.color ?? 'var(--if-osrs-orange)' }}
    >
      <h2 className="if-title text-xl">{name}</h2>
      <p className="text-sm" style={MUTED}>
        {count} {count === 1 ? 'player' : 'players'}
      </p>
      <ul className="flex flex-col gap-1">
        {team.members.map((rsn) => (
          <li key={rsn} className="break-words">
            {rsn}
          </li>
        ))}
      </ul>
    </StonePanel>
  );
}

export default function SeasonalTeamsDashboardPage() {
  const { value: teams, error } = useCached('seasonal-teams', fetchTeams);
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
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((team) => (
              <TeamCard key={team.slot} team={team} />
            ))}
          </div>
        )}
      </div>
    </SeasonalFrame>
  );
}
