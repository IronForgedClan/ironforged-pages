/** Staff sign-ups page, Groups section: each party's members with remove, disband and add controls. */
import { useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { RsnTypeahead } from '@/components/seasonal/RsnTypeahead';
import {
  type SignupReport,
  staffAddGroupMember,
  staffDisbandGroup,
  staffRemoveGroupMember,
} from '@/lib/seasonalSignups';
import { PENDING } from './signupModel';

const chip = 'border border-current px-1.5 py-0.5 text-xs';

interface GroupsSectionProps {
  groups: SignupReport['groups'];
  busy: boolean;
  /** Runs a write with an optional confirm prompt, then reloads the report. */
  run: (prompt: string | null, fn: () => Promise<unknown>) => Promise<void>;
}

/** Party cards; `id="groups"` is the jump target of the Parties tile. */
export function GroupsSection({ groups, busy, run }: GroupsSectionProps) {
  const [adds, setAdds] = useState<Record<string, string>>({});
  return (
    <section id="groups" className="space-y-3">
      <h2 className={`${staffSurface.title} text-lg`}>Groups</h2>
      {groups.length === 0 ? <p className={staffSurface.prose}>No groups yet.</p> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {groups.map((g) => {
          const name = g.leader_rsn ?? g.id;
          return (
            <div key={g.id} className={`${staffSurface.panel} space-y-2 p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{name}'s group</h3>
                <StaffButton
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  aria-label={`Disband group of ${name}`}
                  onClick={() =>
                    run(`Disband the group of ${name}?`, () => staffDisbandGroup(g.id))
                  }
                >
                  Disband
                </StaffButton>
              </div>
              <ul className="space-y-1 text-sm">
                {g.members.map((m) => (
                  <li key={m.rsn} className="flex flex-wrap items-center gap-2">
                    <span>{m.rsn}</span>
                    <span
                      className={`${chip} ${PENDING.has(m.state) ? 'text-amber-300' : 'text-[var(--if-text-muted)]'}`}
                    >
                      {m.state.replace(/_/g, ' ')}
                    </span>
                    {m.state === 'leader' ? null : (
                      <StaffButton
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={`Remove member ${m.rsn}`}
                        onClick={() =>
                          run(`Remove ${m.rsn} from this group?`, () =>
                            staffRemoveGroupMember(g.id, m.rsn),
                          )
                        }
                      >
                        Remove member
                      </StaffButton>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <RsnTypeahead
                  id={`add-${g.id}`}
                  ariaLabel={`Add signed-up player to group of ${name}`}
                  placeholder="Signed-up player RSN"
                  value={adds[g.id] ?? ''}
                  onChange={(v) => setAdds((a) => ({ ...a, [g.id]: v }))}
                  inputClassName={`${staffSurface.input} min-h-11`}
                  listClassName="border border-[rgba(255,178,92,0.14)] bg-[var(--if-chat)] text-sm"
                  optionClassName="hover:bg-[var(--if-button-lo)] focus:bg-[var(--if-button-lo)]"
                />
                <StaffButton
                  disabled={busy || !(adds[g.id] ?? '').trim()}
                  aria-label={`Add to group of ${name}`}
                  onClick={() =>
                    run(null, async () => {
                      await staffAddGroupMember(g.id, adds[g.id].trim());
                      setAdds((a) => ({ ...a, [g.id]: '' }));
                    })
                  }
                >
                  Add
                </StaffButton>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
