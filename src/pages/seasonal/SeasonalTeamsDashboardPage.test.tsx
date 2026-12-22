/** Tests for the public seasonal teams page: every published team with its members, and the empty state. */
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));

function roster(teams: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ ok: true, event_id: 'secret', teams }))),
  );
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
    roster([
      { slot: 1, key: 'a', name: 'Ember', color: '#ff0000', members: ['Zezima', 'Lynx Titan'] },
      { slot: 2, key: null, name: null, color: null, members: ['B0aty'] },
    ]);
    await show();
    const ember = await screen.findByRole('region', { name: 'Ember' });
    expect(within(ember).getByText('Zezima')).toBeTruthy();
    expect(within(ember).getByText('2 players')).toBeTruthy();
    const second = screen.getByRole('region', { name: 'Team 2' });
    expect(within(second).getByText('B0aty')).toBeTruthy();
    expect(within(second).getByText('1 player')).toBeTruthy();
    expect(screen.queryByText('secret')).toBeNull();
  });

  it('says when no teams are published yet', async () => {
    roster([]);
    await show();
    expect(await screen.findByText(/haven’t been announced/)).toBeTruthy();
  });
});
