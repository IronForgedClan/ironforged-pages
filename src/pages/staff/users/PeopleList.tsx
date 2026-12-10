/** Searchable list of people on the staff Users page: avatar, name, RSN, rank and problem tags. */
import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getDiscordAvatarUrl } from '@/lib/discordAvatar';
import { staffSurface } from '@/components/staff/staffTheme';
import { cleanDisplayName, rankIconSrc, type Role, type StaffUser } from './staffUsersData';
import { BUCKET_META, bucketsFor, type RosterMap } from './userProblems';

/** Rows drawn before "Show more", so a roster of thousands stays quick to scroll. */
const PAGE = 200;

interface PeopleListProps {
  people: StaffUser[];
  roster: RosterMap | null;
  roles: Role[];
  now: number;
  search: string;
  roleId: string;
  selectedId: string | null;
  onSearch: (value: string) => void;
  onRole: (roleId: string) => void;
  onSelect: (discordId: string) => void;
}

/**
 * The left column: search, role filter and one tappable row per person.
 *
 * @param props - The filtered people and the filter/selection handlers.
 * @returns The list column.
 */
export function PeopleList({
  people,
  roster,
  roles,
  now,
  search,
  roleId,
  selectedId,
  onSearch,
  onRole,
  onSelect,
}: PeopleListProps) {
  const [shown, setShown] = useState(PAGE);
  const sortedRoles = [...roles].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
        <input
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Search name, RSN or Discord ID"
          aria-label="Search people"
          className={`${staffSurface.input} min-h-[44px]`}
        />
        <select
          value={roleId}
          onChange={(event) => onRole(event.target.value)}
          aria-label="Filter by role"
          className={`${staffSurface.select} min-h-[44px] sm:w-44 lg:w-full xl:w-44`}
        >
          <option value="all">All roles</option>
          {sortedRoles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </select>
      </div>
      <ul
        aria-label="People"
        className="divide-y divide-[#2a221c] border border-[#2a221c] lg:max-h-[68vh] lg:overflow-y-auto"
      >
        {people.slice(0, shown).map((person) => {
          const problems = bucketsFor(person, roster, now);
          const rank = roster?.get(person.discord_id)?.rank;
          const selected = person.discord_id === selectedId;
          return (
            <li key={person.discord_id}>
              <button
                type="button"
                onClick={() => onSelect(person.discord_id)}
                aria-current={selected ? 'true' : undefined}
                className={`flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--if-osrs-yellow)] ${
                  selected ? 'bg-[#e24f12]/15 shadow-[inset_3px_0_0_#e24f12]' : 'hover:bg-[#15110d]'
                }`}
              >
                <img
                  src={getDiscordAvatarUrl(person.discord_id, person.avatar)}
                  alt=""
                  className="h-9 w-9 shrink-0 border border-[#5c4037] object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#f3e8df]">
                    {cleanDisplayName(person)}
                  </span>
                  <span className={`block truncate ${staffSurface.mono}`}>
                    {person.rsn || 'No RSN'}
                  </span>
                </span>
                {rank ? (
                  <img
                    src={rankIconSrc(rank)}
                    alt={rank}
                    title={rank}
                    className="h-5 w-5 shrink-0"
                  />
                ) : null}
                {problems.length > 0 ? (
                  <span
                    className="flex shrink-0 items-center gap-1"
                    title={problems.map((id) => BUCKET_META[id].label).join(', ')}
                  >
                    <AlertTriangle
                      className="h-4 w-4"
                      style={{ color: BUCKET_META[problems[0]].color }}
                      aria-label={problems.map((id) => BUCKET_META[id].tag).join(', ')}
                    />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
        {people.length === 0 ? (
          <li className={`px-3 py-6 text-center ${staffSurface.prose}`}>No one matches.</li>
        ) : null}
      </ul>
      {people.length > shown ? (
        <button
          type="button"
          onClick={() => setShown((count) => count + PAGE)}
          className="staff-mono min-h-[44px] w-full border border-[#5c4037] text-xs font-bold uppercase tracking-wide text-[#e8a060] hover:bg-[#15110d]"
        >
          Show more ({(people.length - shown).toLocaleString()} left)
        </button>
      ) : null}
    </div>
  );
}
