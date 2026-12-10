/**
 * When to tell a signed-up member they cannot yet cover the seasonal entry cost, and the
 * once-per-browser-session flag that keeps the notice from nagging. Pure over the existing
 * `/clan/seasonal-event/signups/me` answer, so no extra API is involved.
 */
import type { SignupMe } from '@/lib/seasonalSignups';

/** What the shortfall notice shows. */
export interface IngotShortfall {
  ingots: number;
  cost: number;
  short: number;
  /** ISO time sign-ups close, or null when the event has no close time. */
  closesAt: string | null;
}

const SEEN_KEY = 'ironforged_ingot_shortfall_seen';

/**
 * Works out whether the notice applies. Only an open window, a sign-up and a known balance
 * below the cost qualify: an unknown balance proves nothing, and a closed window cannot be acted on.
 *
 * @param me - The member's sign-up answer, or null before it loads.
 * @returns The figures to show, or null when no notice is due.
 */
export function ingotShortfall(me: SignupMe | null): IngotShortfall | null {
  const status = me?.status;
  if (!me || me.window !== 'open' || !status?.signed_up_at) return null;
  if (status.ingots === null || status.ingots >= status.cost) return null;
  return {
    ingots: status.ingots,
    cost: status.cost,
    short: status.cost - status.ingots,
    closesAt: me.event?.signups_close_at ?? null,
  };
}

/** Whether this browser session has already handled the notice (shown it, or checked and found none). */
export function shortfallHandled(): boolean {
  return window.sessionStorage.getItem(SEEN_KEY) === '1';
}

/** Records that the notice was handled so the on-load check does not repeat it this session. */
export function markShortfallHandled(): void {
  window.sessionStorage.setItem(SEEN_KEY, '1');
}
