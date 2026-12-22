/** Tests SeasonalTile, the homepage Seasonal tab: sign-up and event overview views. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SeasonalTile } from '@/components/seasonal/SeasonalTile';
import { fetchSignupMe } from '@/lib/seasonalSignups';
import { DelveApiError, fetchDelveBoard } from '@/lib/delve';

let boardAllowed = true;
let signupsOn = true;
vi.mock('@/lib/features', async (orig) => ({
  ...(await orig<typeof import('@/lib/features')>()),
  get SIGNUPS_ENABLED() {
    return signupsOn;
  },
}));
vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ canAccessRoute: () => boardAllowed }),
}));
vi.mock('@/lib/seasonalSignups', () => ({ fetchSignupMe: vi.fn() }));
vi.mock('@/pages/seasonal/DelveMokiCanvas', () => ({
  DelveMokiCanvas: () => <div data-testid="doom" />,
}));
vi.mock('@/lib/delve', async (orig) => ({
  ...(await orig<typeof import('@/lib/delve')>()),
  fetchDelveBoard: vi.fn(),
}));

const H = 3600e3;
const event = {
  name: 'Delve Reforged',
  starts_at: '2026-12-27T15:00:00Z',
  signups_open_at: '2026-12-02T15:00:00Z',
  signups_close_at: new Date(Date.now() + 3 * 24 * H + 4 * H + 60e3).toISOString(),
  cost: 50000,
};
const status = {
  eligible: true,
  signed_up_at: null,
  ingots: 1,
  ingots_synced_at: null,
  cost: 50000,
  group: null,
  invites: [],
};
const me = (window: string, over = {}) =>
  ({ window, event, status: { ...status, ...over } }) as never;
const tile = (row: number, state: string) => ({ row, col: 0, state }) as never;

const show = () =>
  render(
    <MemoryRouter>
      <SeasonalTile />
    </MemoryRouter>,
  );

describe('SeasonalTile', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    boardAllowed = true;
    signupsOn = true;
  });

  it('with sign-ups switched off: Sign-ups is greyed out and it opens on the overview', async () => {
    signupsOn = false;
    vi.mocked(fetchSignupMe).mockResolvedValue(me('open'));
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      state: 'not_started',
      starts_at: event.starts_at,
    } as never);
    show();
    expect(await screen.findByText(/^Event starts /)).toBeTruthy();
    const tab = screen.getByRole('tab', { name: 'Sign-ups' });
    expect((tab as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('link', { name: /sign-ups/i })).toBeNull();
  });

  it('asks signed-out visitors to sign in', async () => {
    vi.mocked(fetchSignupMe).mockRejectedValue(new DelveApiError('Not authenticated', 401));
    show();
    expect(await screen.findByText('Sign in to see the seasonal event')).toBeTruthy();
  });

  it('says so when there is no event', async () => {
    vi.mocked(fetchSignupMe).mockRejectedValue(new DelveApiError('No seasonal event', 404));
    show();
    expect(await screen.findByText('No seasonal event right now.')).toBeTruthy();
  });

  it('before sign-ups: opening time and a link to sign-ups', async () => {
    vi.mocked(fetchSignupMe).mockResolvedValue(me('before'));
    show();
    expect(await screen.findByText('Delve Reforged')).toBeTruthy();
    expect(screen.getByText(/^Sign-ups open /)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See sign-ups' }).getAttribute('href')).toBe(
      '/seasonal-signup',
    );
  });

  it('opens on Sign-ups while they are open; Event overview shows the start date', async () => {
    vi.mocked(fetchSignupMe).mockResolvedValue(me('open'));
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      state: 'not_started',
      starts_at: event.starts_at,
    });
    show();
    expect(
      (await screen.findByRole('tab', { name: 'Sign-ups' })).getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Event overview' }));
    expect(await screen.findByText(/^Event starts /)).toBeTruthy();
  });

  it('sign-ups open: time left, your party and waiting invites', async () => {
    vi.mocked(fetchSignupMe).mockResolvedValue(
      me('open', {
        signed_up_at: 'x',
        group: {
          id: 'g',
          is_leader: true,
          members: [
            { rsn: 'A', state: 'leader' },
            { rsn: 'B', state: 'accepted' },
            { rsn: 'C', state: 'accepted' },
            { rsn: 'D', state: 'pending' },
          ],
        },
        invites: [{ group_id: 'x' }, { group_id: 'y' }],
      }),
    );
    show();
    expect(await screen.findByText('Sign-ups close in 3d 4h')).toBeTruthy();
    expect(screen.getByText('Signed up · party 3/5')).toBeTruthy();
    expect(screen.getByText('2 invites waiting')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to sign-ups' })).toBeTruthy();
    expect(fetchDelveBoard).not.toHaveBeenCalled();
  });

  it('live: your team marker at your deepest row, tile counts, link to the board', async () => {
    vi.mocked(fetchSignupMe).mockResolvedValue(me('closed', { signed_up_at: 'x' }));
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      state: 'live',
      team: { slot: 1, name: 'Team Ember', color: '#ff7a00' },
      rows: 8,
      cols: 20,
      completed_count: 23,
      pet_rows_used: [],
      tiles: [
        tile(1, 'completed'),
        tile(2, 'pending'),
        tile(3, 'pending'),
        tile(4, 'open'),
        tile(5, 'locked'),
      ],
    });
    show();
    expect(await screen.findByText('Team Ember')).toBeTruthy();
    expect(screen.getByLabelText('Your team is at row 4 of 8')).toBeTruthy();
    expect(screen.getByText('Row 4 of 8')).toBeTruthy();
    expect(screen.getByText('23')).toBeTruthy();
    expect(screen.getByText('To deepest delve')).toBeTruthy();
    expect(screen.getByText('4 rows')).toBeTruthy();
    expect(screen.getByText('Tiles left')).toBeTruthy();
    expect(screen.getByText('137 of 160')).toBeTruthy();
    expect(screen.getByTestId('doom')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open your board' }).getAttribute('href')).toBe(
      '/seasonal-event',
    );
  });

  it('never asks for the board when the event is locked to the viewer', async () => {
    boardAllowed = false;
    vi.mocked(fetchSignupMe).mockResolvedValue(me('closed', { signed_up_at: 'x' }));
    show();
    fireEvent.click(await screen.findByRole('tab', { name: 'Sign-ups' }));
    expect(screen.getByText("You're signed up")).toBeTruthy();
    await waitFor(() => expect(fetchDelveBoard).not.toHaveBeenCalled());
  });

  it('closed before the start: start date', async () => {
    vi.mocked(fetchSignupMe).mockResolvedValue(me('closed'));
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      state: 'not_started',
      starts_at: event.starts_at,
    });
    show();
    expect(await screen.findByText(/^Event starts /)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Event overview' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Sign-ups' }));
    expect(screen.getByText('Sign-ups are closed')).toBeTruthy();
  });

  it('a live event shows on Event overview even while sign-ups are still open', async () => {
    vi.mocked(fetchSignupMe).mockResolvedValue(me('open', { signed_up_at: 'x' }));
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      state: 'live',
      team: { slot: 1, name: 'Team Ember', color: '#ff7a00' },
      rows: 8,
      cols: 20,
      completed_count: 5,
      pet_rows_used: [],
      tiles: [tile(1, 'completed'), tile(2, 'open')],
    });
    show();
    fireEvent.click(await screen.findByRole('tab', { name: 'Event overview' }));
    expect(await screen.findByText('Team Ember')).toBeTruthy();
    expect(screen.getByLabelText('Your team is at row 2 of 8')).toBeTruthy();
  });
});
