/** Role chips (on/off, grouped by team) and the plain-words "Can" list for one person. */
import { useMemo } from 'react';
import { Check } from 'lucide-react';
import {
  MANAGE_ROLE_GROUPS,
  READ_ONLY_ROLE_IDS,
  type Role,
  type StaffUser,
} from './staffUsersData';
import { effectivePermissions } from './userProblems';

interface PersonRolesProps {
  person: StaffUser;
  roles: Role[];
  canManage: boolean;
  busy: string | null;
  onToggle: (discordId: string, roleId: string, assign: boolean) => void;
}

/** Roles that are not in a named group, minus the two membership roles which get their own row. */
const MEMBERSHIP = ['member', 'prospect'];

/**
 * Groups roles for display: staff ranks, teams, app roles, anything else, then membership.
 *
 * @param roles - Every role the API knows.
 * @returns Titled groups with at least one role each.
 */
function groupRoles(roles: Role[]): { title: string; roles: Role[] }[] {
  const byId = new Map(roles.map((role) => [role.id, role]));
  const groups = MANAGE_ROLE_GROUPS.map((group) => ({
    title: group.title,
    roles: group.ids.map((id) => byId.get(id)).filter((role): role is Role => Boolean(role)),
  }));
  const named = new Set(groups.flatMap((group) => group.roles.map((role) => role.id)));
  groups.push({
    title: 'Other',
    roles: roles
      .filter((role) => !named.has(role.id) && !MEMBERSHIP.includes(role.id))
      .sort((a, b) => a.name.localeCompare(b.name)),
  });
  groups.push({
    title: 'Membership',
    roles: MEMBERSHIP.map((id) => byId.get(id)).filter((r): r is Role => Boolean(r)),
  });
  return groups.filter((group) => group.roles.length > 0);
}

/**
 * Role toggles (read-only for ranks, membership and super admin) plus the permissions they add up to.
 *
 * @param props - The person, all roles and the toggle handler.
 * @returns Two sections for the person panel.
 */
export function PersonRoles({ person, roles, canManage, busy, onToggle }: PersonRolesProps) {
  const groups = useMemo(() => groupRoles(roles), [roles]);
  const held = new Set((person.roles || []).map((role) => role.id));
  const can = effectivePermissions(person, roles);
  return (
    <>
      <section className="space-y-3" aria-label="Roles">
        <h3 className="staff-section-code flex">Roles</h3>
        <p className="text-xs text-[#b9a89a]">
          Ranks and membership follow the member's Iron Forged rank. Change them there.
        </p>
        {groups.map((group) => (
          <div key={group.title}>
            <p className="staff-mono mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#7d6c60]">
              {group.title}
            </p>
            <div className="flex flex-wrap gap-2">
              {group.roles.map((role) => {
                const on = held.has(role.id);
                const chip = `staff-mono flex min-h-[44px] items-center gap-1.5 border px-3 text-xs font-bold uppercase tracking-wide ${
                  on
                    ? '!border-[#e24f12] !bg-[#e24f12]/20 !text-[#fff4e6]'
                    : '!border-[#3a2a22] !bg-[#0e0c0a] !text-[#8f7f72]'
                }`;
                const label = (
                  <>
                    {on ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                    {role.name}
                  </>
                );
                if (READ_ONLY_ROLE_IDS.has(role.id)) {
                  return (
                    <span key={role.id} className={chip}>
                      {label}
                    </span>
                  );
                }
                return (
                  <button
                    key={role.id}
                    type="button"
                    aria-pressed={on}
                    disabled={!canManage || busy === `role:${person.discord_id}:${role.id}`}
                    onClick={() => onToggle(person.discord_id, role.id, !on)}
                    className={`${chip} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--if-osrs-yellow)] disabled:opacity-60 ${
                      on ? '' : 'hover:!border-[#e8a060] hover:!text-[#e8a060]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      <section className="space-y-2" aria-label="What they can do">
        <h3 className="staff-section-code flex">Can</h3>
        {can.length === 0 ? (
          <p className="text-sm text-[#b9a89a]">Nothing beyond signing in.</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {can.map((name) => (
              <li
                key={name}
                className="border border-[#3a2a22] bg-[#0e0c0a] px-2 py-1 text-xs text-[#d8c9bb]"
              >
                {name.replace(/_/g, ' ')}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
