/** Tests for the public seasonal teams page: every published team with its members, and the empty state. */
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));

function roster(teams: unknown[]) {
  const fetch = vi.fn(async (_url: RequestInfo | URL) => new Response(JSON.stringify({ teams })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

// The page's fetch cache lives at module level, so each test loads a fresh copy.
beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

async function show() {
  const { default: Page } = await import('@/pages/seasonal/SeasonalTeamsDashboardPage');
  render(<Page />);
}

describe('SeasonalTeamsDashboardPage', () => {
  it('lists every team with its members, naming unnamed teams by slot', async () => {
    const fetch = roster([
      { slot: 1, name: 'Ember', color: '#ff0000', members: ['Zezima', 'Lynx Titan'] },
      { slot: 2, name: null, color: null, members: ['B0aty'] },
    ]);
    await show();
    const ember = await screen.findByRole('region', { name: 'Ember' });
    expect(within(ember).getByText('Zezima')).toBeTruthy();
    expect(within(ember).getByText('2 players')).toBeTruthy();
    const second = screen.getByRole('region', { name: 'Team 2' });
    expect(within(second).getByText('B0aty')).toBeTruthy();
    expect(within(second).getByText('1 player')).toBeTruthy();
    // The members route, not the plugin roster, which needs the event key.
    expect(String(fetch.mock.calls[0][0])).toContain('/clan/seasonal-event/delve/teams');
  });

  it('says when no teams are published yet', async () => {
    roster([]);
    await show();
    expect(await screen.findByText(/haven’t been announced/)).toBeTruthy();
  });
});
