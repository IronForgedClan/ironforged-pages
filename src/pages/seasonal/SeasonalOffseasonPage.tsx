/**
 * Static `/seasonal-event` page shown while no seasonal event is published.
 *
 * Rendered whenever the active event is not a Delve event; the route guard is site.seasonal-event
 * (see DelveBoardPage). The page itself is inert: no API calls and no auth checks of its own.
 */

import { Link } from 'react-router-dom';
import { Swords } from 'lucide-react';

/** Clan Discord invite, same target used by the footer and home page. */
const DISCORD_INVITE = 'https://discord.gg/ironforged';

/**
 * Offseason placeholder for the seasonal event route.
 *
 * @returns The static "no seasonal event" page element.
 */
export function SeasonalOffseasonPage() {
  return (
    <div className="min-h-screen bg-transparent py-8">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <header className="mb-2">
          <div className="mb-2 flex items-center gap-3">
            <Swords className="h-8 w-8 shrink-0 text-amber-400" aria-hidden />
            <h1 className="text-3xl font-bold text-white">Seasonal Event</h1>
          </div>
          <p className="text-stone-400">Clan-wide seasonal competitions.</p>
        </header>

        <div className="mt-8 flex flex-col items-center justify-center border border-[#5c4037]/50 bg-black/25 px-6 py-12 text-center">
          <p className="text-base font-medium text-[#ffe2d8]">
            No seasonal event is running right now.
          </p>
          <p className="mt-2 max-w-sm text-sm text-[#cfa194]">
            War of the Titans has ended. The next season will show up here when it starts.
          </p>
          <p className="mt-6 max-w-sm text-sm text-[#cfa194]">
            In the meantime, head back to the{' '}
            <Link to="/" className="text-amber-300 underline-offset-2 hover:underline">
              main site
            </Link>{' '}
            or watch for the announcement in{' '}
            <a
              href={DISCORD_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 underline-offset-2 hover:underline"
            >
              Discord
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
