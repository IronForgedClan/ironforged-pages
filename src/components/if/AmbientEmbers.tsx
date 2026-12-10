/**
 * Sparse embers drifting up behind every page except the home page, whose hero already has its
 * own (HeroEmbers). Pure CSS motion (styles/site/ambient.css), so there is no frame loop to pause
 * when the tab is hidden. Mounted once by AppLayout in App.tsx.
 */
import type { CSSProperties } from 'react';
import { useForgeTheme } from '@/contexts/ForgeThemeContext';

/** Upper bound; ambient.css shows fewer on phones and `--if-ambient-embers` scales their brightness. */
const COUNT = 14;

/**
 * Per-ember path, spread by the golden ratio so embers never line up and the layout is the same
 * on every load (no Math.random, so nothing jumps between renders). Negative delays start each
 * ember part-way up its climb instead of the whole set rising from the bottom together.
 */
const EMBERS = Array.from({ length: COUNT }, (_, i) => {
  const spread = (i * 0.618034) % 1;
  return {
    '--x': `${(spread * 96 + 2).toFixed(1)}%`,
    '--size': `${2 + (i % 3)}px`,
    '--rise': `${16 + ((i * 7) % 11)}s`,
    '--delay': `${-((i * 2.3) % 18).toFixed(1)}s`,
    '--sway': `${((i % 5) - 2) * 14}px`,
  } as CSSProperties;
});

/** Fixed, click-through ember layer; renders nothing when `off` or the user prefers reduced motion. */
export function AmbientEmbers({ off }: { off: boolean }) {
  const { theme } = useForgeTheme();
  if (off || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  return (
    <div
      aria-hidden
      data-testid="ambient-embers"
      className={`ambient-embers fixed inset-0 pointer-events-none -z-10${
        theme === 'frost' ? ' ambient-embers--frost' : ''
      }`}
    >
      {EMBERS.map((style, i) => (
        <span key={i} className="ambient-embers__ember" style={style} />
      ))}
    </div>
  );
}
