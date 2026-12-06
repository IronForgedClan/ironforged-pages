/** Tests outletKey: which route changes keep a nested console outlet mounted. */
import { describe, expect, it } from 'vitest';
import { outletKey } from './AnimatedOutlet';

describe('outletKey', () => {
  it('keeps the seasonal console mounted across its sections', () => {
    expect(outletKey('/staff/seasonal/config')).toBe(outletKey('/staff/seasonal/delve/live'));
    expect(outletKey('/staff/seasonal')).toBe(outletKey('/staff/seasonal/teams'));
  });
  it('keeps the events console mounted across its sections', () => {
    expect(outletKey('/staff/events/calendar')).toBe(outletKey('/staff/events/parser'));
    expect(outletKey('/staff/events')).toBe(outletKey('/staff/events/photos'));
  });
  it('still re-keys other staff pages per path', () => {
    expect(outletKey('/staff/discord')).not.toBe(outletKey('/staff/leadership'));
    expect(outletKey('/staff/seasonal-ish')).toBe('/staff/seasonal-ish');
    expect(outletKey('/staff/events-ish')).toBe('/staff/events-ish');
  });
});
