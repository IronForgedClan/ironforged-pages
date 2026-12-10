/** Auto / On / Off switch for the foldable layout. Used by the side tabs and /debug/viewport. */
import { useState } from 'react';
import { useFoldable } from '@/hooks/useFoldable';
import type { FoldOverride } from '@/lib/foldable/classify';
import { readOverride, setFoldOverride, type FoldWindow } from '@/lib/foldable/watcher';

const CHOICES: Array<[FoldOverride, string]> = [
  ['auto', 'Auto'],
  ['on', 'On'],
  ['off', 'Off'],
];

/**
 * The Auto / On / Off switch for the foldable layout. With `onlyOnFoldables` it renders nothing unless the
 * device is treated as a foldable or the owner has already overridden it (so Off can always be undone).
 */
export function FoldLayoutSwitch({ onlyOnFoldables = false }: { onlyOnFoldables?: boolean }) {
  const fold = useFoldable();
  const [choice, setChoice] = useState<FoldOverride>(() =>
    readOverride(window as unknown as FoldWindow),
  );
  if (onlyOnFoldables && choice === 'auto' && (!fold || fold.display === 'none')) return null;

  return (
    <div role="group" aria-label="Fold layout" className="flex flex-wrap items-center gap-2">
      <span className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
        Fold layout
      </span>
      {CHOICES.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={choice === value}
          onClick={() => {
            setFoldOverride(value);
            setChoice(value);
          }}
          className={`min-h-[44px] min-w-[56px] border-2 bg-[var(--if-void)] px-3 [font-family:var(--if-font-ui)] ${
            choice === value
              ? 'if-breathe border-[var(--if-osrs-yellow)] text-[var(--if-osrs-yellow)]'
              : 'border-black text-[var(--if-text-muted)]'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
