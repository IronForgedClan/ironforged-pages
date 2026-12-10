/** Coloured status pills and the ingot-sync age for the staff sign-ups rows. */
import type { ReportSignup } from '@/lib/seasonalSignups';
import { STALE_MS, problemOf, whyNot } from './signupModel';

const pill = 'inline-flex items-center border px-2 py-0.5 text-xs font-semibold whitespace-nowrap';
const TONE = {
  green: 'border-[#3dba7a] text-[#3dba7a]',
  amber: 'border-amber-300 text-amber-300',
  grey: 'border-[var(--if-text-dim)] text-[var(--if-text-muted)]',
  red: 'border-[#f07178] text-[#f07178]',
} as const;

/** Relative age of the last ingot sync, e.g. "12m ago". */
function age(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 2880) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

/** Last ingot sync age, with a stale flag past two hours. */
export function Synced({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-[#f07178]">Missing</span>;
  const stale = Date.now() - Date.parse(iso) > STALE_MS;
  return (
    <span>
      {age(iso)}
      {stale ? <span className="ml-1 text-amber-300">Stale</span> : null}
    </span>
  );
}

/** Payment state: green can pay, amber short by N, grey when ingots were never synced. */
export function PayPill({ s, cost }: { s: ReportSignup; cost: number }) {
  if (s.can_pay) return <span className={`${pill} ${TONE.green}`}>Can pay</span>;
  return (
    <span className={`${pill} ${s.ingots === null ? TONE.grey : TONE.amber}`}>
      {whyNot(s, cost)}
    </span>
  );
}

/** Red pill for a roster problem; nothing when clean. */
export function ProblemPill({ s }: { s: ReportSignup }) {
  const p = problemOf(s);
  return p ? <span className={`${pill} ${TONE.red}`}>{p}</span> : null;
}

/** Grey pill for an invitee who has no sign-up of their own. */
export const NotSignedUpPill = () => <span className={`${pill} ${TONE.grey}`}>Not signed up</span>;
