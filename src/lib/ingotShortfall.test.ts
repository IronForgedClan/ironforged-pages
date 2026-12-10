/** Tests for the ingot shortfall conditions and the session flag. */
import { beforeEach, describe, expect, it } from 'vitest';
import { ingotShortfall, markShortfallHandled, shortfallHandled } from '@/lib/ingotShortfall';
import type { SignupMe } from '@/lib/seasonalSignups';

const make = (over: Record<string, unknown> = {}, window: SignupMe['window'] = 'open') =>
  ({
    window,
    event: {
      name: 'Delve',
      starts_at: '',
      signups_open_at: null,
      signups_close_at: '2026-12-20T00:00:00Z',
      cost: 500,
    },
    status: {
      eligible: true,
      signed_up_at: '2026-12-01T00:00:00Z',
      ingots: 120,
      ingots_synced_at: null,
      cost: 500,
      group: null,
      invites: [],
      ...over,
    },
  }) as SignupMe;

describe('ingotShortfall', () => {
  it('reports the gap when signed up, open and below the cost', () => {
    expect(ingotShortfall(make())).toEqual({
      ingots: 120,
      cost: 500,
      short: 380,
      closesAt: '2026-12-20T00:00:00Z',
    });
  });

  it.each([
    ['ingots unknown', make({ ingots: null })],
    ['not signed up', make({ signed_up_at: null })],
    ['balance covers the cost', make({ ingots: 500 })],
    ['window closed', make({}, 'closed')],
    ['window not open yet', make({}, 'before')],
    ['status hidden', { ...make(), status: null } as SignupMe],
    ['nothing loaded', null],
  ])('is null when %s', (_name, me) => {
    expect(ingotShortfall(me)).toBeNull();
  });

  it('closesAt is null when the event has no close time', () => {
    const me = make();
    me.event!.signups_close_at = null;
    expect(ingotShortfall(me)?.closesAt).toBeNull();
  });
});

describe('session flag', () => {
  beforeEach(() => window.sessionStorage.clear());
  it('is unset until marked', () => {
    expect(shortfallHandled()).toBe(false);
    markShortfallHandled();
    expect(shortfallHandled()).toBe(true);
  });
});
