/** Tests for the seasonal Teams page: your own team leads, the rest sit beside it, and the empty state. */
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { rsn: 'lynx_titan' } }),
}));

const TEAMS = [
  { slot: 1, name: 'Ember', color: '#ff0000', members: ['Zezima', 'B0aty'] },
  { slot: 2, name: null, color: null, members: ['Lynx Titan', 'Woox', 'Framed'] },
];

function roster(yourSlot: number | null, teams: unknown[] = TEAMS) {
  const fetch = vi.fn(
    async (_url: RequestInfo | URL) => new Response(JSON.stringify({ teams, your_slot: yourSlot })),
  );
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
  it('leads with your team, marks you, and lists the others beside it', async () => {
    const fetch = roster(2);
    await show();
    const mine = await screen.findByRole('region', { name: 'Your team' });
    expect(within(mine).getByRole('heading', { name: 'Team 2' })).toBeTruthy();
    expect(within(mine).getByText('3 players')).toBeTruthy();
    // RSNs match loosely, as in game: case, spaces and underscores don't matter.
    expect(within(mine).getByText('Lynx Titan').closest('li')?.textContent).toContain('You');
    const others = screen.getByRole('region', { name: 'Other teams' });
    expect(within(others).getByRole('heading', { name: 'Ember' })).toBeTruthy();
    expect(within(others).getByText('Zezima · B0aty')).toBeTruthy();
    expect(within(others).queryByText(/Woox/)).toBeNull();
    // The members route, not the plugin roster, which needs the event key.
    expect(String(fetch.mock.calls[0][0])).toContain('/clan/seasonal-event/delve/teams');
  });

  it('shows every team when you are not on one', async () => {
    roster(null);
    await show();
    expect(await screen.findByText(/You’re not on a team/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Your team' })).toBeNull();
    const all = screen.getByRole('region', { name: 'Teams' });
    expect(within(all).getByRole('heading', { name: 'Ember' })).toBeTruthy();
    expect(within(all).getByRole('heading', { name: 'Team 2' })).toBeTruthy();
  });

  it('says when no teams are published yet', async () => {
    roster(null, []);
    await show();
    expect(await screen.findByText(/haven’t been announced/)).toBeTruthy();
  });
});
