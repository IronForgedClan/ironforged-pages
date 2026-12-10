/**
 * Confirm dialog for purging off-roster site logins. It runs the dry run on open, so what the
 * staff member confirms is what the server says it will delete, then purges for real.
 */
import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { StoneDialog } from '@/components/if/Stone';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { purgeOffRoster, type PurgeResult } from './staffUsersApi';
import { cleanDisplayName, type StaffUser } from './staffUsersData';

interface PurgeDialogProps {
  /** Candidates; the server decides who is actually eligible. */
  discordIds: string[];
  /** Everyone loaded, to show names for the ids. */
  users: StaffUser[];
  onClose: () => void;
  /** Called after a real purge with the result line to show on the page. */
  onDone: (message: string) => void;
}

/**
 * @param props - Candidate ids, the loaded users and the close/done handlers.
 * @returns The dialog.
 */
export function PurgeDialog({ discordIds, users, onClose, onDone }: PurgeDialogProps) {
  const [preview, setPreview] = useState<PurgeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let live = true;
    purgeOffRoster(discordIds, true)
      .then((result) => live && setPreview(result))
      .catch((e) => live && setError(e instanceof Error ? e.message : 'Could not check logins.'));
    return () => {
      live = false;
    };
  }, [discordIds]);

  const nameOf = (id: string) => {
    const user = users.find((u) => u.discord_id === id);
    return user ? cleanDisplayName(user) : id;
  };

  async function confirm() {
    setWorking(true);
    setError(null);
    try {
      const result = await purgeOffRoster(discordIds, false);
      const left = result.skipped.length;
      onDone(
        `Purged ${result.purged.length} login${result.purged.length === 1 ? '' : 's'}` +
          (left ? `, skipped ${left}.` : '.'),
      );
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not purge logins.');
      setWorking(false);
    }
  }

  const count = preview?.purged.length ?? 0;
  return (
    <StoneDialog title="Purge logins" onClose={onClose}>
      <div className="space-y-4 text-sm text-[#f3e8df]">
        {!preview && !error ? (
          <p className={`flex items-center gap-2 ${staffSurface.prose}`}>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking who can be purged…
          </p>
        ) : null}
        {preview ? (
          <>
            <p>
              This deletes their site account and roles and signs them out. They can sign in again
              later as a new account with no roles.
            </p>
            <section aria-label="Will be purged">
              <h3 className="staff-section-code flex">Will be purged ({count})</h3>
              <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto">
                {preview.purged.map((p) => (
                  <li key={p.discordId} className="break-words">
                    {nameOf(p.discordId)}
                  </li>
                ))}
                {count === 0 ? <li className={staffSurface.prose}>No one can be purged.</li> : null}
              </ul>
            </section>
            {preview.skipped.length > 0 ? (
              <section aria-label="Skipped">
                <h3 className="staff-section-code flex">Skipped ({preview.skipped.length})</h3>
                <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
                  {preview.skipped.map((s) => (
                    <li key={s.discordId} className="break-words">
                      {nameOf(s.discordId)}
                      <span className={staffSurface.mono}> · {s.reason}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}
        {error ? (
          <p role="alert" className="break-words text-[#f07178]">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <StaffButton variant="secondary" className="min-h-[44px]" onClick={onClose}>
            Cancel
          </StaffButton>
          {count > 0 ? (
            <StaffButton
              variant="danger"
              className="min-h-[44px]"
              disabled={working}
              onClick={() => void confirm()}
            >
              {working ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden />
              )}
              Purge {count}
            </StaffButton>
          ) : null}
        </div>
      </div>
    </StoneDialog>
  );
}
