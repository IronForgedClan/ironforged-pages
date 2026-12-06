/** One Delve board cell, rendered by DelveBoardPage and StaffDelveLivePage. */
import { Check, Clock, Lock } from 'lucide-react';
import { delveIconUrl, type DelveTile as Tile } from '@/lib/delve';

/**
 * One board cell, drawn as an inventory slot in the site's OSRS chrome (styles: `.if-delve-*` in
 * styles/layout/delve-changelog.css). State is carried by shape, glyph and colour together (WCAG 1.4.1): locked is a
 * sunken slot with a padlock, open a raised button with the orange edge, pending a dashed cyan edge and a
 * clock, completed a sunken slot with a green check and a greyed icon.
 * Only open tiles are buttons. Locked tiles carry no task text or icon: the member API sends them without a
 * task or progress. Multi-count tiles that aren't complete show "approved/required".
 */
export function DelveTile({
  tile,
  onOpen,
  selected = false,
}: {
  tile: Tile;
  onOpen: (t: Tile) => void;
  /** The tile whose task panel is open. */
  selected?: boolean;
}) {
  const p = tile.progress;
  const counted =
    p && p.required > 1 && tile.state !== 'completed' ? `${p.approved}/${p.required}` : null;
  const label = `Row ${tile.row}, column ${tile.col + 1}, ${tile.state}${counted ? `, ${counted} approved` : ''}`;
  const itemId = tile.state === 'locked' ? null : tile.task?.item_id;
  const cls = `if-delve-tile is-${tile.state}${selected ? ' is-selected' : ''}`;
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
      {tile.state === 'pending' ? (
        <Clock
          aria-hidden
          strokeWidth={3}
          className="if-delve-mark"
          style={{ color: 'var(--if-osrs-cyan)' }}
        />
      ) : null}
    </>
  );
  if (tile.state === 'open') {
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        title={tile.task?.title}
        className={cls}
        onClick={() => onOpen(tile)}
      >
        {body}
      </button>
    );
  }
  return (
    <div
      role="img"
      aria-label={label}
      title={tile.state === 'locked' ? undefined : tile.task?.title}
      className={cls}
    >
      {body}
    </div>
  );
}
