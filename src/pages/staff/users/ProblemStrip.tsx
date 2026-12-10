/** Count tiles for the staff Users page; each one filters the list to that problem. */
import { BUCKET_META, BUCKET_ORDER, type BucketId } from './userProblems';

interface ProblemStripProps {
  counts: Record<BucketId, number>;
  active: BucketId | null;
  /** False when the roster did not load, so the roster tile says so instead of showing 0. */
  rosterKnown: boolean;
  onPick: (bucket: BucketId | null) => void;
}

/**
 * Row of problem tiles. A tile with people in it takes its state colour; an empty one stays dim.
 *
 * @param props - Counts per bucket, the pressed tile and the pick handler.
 * @returns The tile group.
 */
export function ProblemStrip({ counts, active, rosterKnown, onPick }: ProblemStripProps) {
  return (
    <div
      role="group"
      aria-label="Problems"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3"
    >
      {BUCKET_ORDER.map((id) => {
        const meta = BUCKET_META[id];
        const unknown = id === 'off_roster' && !rosterKnown;
        const count = counts[id];
        const lit = count > 0 && !unknown;
        const pressed = active === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={pressed}
            disabled={unknown}
            onClick={() => onPick(pressed ? null : id)}
            style={
              lit
                ? {
                    borderColor: meta.color,
                    boxShadow: pressed ? `inset 0 0 0 2px ${meta.color}` : undefined,
                  }
                : undefined
            }
            className={`flex min-h-[88px] min-w-0 flex-col justify-between border !bg-[#0e0c0a] p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--if-osrs-yellow)] disabled:opacity-60 ${
              lit ? '' : '!border-[#3a2a22]'
            } ${pressed ? '!bg-[#2a1a10]' : 'hover:!bg-[#15110d]'}`}
          >
            <span
              className="staff-serif text-3xl leading-none tabular-nums sm:text-4xl"
              style={{ color: lit ? meta.color : '#7d6c60' }}
            >
              {unknown ? '–' : count.toLocaleString()}
            </span>
            <span className="staff-mono mt-2 text-[11px] font-bold uppercase leading-tight tracking-wide text-[#b9a89a]">
              {unknown ? 'Roster not loaded' : meta.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
