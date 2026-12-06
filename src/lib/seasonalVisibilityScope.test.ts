/**
 * seasonalVisibilityScope: where the navbar's seasonal entry points, and the cached sign-ups flag.
 */

import { describe, expect, it } from 'vitest';
import {
  readCachedSeasonalSignups,
  seasonalNavTarget,
  writeCachedSeasonalSignups,
} from '@/lib/seasonalVisibilityScope';

const nav = (board: boolean, signups: boolean, seasonalStaff = false) =>
  seasonalNavTarget({ board, signups, seasonalStaff });

describe('seasonal navbar entry: shown when any seasonal page is viewable', () => {
  it('goes to the board when the viewer can see it', () => {
    expect(nav(true, false)).toBe('/seasonal-event');
    expect(nav(true, true, true)).toBe('/seasonal-event');
  });
  it('falls back to sign-ups when the event takes sign-ups', () => {
    expect(nav(false, true)).toBe('/seasonal-signup');
  });
  it('seasonal staff get sign-ups even before dates are set (they can see that page to set it up)', () => {
    expect(nav(false, false, true)).toBe('/seasonal-signup');
  });
  it('is hidden when no seasonal page is viewable', () => {
    expect(nav(false, false)).toBeNull();
  });
  it('remembers whether sign-ups exist, defaulting to no', () => {
    window.localStorage.clear();
    expect(readCachedSeasonalSignups()).toBe(false);
    writeCachedSeasonalSignups(true);
    expect(readCachedSeasonalSignups()).toBe(true);
    writeCachedSeasonalSignups('yes');
    expect(readCachedSeasonalSignups()).toBe(false);
  });
});
