/** The manage panel for one user on the staff Users page: ban toggle, RSN editor and role grid. */
import { createPortal } from 'react-dom';
import { Loader2, Save, Shield, UserX, X } from 'lucide-react';
import { getDiscordAvatarUrl } from '@/lib/discordAvatar';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffStatusBadge } from '@/components/staff/StaffRoleBadge';
import { staffSurface } from '@/components/staff/staffTheme';
import { cleanDisplayName, userHasSlagRole, type Role, type StaffUser } from './staffUsersData';

interface ManageUserModalProps {
  user: StaffUser;
  roles: Role[];
  manageRoles: { title: string; roles: Role[] }[];
  canManageUsers: boolean;
  busyBanUser: string | null;
  busyRoleKey: string | null;
  busyRsn: boolean;
  rsnDraft: string;
  setRsnDraft: (value: string) => void;
  onClose: () => void;
  toggleBan: (staffUser: StaffUser) => Promise<void>;
  saveRsn: (discordId: string, newRsn: string) => Promise<void>;
  toggleRole: (discordId: string, roleId: string, assign: boolean) => Promise<void>;
}

export function ManageUserModal({
  user: selectedUserLatest,
  roles,
  manageRoles,
  canManageUsers,
  busyBanUser,
  busyRoleKey,
  busyRsn,
  rsnDraft,
  setRsnDraft,
  onClose,
  toggleBan,
  saveRsn,
  toggleRole,
}: ManageUserModalProps) {
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-4"
      role="presentation"
      onClick={() => onClose()}
    >
      <aside
        className="staff-user-modal relative z-10 flex max-h-[min(92dvh,44rem)] w-full max-w-3xl flex-col overflow-hidden border-2 border-[#e24f12]/70 shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        role="dialog"
        aria-modal="true"
        aria-label={`Manage ${cleanDisplayName(selectedUserLatest)}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#5c4037] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={getDiscordAvatarUrl(selectedUserLatest.discord_id, selectedUserLatest.avatar)}
              alt=""
              className="h-11 w-11 shrink-0 border border-[#5c4037] object-cover"
            />
            <div className="min-w-0">
              <p className="staff-section-code">member.record</p>
              <h3 className="staff-serif truncate text-xl text-[#f3e8df] sm:text-2xl">
                {cleanDisplayName(selectedUserLatest)}
              </h3>
              <p className={`truncate ${staffSurface.mono}`}>{selectedUserLatest.discord_id}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <StaffStatusBadge
              banned={selectedUserLatest.is_banned}
              slag={userHasSlagRole(selectedUserLatest)}
            />
            <StaffButton
              size="sm"
              variant="ghost"
              className="h-8 w-8 px-0"
              aria-label="Close panel"
              onClick={() => onClose()}
            >
              <X className="h-4 w-4" aria-hidden />
            </StaffButton>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-2 gap-0 overflow-hidden">
          <section className="space-y-3 overflow-y-auto border-r border-[#5c4037] p-3 sm:space-y-4 sm:p-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#f3e8df]">Ban status</p>
              <p className={`text-xs ${staffSurface.prose}`}>
                Banned users lose site access immediately.
              </p>
              <StaffButton
                variant="danger"
                className="w-full gap-2"
                disabled={!canManageUsers || busyBanUser === selectedUserLatest.discord_id}
                onClick={() => toggleBan(selectedUserLatest)}
              >
                {busyBanUser === selectedUserLatest.discord_id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <UserX className="h-4 w-4" aria-hidden />
                )}
                {selectedUserLatest.is_banned ? 'Unban User' : 'Ban User'}
              </StaffButton>
            </div>

            <div className="space-y-2">
              <label htmlFor="manage-rsn" className="text-sm font-semibold text-[#f3e8df]">
                RSN
              </label>
              <input
                id="manage-rsn"
                type="text"
                value={rsnDraft}
                disabled={!canManageUsers || busyRsn}
                onChange={(event) => setRsnDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !busyRsn) {
                    saveRsn(selectedUserLatest.discord_id, rsnDraft);
                  }
                }}
                placeholder="In-game name"
                className={`${staffSurface.input} font-mono disabled:opacity-60`}
              />
              <StaffButton
                variant="secondary"
                className="w-full gap-2"
                disabled={
                  !canManageUsers ||
                  busyRsn ||
                  rsnDraft.trim() === (selectedUserLatest.rsn ?? '').trim()
                }
                onClick={() => saveRsn(selectedUserLatest.discord_id, rsnDraft)}
              >
                {busyRsn ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Save className="h-4 w-4" aria-hidden />
                )}
                Save RSN
              </StaffButton>
              <p className={`text-xs ${staffSurface.prose}`}>
                Used for profile lookups and seasonal team matching.
              </p>
            </div>
          </section>

          <section className="min-h-0 space-y-3 overflow-y-auto p-3 sm:p-4">
            <p className="staff-mono text-xs font-bold uppercase tracking-[0.16em] text-[#e8a060]">
              Roles
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ...manageRoles.flatMap((group) => group.roles),
                ...roles.filter((role) => role.id === 'member' || role.id === 'prospect'),
              ].map((role) => {
                const hasRole = Boolean(
                  selectedUserLatest.roles?.some((assignedRole) => assignedRole.id === role.id),
                );
                const roleKey = `${selectedUserLatest.discord_id}:${role.id}`;
                const membership = role.id === 'member' || role.id === 'prospect';
                return (
                  <button
                    key={role.id}
                    type="button"
                    disabled={!canManageUsers || busyRoleKey === roleKey}
                    onClick={() => toggleRole(selectedUserLatest.discord_id, role.id, !hasRole)}
                    className={`rounded-none border px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wide transition sm:text-xs ${
                      hasRole
                        ? membership
                          ? 'border-[#e8a060] bg-[#e8a060]/15 text-[#fff4e6]'
                          : 'border-[#e24f12] bg-[#e24f12]/20 text-[#fff4e6]'
                        : 'border-[#5c4037] bg-[#0e0c0a]/80 text-[#b9a89a] hover:border-[#e8a060] hover:text-[#e8a060]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Shield className="h-3 w-3 shrink-0" aria-hidden />
                      <span className="truncate">{role.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
