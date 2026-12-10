/**
 * App-shell check for the ingot shortfall notice. Makes at most one `GET
 * /clan/seasonal-event/signups/me` per browser session, only for a signed-in user on a site whose
 * seasonal event takes sign-ups, and shows the notice when the answer says they are short.
 */
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { IngotShortfallDialog } from '@/components/seasonal/IngotShortfallDialog';
import {
  ingotShortfall,
  markShortfallHandled,
  shortfallHandled,
  type IngotShortfall,
} from '@/lib/ingotShortfall';
import { fetchSignupMe } from '@/lib/seasonalSignups';

/**
 * @param props - `enabled`: the active event takes sign-ups (from the visibility answer).
 * @returns The dialog while a notice is due, otherwise nothing.
 */
export function IngotShortfallGate({ enabled }: { enabled: boolean }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [shortfall, setShortfall] = useState<IngotShortfall | null>(null);

  useEffect(() => {
    if (!userId || !enabled || shortfallHandled()) return;
    // Marked before the request so a remount or reload mid-flight cannot ask twice.
    markShortfallHandled();
    fetchSignupMe()
      .then((me) => setShortfall(ingotShortfall(me)))
      .catch(() => undefined); // a notice is not worth an error; the sign-up page reports failures
  }, [userId, enabled]);

  return shortfall ? (
    <IngotShortfallDialog shortfall={shortfall} onClose={() => setShortfall(null)} />
  ) : null;
}
