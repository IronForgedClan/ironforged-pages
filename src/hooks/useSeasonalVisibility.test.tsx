/** Tests that useSeasonalVisibility returns the sign-ups flag as state, so the navbar re-renders on it. */
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSeasonalVisibility } from '@/hooks/useSeasonalVisibility';

afterEach(() => vi.unstubAllGlobals());

describe('useSeasonalVisibility', () => {
  it('returns the sign-ups flag as state, so a change to it alone re-renders the navbar', async () => {
    window.localStorage.setItem('ironforged_seasonal_visibility_scope', 'member');
    window.localStorage.setItem('ironforged_seasonal_signups', '0');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ visibility_scope: 'member', event_type: 'delve', signups: true }),
            { status: 200 },
          ),
      ),
    );
    const { result } = renderHook(() => useSeasonalVisibility());
    expect(result.current.signups).toBe(false);
    await waitFor(() => expect(result.current.signups).toBe(true));
  });
});
