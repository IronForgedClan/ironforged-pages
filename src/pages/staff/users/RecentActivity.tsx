/** "Recent activity" section of the staff person panel: the person's newest audit entries, loaded on demand. */
import { useEffect, useState } from 'react';
import { staffSurface } from '@/components/staff/staffTheme';
import { fetchUserAudit, type AuditEntry } from './staffUsersApi';
import { auditDetails, parseStamp, relativeTime } from './userActivity';

type State = { id: string; entries: AuditEntry[] | null; error: string | null };

/**
 * Fetches when mounted or when another person is opened, so people nobody opens cost no request.
 *
 * @param props - `discordId` of the open person; `now` for the relative times.
 * @returns A loading note, the compact list, or an empty or error line.
 */
export function RecentActivity({ discordId, now }: { discordId: string; now: number }) {
  const [state, setState] = useState<State>({ id: '', entries: null, error: null });

  useEffect(() => {
    let current = true;
    fetchUserAudit(discordId)
      .then((entries) => current && setState({ id: discordId, entries, error: null }))
      .catch(
        (error: unknown) =>
          current &&
          setState({
            id: discordId,
            entries: null,
            error: error instanceof Error ? error.message : 'Could not load activity.',
          }),
      );
    return () => {
      current = false;
    };
  }, [discordId]);

  // A result for the previous person must not flash under the new one.
  const ready = state.id === discordId;
  return (
    <section className="space-y-2" aria-label="Recent activity">
      <h3 className="staff-section-code flex">Recent activity</h3>
      {!ready ? (
        <p className={staffSurface.prose}>Loading activity…</p>
      ) : state.error ? (
        <p role="alert" className="break-words text-sm text-[#f07178]">
          {state.error}
        </p>
      ) : state.entries?.length === 0 ? (
        <p className={staffSurface.prose}>No activity recorded.</p>
      ) : (
        <ul className="divide-y divide-[#2a221c] border border-[#2a221c]">
          {state.entries?.map((entry, index) => {
            const at = parseStamp(entry.at);
            const details = auditDetails(entry.details);
            return (
              <li key={`${entry.at}-${index}`} className="min-w-0 px-3 py-2 text-sm">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold text-[#f3e8df]">
                    {entry.action.replace(/_/g, ' ')}
                  </span>
                  <span
                    className={staffSurface.mono}
                    title={at === null ? undefined : new Date(at).toLocaleString()}
                  >
                    {at === null ? entry.at : relativeTime(at, now)}
                  </span>
                  {entry.actor ? <span className={staffSurface.mono}>by {entry.actor}</span> : null}
                </p>
                {details ? <p className={`break-words ${staffSurface.mono}`}>{details}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
