/** Icon cell for a Delve task: shows the item icon; click to search OSRS items by name and pick one. */
import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { staffSurface } from '@/components/staff/staffTheme';
import { delveIconUrl, searchDelveItems } from '@/lib/delve';

export function DelveItemPicker({
  itemId,
  label,
  disabled,
  onPick,
}: {
  itemId: number | null | undefined;
  /** Task title, for labels. */
  label: string;
  disabled?: boolean;
  /** A picked item id, or null to remove the icon. */
  onPick: (itemId: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Array<{ id: number; name: string }>>([]);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);

  // Search 250 ms after typing stops; the API answers from its cached item list.
  useEffect(() => {
    if (!open || q.trim().length < 2) {
      setResults([]);
      return;
    }
    let live = true;
    const t = window.setTimeout(() => {
      searchDelveItems(q.trim())
        .then((r) => live && (setResults(r), setError('')))
        .catch((e) => live && setError(e instanceof Error ? e.message : 'Search failed'));
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [q, open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const pick = (id: number | null) => {
    onPick(id);
    setOpen(false);
    setQ('');
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={itemId != null ? `Change icon for ${label}` : `Add icon for ${label}`}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-11 w-11 items-center justify-center border border-[var(--if-edge)] hover:bg-[var(--if-button)] disabled:opacity-40 ${staffSurface.focusRing}`}
      >
        {itemId != null ? (
          <img
            src={delveIconUrl(itemId)}
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 object-contain [image-rendering:pixelated]"
          />
        ) : (
          <ImagePlus className="h-4 w-4 text-[var(--if-text-dim)]" />
        )}
      </button>
      {open ? (
        <div className="staff-sheet absolute left-0 top-12 z-20 w-72 p-2 shadow-lg">
          <input
            autoFocus
            aria-label={`Search items for ${label}`}
            placeholder="Item name, e.g. shears"
            className={`${staffSurface.input} min-h-11`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          />
          {error ? (
            <p role="alert" className="mt-1 text-xs text-[#f07178]">
              {error}
            </p>
          ) : null}
          <ul className="mt-1 max-h-64 overflow-y-auto">
            {results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => pick(r.id)}
                  className="flex min-h-11 w-full items-center gap-2 px-2 text-left text-sm text-[var(--if-text)] hover:bg-[var(--if-button)]"
                >
                  {/* No thumbnails here: each would make the API fetch an icon from the Wiki for an item
                      nobody picked. Only picked items are fetched (once each). */}
                  <span className="min-w-0 truncate">{r.name}</span>
                  <span className={`${staffSurface.mono} ml-auto`}>{r.id}</span>
                </button>
              </li>
            ))}
          </ul>
          {itemId != null ? (
            <button
              type="button"
              onClick={() => pick(null)}
              className="mt-1 min-h-11 w-full text-left text-sm text-[#f07178]"
            >
              Remove icon
            </button>
          ) : null}
          <p className={`${staffSurface.mono} mt-1`}>
            Tradeable items only. The RuneLite panel draws the same item.
          </p>
        </div>
      ) : null}
    </div>
  );
}
