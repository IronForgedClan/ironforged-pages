/** One Delve board cell, rendered by DelveBoardPage and StaffDelveLivePage. */
import { AlertCircle, Check, Clock, Lock } from 'lucide-react';
import { delveIconUrl, type DelveTile as Tile } from '@/lib/delve';

/**
 * One board cell, drawn as an inventory slot in the site's OSRS chrome (styles: `.if-delve-*` in
 * styles/layout/delve-changelog.css). State is carried by shape, glyph and colour together (WCAG 1.4.1): locked is a
 * sunken slot with a padlock, open a raised button with the orange edge, pending a dashed cyan edge and a
 * clock, completed a sunken slot with a green check and a greyed icon.
 * With onOpen, every tile but a locked one is a button (open ones to claim, the rest to see their submissions);
 * without it (staff live view) none is. Locked tiles carry no task text or icon: the member API sends them
 * without a task or progress. Multi-count tiles that aren't complete show "approved/required", and an open
 * tile with claims waiting for review gets the pending clock too. `onPeek` reports mouse hover and keyboard
 * focus (with the tile's element) and their end (null), for the board's summary card. An open tile whose
 * claims were rejected, with none waiting, gets a red alert mark so players know to look why.
 */
export function DelveTile({
  tile,
  onOpen,
  selected = false,
  onPeek,
  rejected = 0,
}: {
  tile: Tile;
  onOpen?: (t: Tile) => void;
  /** The tile whose task panel is open. */
  selected?: boolean;
  onPeek?: (t: Tile, el: HTMLElement | null) => void;
  /** How many of the team's claims on this tile were rejected. */
  rejected?: number;
}) {
  const p = tile.progress;
  const counted =
    p && p.required > 1 && tile.state !== 'completed' ? `${p.approved}/${p.required}` : null;
  const waiting = tile.state === 'open' ? (p?.pending ?? 0) + (p?.pet === 'pending' ? 1 : 0) : 0;
  const label = `Row ${tile.row}, column ${tile.col + 1}, ${tile.state}${counted ? `, ${counted} approved` : ''}${
    waiting ? `, ${waiting} waiting review` : ''
  }${tile.state === 'open' && rejected ? `, ${rejected} rejected` : ''}`;
  const itemId = tile.state === 'locked' ? null : tile.task?.item_id;
  const cls = `if-delve-tile is-${tile.state}${selected ? ' is-selected' : ''}`;
  // Not on touch: the tap opens the panel, and a card left behind would cover the board.
  const peek = onPeek && {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) =>
      e.pointerType !== 'touch' && onPeek(tile, e.currentTarget),
    onPointerLeave: () => onPeek(tile, null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => onPeek(tile, e.currentTarget),
    onBlur: () => onPeek(tile, null),
  };
  const body = (
    <>
      {tile.state === 'locked' ? (
        <Lock
          aria-hidden
          className="h-3.5 w-3.5"
          style={{ color: 'var(--if-text-dim)', opacity: 0.5 }}
        />
      ) : null}
      {itemId != null ? (
        <img src={delveIconUrl(itemId)} alt="" width={32} height={32} loading="lazy" />
      ) : null}
      {counted && tile.state !== 'locked' ? (
        <span className="if-delve-count">{counted}</span>
      ) : null}
      {tile.state === 'completed' ? (
        <Check
          aria-hidden
          strokeWidth={4}
          className="if-delve-mark"
          style={{ color: 'var(--if-quest-done)' }}
        />
      ) : null}
      {tile.state === 'open' && rejected && !waiting ? (
        <AlertCircle
          aria-hidden
          strokeWidth={3}
          className="if-delve-mark"
          style={{ color: 'var(--if-quest-none)' }}
        />
      ) : null}
      {tile.state === 'pending' || waiting ? (
        <Clock
          aria-hidden
          strokeWidth={3}
          className="if-delve-mark"
          style={{ color: 'var(--if-osrs-cyan)' }}
        />
      ) : null}
    </>
  );
  if (onOpen && tile.state !== 'locked') {
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        title={onPeek ? undefined : tile.task?.title}
        className={cls}
        onClick={() => onOpen(tile)}
        {...peek}
      >
        {body}
      </button>
    );
  }
  return (
    <div
      role="img"
      aria-label={label}
      title={onPeek || tile.state === 'locked' ? undefined : tile.task?.title}
      className={cls}
      {...peek}
    >
      {body}
    </div>
  );
}
