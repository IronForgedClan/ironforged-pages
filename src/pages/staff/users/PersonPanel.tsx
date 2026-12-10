/** Right-hand panel of the staff Users page: how one person's Discord, roster entry and roles line up. */
import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, RefreshCw, Save, Trash2, UserX } from 'lucide-react';
import { getDiscordAvatarUrl } from '@/lib/discordAvatar';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { StaffStatusBadge } from '@/components/staff/StaffRoleBadge';
import { staffSurface } from '@/components/staff/staffTheme';
import { PersonRoles } from './PersonRoles';
import { RecentActivity } from './RecentActivity';
import { lastSeen, mismatchLines } from './userActivity';
import { BUCKET_META } from './userProblems';
import {
  cleanDisplayName,
  rankIconSrc,
  userHasSlagRole,
  type Role,
  type StaffUser,
} from './staffUsersData';
import type { RosterEntry } from './userProblems';

interface PersonPanelProps {
  person: StaffUser;
  roles: Role[];
  /** The roster entry, null when they are not on it, undefined when the roster did not load. */
  rosterEntry: RosterEntry | null | undefined;
  canManage: boolean;
  busy: string | null;
  /** Epoch ms for relative times. */
  now: number;
  onBack: () => void;
  onToggleRole: (discordId: string, roleId: string, assign: boolean) => void;
  onBan: (person: StaffUser, banned: boolean, reason?: string) => void;
  onSaveRsn: (discordId: string, rsn: string) => void;
  onSync: (discordId: string) => void;
  onRemoveLogin: (discordId: string) => void;
}

