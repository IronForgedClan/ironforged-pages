/** One row of the staff Users table: avatar, ids, role badges, status and the row action menu. */
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { getDiscordAvatarUrl } from '@/lib/discordAvatar';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffRoleBadge, StaffStatusBadge } from '@/components/staff/StaffRoleBadge';
import { staffSurface } from '@/components/staff/staffTheme';
import {
  cleanDisplayName,
  stripEmojis,
  userHasSlagRole,
  type Role,
  type StaffUser,
} from './staffUsersData';

interface UserRowProps {
  staffUser: StaffUser;
  isHighlighted: boolean;
  isSelected: boolean;
  preferredRoles: Role[];
  canManageUsers: boolean;
  busyBanUser: string | null;
  menuOpenFor: string | null;
  menuRef: RefObject<HTMLDivElement>;
  onOpen: () => void;
  toggleSelectedId: (discordId: string) => void;
  setMenuOpenFor: Dispatch<SetStateAction<string | null>>;
  setSelectedUser: (staffUser: StaffUser) => void;
  toggleBan: (staffUser: StaffUser) => Promise<void>;
}

export function UserRow({
  staffUser,
  isHighlighted,
  isSelected,
  preferredRoles,
  canManageUsers,
  busyBanUser,
  menuOpenFor,
  menuRef,
  onOpen,
  toggleSelectedId,
  setMenuOpenFor,
  setSelectedUser,
  toggleBan,
}: UserRowProps) {
  const extraRoleCount =
    (staffUser.roles || []).filter((role) => role.id !== 'member' && role.id !== 'prospect')
      .length - preferredRoles.length;
  const hasSlag = userHasSlagRole(staffUser);

  return (
    <tr
      className={`cursor-pointer ${isSelected ? 'is-selected' : ''} ${
        isHighlighted ? 'is-focus' : ''
      }`}
      onClick={onOpen}
    >
      <td onClick={(event) => event.stopPropagation()}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => toggleSelectedId(staffUser.discord_id)}
          aria-label={`Select ${cleanDisplayName(staffUser)}`}
          className="h-5 w-5 cursor-pointer rounded-none border-[#5c4037] bg-[#0e0e0e]"
        />
      </td>
      <td>
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={getDiscordAvatarUrl(staffUser.discord_id, staffUser.avatar)}
            alt=""
            className="h-9 w-9 shrink-0 border border-[#5c4037] object-cover"
          />
          <div className="min-w-0">
            <div className="truncate font-semibold text-[#f3e8df]">
              {cleanDisplayName(staffUser)}
            </div>
            <div className="staff-mono truncate text-[11px] text-[#7d6c60]">
              {staffUser.username ? `@${stripEmojis(staffUser.username)}` : 'No username'}
            </div>
          </div>
        </div>
      </td>
      <td className={`hidden sm:table-cell ${staffSurface.mono}`}>{staffUser.discord_id}</td>
      <td className={`hidden md:table-cell ${staffSurface.mono}`}>
        {staffUser.rsn || <span className="text-[#6f625a]">—</span>}
      </td>
      <td>
        <div className="flex flex-wrap gap-1">
          {preferredRoles.map((role) => (
            <StaffRoleBadge key={role.id} roleId={role.id} roleName={role.name} />
          ))}
          {extraRoleCount > 0 && (
            <span className="staff-stamp text-[#c4a090] border-[#5c4037]">+{extraRoleCount}</span>
          )}
          {(staffUser.roles || []).length === 0 && <span className="text-[#6f625a]">—</span>}
        </div>
      </td>
      <td>
        <StaffStatusBadge banned={staffUser.is_banned} slag={hasSlag} />
      </td>
      <td className="relative px-3 py-2 text-right" onClick={(event) => event.stopPropagation()}>
        <StaffButton
          size="sm"
          variant="ghost"
          className="h-8 w-8 px-0"
          aria-label={`Actions for ${cleanDisplayName(staffUser)}`}
          aria-haspopup="menu"
          aria-expanded={menuOpenFor === staffUser.discord_id}
          onClick={() =>
            setMenuOpenFor((current) =>
              current === staffUser.discord_id ? null : staffUser.discord_id,
            )
          }
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        </StaffButton>
        {menuOpenFor === staffUser.discord_id && (
          <div
            ref={menuRef}
            role="menu"
            className="absolute right-3 z-20 mt-1 w-44 border border-[#5c4037] bg-[#12100e] py-1 shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              className="flex w-full px-3 py-2 text-left text-sm font-bold uppercase tracking-wide text-[#e8a060] hover:bg-[#e8a060]/10"
              onClick={() => {
                setMenuOpenFor(null);
                setSelectedUser(staffUser);
              }}
            >
              Manage
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canManageUsers || busyBanUser === staffUser.discord_id}
              className="flex w-full px-3 py-2 text-left text-sm font-bold uppercase tracking-wide text-[#f07178] hover:bg-[#f07178]/10 disabled:opacity-50"
              onClick={() => {
                setMenuOpenFor(null);
                void toggleBan(staffUser);
              }}
            >
              {staffUser.is_banned ? 'Unban' : 'Ban'}
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}
