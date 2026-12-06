/**
 * Nested route outlet with a soft enter animation and a local Suspense boundary
 * so staff/seasonal shells stay mounted while a lazy child chunk loads.
 */

import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

/**
 * Lightweight pending state for nested lazy routes — does not blank the shell.
 *
 * @returns Subtle in-pane pending indicator.
 */
function OutletPending() {
  return <div className="forge-outlet-pending" aria-busy="true" aria-label="Loading page" />;
}

/** Workspaces that render their own persistent shell: sections inside them must not remount it. */
const PERSISTENT_SHELLS = ['/staff/seasonal', '/staff/events'];

/**
 * Remount key for the outlet: the path, except inside a persistent shell (the Seasonal console), where every
 * section shares the shell's key so its header, rail and loaded data survive a section switch.
 */
export function outletKey(pathname: string): string {
  return PERSISTENT_SHELLS.find((p) => pathname === p || pathname.startsWith(`${p}/`)) ?? pathname;
}

/**
 * Renders the matched child route with a short fade/slide enter on each navigation.
 *
 * @param props.keyFor - How a path maps to a remount key (default {@link outletKey}). A shell's own inner
 *   outlet passes the identity, so its sections still animate in.
 * @returns Animated outlet element.
 */
export function AnimatedOutlet({
  keyFor = outletKey,
}: { keyFor?: (pathname: string) => string } = {}) {
  const location = useLocation();

  return (
    <div key={keyFor(location.pathname)} className="forge-outlet-enter min-h-0 w-full flex-1">
      <Suspense fallback={<OutletPending />}>
        <Outlet />
      </Suspense>
    </div>
  );
}