/** One of the three identity cells: what we know, and whether it is in order. */
function Cell({
  title,
  ok,
  children,
}: {
  title: string;
  ok: boolean | null;
  children: React.ReactNode;
}) {
  const color = ok === false ? '#e6b450' : ok ? '#3dba7a' : '#7d6c60';
  return (
    <div
      className="min-w-0 border bg-[#0e0c0a] p-3"
      style={{ borderColor: ok === false ? color : '#3a2a22' }}
    >
      <p
        className="staff-mono flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"
        style={{ color }}
      >
        {ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
        {title}
      </p>
      <div className="mt-2 min-w-0 space-y-1 text-sm text-[#f3e8df]">{children}</div>
    </div>
  );
}

/**
 * The selected person: identity trio, RSN, roles, permissions and actions.
 *
 * @param props - The person, lookups and write handlers.
 * @returns The panel; on phones it fills the screen and Back returns to the list.
 */
export function PersonPanel({
  person,
  roles,
  rosterEntry,
  canManage,
  busy,
  now,
  onBack,
  onToggleRole,
  onBan,
  onSaveRsn,
  onSync,
  onRemoveLogin,
}: PersonPanelProps) {
  const [rsn, setRsn] = useState(person.rsn ?? '');
  const [reason, setReason] = useState('');
  // Reseed the drafts when another person is opened so edits never leak across people.
  useEffect(() => {
    setRsn(person.rsn ?? '');
    setReason('');
  }, [person.discord_id, person.rsn]);

  const name = cleanDisplayName(person);
  const banned = person.is_banned || userHasSlagRole(person);
  const rosterRsn = rosterEntry?.rsn?.trim() || '';
  const held = (person.roles || []).filter((role) => !['member', 'prospect'].includes(role.id));
  const joined = person.created_at ? new Date(person.created_at).toLocaleDateString() : null;
  const seen = lastSeen(person.last_login_at, person.login_count, now);
  const mismatch = person.rank_mismatch
    ? mismatchLines(person.rank_mismatch, person.rank, roles)
    : [];
  const banBusy = busy === `ban:${person.discord_id}`;

  return (
    <StaffSheet className="min-w-0">
      <div className="space-y-5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to list"
          className="staff-mono -mt-1 flex min-h-[44px] items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#e8a060] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--if-osrs-yellow)] lg:hidden"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All people
        </button>

        <div className="flex items-center gap-3">
          <img
            src={getDiscordAvatarUrl(person.discord_id, person.avatar)}
            alt=""
            className="h-14 w-14 shrink-0 border border-[#5c4037] object-cover"
          />
          <div className="min-w-0 flex-1">
            <h2 className="staff-serif break-words text-2xl leading-tight text-[#f3e8df]">
              {name}
            </h2>
            <p className={`truncate ${staffSurface.mono}`}>{person.discord_id}</p>
          </div>
          {banned ? (
            <StaffStatusBadge banned={person.is_banned} slag={userHasSlagRole(person)} />
          ) : null}
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <Cell title="Discord" ok>
            <p className="break-words">@{person.username || 'unknown'}</p>
            {joined ? <p className={staffSurface.mono}>First seen {joined}</p> : null}
            <p className={staffSurface.mono} title={seen.title || undefined}>
              {seen.text}
            </p>
          </Cell>
          <Cell
            title="Roster"
            ok={person.on_roster ?? (rosterEntry === undefined ? null : rosterEntry !== null)}
          >
            {rosterEntry === undefined ? (
              <p className="text-[#b9a89a]">Roster not loaded.</p>
            ) : rosterEntry === null ? (
              <p>
                {person.on_roster ? 'On the roster, matched by RSN.' : 'Not on the clan roster.'}
              </p>
            ) : (
              <>
                <p className="flex items-center gap-2">
                  {person.rank ? (
                    <img src={rankIconSrc(person.rank)} alt="" className="h-5 w-5" />
                  ) : null}
                  {person.rank || 'No rank'}
                </p>
                <p className={`break-words ${staffSurface.mono}`}>{rosterRsn || 'No RSN'}</p>
              </>
            )}
          </Cell>
          <Cell title="Site roles" ok={held.length > 0 ? true : null}>
            <p className="break-words">
              {held.length > 0 ? held.map((role) => role.name).join(', ') : 'Member only'}
            </p>
          </Cell>
        </div>

        {mismatch.length > 0 ? (
          <div
            role="note"
            className="space-y-1 border p-3 text-sm text-[#f3e8df]"
            style={{ borderColor: BUCKET_META.rank_mismatch.color }}
          >
            <p
              className="staff-mono text-[11px] font-bold uppercase tracking-wide"
              style={{ color: BUCKET_META.rank_mismatch.color }}
            >
              {BUCKET_META.rank_mismatch.label}
            </p>
            {mismatch.map((line) => (
              <p key={line} className="break-words">
                {line}
              </p>
            ))}
          </div>
        ) : null}

        <section className="space-y-2" aria-label="RSN">
          <label htmlFor="person-rsn" className="staff-section-code">
            RSN
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="person-rsn"
              value={rsn}
              disabled={!canManage || busy === `rsn:${person.discord_id}`}
              onChange={(event) => setRsn(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && onSaveRsn(person.discord_id, rsn)}
              placeholder="In-game name"
              className={`${staffSurface.input} min-h-[44px] disabled:opacity-60`}
            />
            <StaffButton
              variant="secondary"
              className="min-h-[44px]"
              disabled={
                !canManage ||
                busy === `rsn:${person.discord_id}` ||
                rsn.trim() === (person.rsn ?? '').trim()
              }
              onClick={() => onSaveRsn(person.discord_id, rsn)}
            >
              <Save className="h-4 w-4" aria-hidden />
              Save RSN
            </StaffButton>
          </div>
          {rosterRsn && rosterRsn.toLowerCase() !== (person.rsn ?? '').trim().toLowerCase() ? (
            <p className="text-sm text-[#e6b450]">
              The roster has {rosterRsn}.{' '}
              <button
                type="button"
                className="min-h-[44px] underline"
                onClick={() => setRsn(rosterRsn)}
              >
                Use it
              </button>
            </p>
          ) : null}
        </section>

        <PersonRoles
          person={person}
          roles={roles}
          canManage={canManage}
          busy={busy}
          onToggle={onToggleRole}
        />

        <RecentActivity discordId={person.discord_id} now={now} />

        <section className="space-y-3 border-t border-[#3a2a22] pt-4" aria-label="Actions">
          <h3 className="staff-section-code flex">Actions</h3>
          <StaffButton
            variant="secondary"
            className="min-h-[44px] w-full sm:w-auto"
            disabled={!canManage || busy === `sync:${person.discord_id}`}
            onClick={() => onSync(person.discord_id)}
          >
            {busy === `sync:${person.discord_id}` ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            Re-sync from Iron Forged
          </StaffButton>
          {!person.is_banned ? (
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Ban reason (optional)"
              aria-label="Ban reason"
              className={`${staffSurface.input} min-h-[44px]`}
            />
          ) : null}
          <StaffButton
            variant="danger"
            className="min-h-[44px] w-full sm:w-auto"
            disabled={!canManage || banBusy}
            onClick={() => onBan(person, !person.is_banned, reason)}
          >
            {banBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <UserX className="h-4 w-4" aria-hidden />
            )}
            {person.is_banned ? 'Unban' : 'Ban'}
          </StaffButton>
          {person.on_roster === false ? (
            <StaffButton
              variant="danger"
              className="min-h-[44px] w-full sm:w-auto"
              disabled={!canManage}
              onClick={() => onRemoveLogin(person.discord_id)}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Remove login
            </StaffButton>
          ) : null}
        </section>
      </div>
    </StaffSheet>
  );
}
