/**
 * /forge: prototype of the forge as a 3D room you move through.
 * Public (site.home); not linked from navigation.
 */
import { useEffect, useMemo, useState } from 'react';

import { ForgeScene, VIEWPOINTS } from '@/components/forge3d/ForgeScene';
import { StaffForgeCanvas } from '@/components/staff/StaffForgeCanvas';

/** WebGL can be absent or blocked; find out once rather than every render. */
function useWebGL() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      setOk(Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl')));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

/**
 * Prototype: the forge as a room you move through rather than a picture behind
 * the text. The furnace is the same traced polygons the 2D canvas draws,
 * extruded into solids, so it is recognisably the same forge.
 *
 * Not linked from navigation. /one is still the staged public surface.
 */
export default function ForgePrototypePage() {
  const [index, setIndex] = useState(0);
  const webgl = useWebGL();
  const still = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const view = VIEWPOINTS[index];
  // ?debug=1 renders the cache model untouched, to read its shape
  const debug = new URLSearchParams(window.location.search).get('debug') === '1';

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        setIndex((i) => Math.min(VIEWPOINTS.length - 1, i + 1));
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative h-[100svh] overflow-hidden bg-[#0b0806] text-[#f4ece1]">
      <div className="absolute inset-0 z-0">
        {webgl === false ? (
          // no WebGL: the flat furnace is still a furnace
          <StaffForgeCanvas
            fit={0.82}
            mood={view.heat}
            emberScale={view.heat}
            className="public-forge"
          />
        ) : webgl ? (
          <ForgeScene view={view} still={still} debug={debug} />
        ) : null}
      </div>

      <nav
        className="absolute left-3 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-4 sm:left-6"
        aria-label="Viewpoints"
      >
        {VIEWPOINTS.map((entry, key) => (
          <button
            key={entry.id}
            type="button"
            aria-label={entry.label}
            aria-current={key === index ? 'true' : undefined}
            onClick={() => setIndex(key)}
            className="group flex items-center gap-3 py-1"
          >
            <span
              className={`block h-px transition-all duration-300 ${
                key === index
                  ? 'w-10 bg-[#ffc663]'
                  : 'w-5 bg-white/30 group-hover:w-8 group-hover:bg-white/70 group-focus-visible:w-8'
              }`}
            />
            <span
              className={`whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.2em] transition-opacity duration-300 ${
                key === index
                  ? 'text-[#ffc663] opacity-100'
                  : 'text-white/70 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {entry.label}
            </span>
          </button>
        ))}
      </nav>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/80 to-transparent px-6 pb-8 pt-20 sm:px-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ff5c1a]">
          prototype &middot; three.js + react three fiber
        </p>
        <p className="mt-2 max-w-[52ch] text-sm text-white/70">
          The same furnace the 2D canvas draws, extruded into solids. The ladder moves the camera
          through one room rather than swapping one backdrop for another. Arrow keys work too.
        </p>
      </div>
    </div>
  );
}
