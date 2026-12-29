/**
 * Hover summary card for a Delve tile, shown by DelveBoardPage while the mouse is over a tile or it has
 * keyboard focus: the task, row points, progress, and who sent claims (or, on a tile with pieces, each piece
 * and whether it is approved, waiting or still needed). Fixed to the screen above the tile
 * (below it near the top edge) so the board's sideways scroll can't clip it. Not interactive.
 */
import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import {
  delvePartStatus,
  delveRowPointsLabel,
  type DelveSubmission,
  type DelveTile,
} from '@/lib/delve';

const CARD_W = 260;
const SENDERS_SHOWN = 3;

const STATE = {
  locked: { label: 'Locked', color: 'var(--if-text-dim)' },
  open: { label: 'Open', color: 'var(--if-osrs-orange)' },
  pending: { label: 'Waiting on review', color: 'var(--if-osrs-cyan)' },
  completed: { label: 'Complete', color: 'var(--if-quest-done)' },
} as const;

export function DelveTilePeek({
  tile,
  submissions,
  rect,
}: {
  tile: DelveTile;
  /** This tile's pending and approved claims, newest first. */
  submissions: DelveSubmission[];
  /** The tile's box on screen. */
  rect: DOMRect;
}) {
  const p = tile.progress;
  const state = STATE[tile.state];
  const above = rect.top > 220;
  const left = Math.min(
    Math.max(8, rect.left + rect.width / 2 - CARD_W / 2),
    window.innerWidth - CARD_W - 8,
  );
  const waiting = (p?.pending ?? 0) + (p?.pet === 'pending' ? 1 : 0);
  const progress =
    p && p.required > 1
      ? `${p.approved}/${p.required} approved${waiting ? ` · ${waiting} waiting` : ''}`
      : null;
  const active = submissions.filter((s) => s.status !== 'rejected');
  const rejected = submissions.length - active.length;
  const shown = active.slice(0, SENDERS_SHOWN);
  const more = active.length - shown.length;
  const pieces = tile.task?.parts?.length ? delvePartStatus(tile.task.parts, submissions) : null;
  const meta = [`Row ${tile.row}`, delveRowPointsLabel(tile.row)].filter(Boolean).join(' · ');

  return createPortal(
    <div
      role="tooltip"
      className="if-theme pointer-events-none fixed z-50 flex flex-col gap-1.5 border-2 border-black p-3 text-sm"
      style={{
        width: CARD_W,
        left,
        top: above ? rect.top - 8 : rect.bottom + 8,
        transform: above ? 'translateY(-100%)' : undefined,
        background: 'rgb(30, 25, 20)',
        boxShadow: 'inset 1px 1px 0 var(--if-stone-hi), 0 8px 24px rgba(0,0,0,0.6)',
        fontFamily: 'var(--if-font-body)',
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span style={{ fontFamily: 'var(--if-font-ui)', color: state.color }}>{state.label}</span>
        <span style={{ color: 'var(--if-text-muted)' }}>{meta}</span>
      </div>
      {tile.state === 'locked' ? (
        <p style={{ color: 'var(--if-text-muted)' }}>
          Opens when a tile beside it is done, or every tile above it.
        </p>
      ) : (
        <>
          <p className="text-base leading-snug" style={{ color: 'var(--if-osrs-yellow)' }}>
            {tile.task?.title}
          </p>
          {progress ? <p>{progress}</p> : null}
          {pieces ? (
            <ul className="flex flex-col gap-0.5">
              {pieces.slice(0, 8).map((p, i, shown) => {
                const state = p.full && !p.pending ? 'approved' : p.pending ? 'waiting' : 'needed';
                const or = i > 0 && (p.option ?? 0) !== (shown[i - 1].option ?? 0);
                return (
                  <Fragment key={p.name}>
                    {or ? <li style={{ color: 'var(--if-osrs-orange)' }}>or</li> : null}
                    <li className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className="inline-block h-2 w-2 shrink-0"
                        style={{
                          background:
                            state === 'approved'
                              ? 'var(--if-quest-done)'
                              : state === 'waiting'
                                ? 'var(--if-osrs-cyan)'
                                : 'var(--if-stone-hi)',
                        }}
                      />
                      <span className="min-w-0 truncate">
                        {p.count > 1 ? `${p.name} (${p.approved + p.pending}/${p.count})` : p.name}
                      </span>
                      <span className="ml-auto shrink-0" style={{ color: 'var(--if-text-dim)' }}>
                        {state}
                      </span>
                    </li>
                  </Fragment>
                );
              })}
              {pieces.length > 8 ? (
                <li style={{ color: 'var(--if-text-dim)' }}>{`+${pieces.length - 8} more`}</li>
              ) : null}
            </ul>
          ) : shown.length ? (
            <ul className="flex flex-col gap-0.5">
              {shown.map((s) => (
                <li key={s.id} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="inline-block h-2 w-2 shrink-0"
                    style={{
                      background:
                        s.status === 'approved' ? 'var(--if-quest-done)' : 'var(--if-osrs-cyan)',
                    }}
                  />
                  <span className="min-w-0 truncate">{s.rsn}</span>
                  <span className="ml-auto shrink-0" style={{ color: 'var(--if-text-dim)' }}>
                    {s.status === 'approved' ? 'approved' : 'waiting'}
                  </span>
                </li>
              ))}
              {more > 0 ? <li style={{ color: 'var(--if-text-dim)' }}>{`+${more} more`}</li> : null}
            </ul>
          ) : tile.state === 'open' ? (
            <p style={{ color: 'var(--if-text-dim)' }}>Nobody has sent one yet.</p>
          ) : null}
          {rejected ? (
            <p style={{ color: 'var(--if-quest-none)' }}>
              {`${rejected} rejected · open the tile to see why`}
            </p>
          ) : null}
          <p style={{ color: 'var(--if-text-dim)' }}>
            {tile.state === 'open' ? 'Click to claim' : 'Click for details'}
          </p>
        </>
      )}
    </div>,
    document.body,
  );
}
