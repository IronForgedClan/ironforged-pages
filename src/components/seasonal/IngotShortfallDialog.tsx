/**
 * Notice for a member who is signed up for the seasonal event but holds fewer ingots than the
 * entry cost. Informational only: the sign-up stands. Shown by IngotShortfallGate (on load) and
 * the sign-up page (right after signing up).
 */
import { IngotIcon } from '@/components/IngotIcon';
import { StoneButton, StoneDialog } from '@/components/if/Stone';
import type { IngotShortfall } from '@/lib/ingotShortfall';

/** Medium date and short time, matching the sign-up page's own closing time. */
const closes = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/**
 * @param props - The figures to show and the close handler.
 * @returns A labelled modal dialog with one "Got it" button.
 */
export function IngotShortfallDialog({
  shortfall,
  onClose,
}: {
  shortfall: IngotShortfall;
  onClose: () => void;
}) {
  const { ingots, cost, short, closesAt } = shortfall;
  const amount = (n: number) => (
    <strong className="whitespace-nowrap">
      <IngotIcon size={16} /> {n.toLocaleString()}
    </strong>
  );
  return (
    <StoneDialog title="Not enough ingots yet" onClose={onClose} className="max-w-md">
      <div className="flex flex-col gap-3 text-lg">
        <p>You are signed up, but your ingot balance does not cover the entry cost yet.</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt>Your ingots</dt>
          <dd>{amount(ingots)}</dd>
          <dt>Entry cost</dt>
          <dd>{amount(cost)}</dd>
          <dt>Short by</dt>
          <dd style={{ color: 'var(--if-quest-none)' }}>{amount(short)}</dd>
        </dl>
        {closesAt && <p>{`Sign-ups close ${closes(closesAt)}.`}</p>}
        <StoneButton variant="primary" className="min-h-[44px] self-start px-6" onClick={onClose}>
          Got it
        </StoneButton>
      </div>
    </StoneDialog>
  );
}
