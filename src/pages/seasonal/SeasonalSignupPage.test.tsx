/**
 * Tests for the seasonal sign-up page: sign-up states, groups and invites, ingots, and
 * the polling before sign-ups open.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SeasonalSignupPage from '@/pages/seasonal/SeasonalSignupPage';
import * as api from '@/lib/seasonalSignups';
import { DelveApiError } from '@/lib/delve';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ login: vi.fn() }) }));
vi.mock('@/lib/seasonalSignups', () => ({
  fetchSignupMe: vi.fn(),
  signUp: vi.fn(),
  withdrawSignup: vi.fn(),
  inviteToGroup: vi.fn(),
  removeGroupMember: vi.fn(),
  disbandMyGroup: vi.fn(),
  leaveMyGroup: vi.fn(),
  answerGroupInvite: vi.fn(),
  searchSignupRoster: vi.fn(),
}));
vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/components/staff/StaffForgeCanvas', () => ({ StaffForgeCanvas: () => null }));
vi.mock('@/pages/seasonal/DelveMokiCanvas', () => ({ DelveMokiCanvas: () => null }));

const event = {
  name: 'Delve Bingo',
  starts_at: '2026-12-10T00:00:00Z',
  signups_open_at: '2026-12-01T00:00:00Z',
  signups_close_at: '2026-12-09T00:00:00Z',
  cost: 50000,
};
const base = {
  eligible: true,
  signed_up_at: null,
  ingots: 52300,
  ingots_synced_at: null,
  cost: 50000,
  group: null,
  invites: [],
};
const me = (over = {}, window = 'open') =>
  ({ window, event, status: { ...base, ...over } }) as never;

describe('SeasonalSignupPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.sessionStorage.clear();
  });

  it('before open shows the event, with Sign up disabled until the server says open', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({}, 'before'));
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('Delve Bingo')).toBeTruthy();
    const btn = screen.getByRole('button', { name: 'Sign up' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByText(/Sign-ups open /)).toBeTruthy();
  });

  it('invite suggestions: typing filters clan names; picking one fills the box', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x' }));
    vi.mocked(api.searchSignupRoster).mockResolvedValue([
      { rsn: 'Bobbins', signed_up: true },
      { rsn: 'Iron Bob', signed_up: false },
    ]);
    render(<SeasonalSignupPage />);
    const box = (await screen.findByLabelText('Invite by RSN')) as HTMLInputElement;
    fireEvent.change(box, { target: { value: 'ka' } });
    const pick = await screen.findByRole('option', { name: /Iron Bob/ });
    expect(screen.getByRole('option', { name: /Iron Bob.*not signed up/i })).toBeTruthy();
    expect(api.searchSignupRoster).toHaveBeenCalledWith('ka');
    fireEvent.click(pick);
    expect(box.value).toBe('Iron Bob');
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('open: sign up then shows the status panel', async () => {
    vi.mocked(api.fetchSignupMe)
      .mockResolvedValueOnce(me())
      .mockResolvedValue(me({ signed_up_at: '2026-12-02T10:00:00Z' }));
    vi.mocked(api.signUp).mockResolvedValue({ status: base as never });
    render(<SeasonalSignupPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign up' }));
    expect(await screen.findByText('Your party')).toBeTruthy();
    expect(screen.getByText(/52,300 \/ 50,000 ingots/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeTruthy();
  });

  it('says so when the ingot balance is not synced', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x', ingots: null }));
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('Ingot balance not synced yet')).toBeTruthy();
  });

  it('group list shows Pending and Not signed up yet', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me({
        signed_up_at: 'x',
        group: {
          id: 'g1',
          is_leader: true,
          members: [
            { rsn: 'Me', state: 'leader' },
            { rsn: 'Bob', state: 'pending' },
            { rsn: 'Cy', state: 'not_signed_up' },
          ],
        },
      }),
    );
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('Leader')).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('Not signed up yet')).toBeTruthy();
    expect(screen.getByLabelText('Invite by RSN')).toBeTruthy();
  });

  it('an invite can be accepted', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me({ signed_up_at: 'x', invites: [{ group_id: 'g9', leader_rsn: 'Zed', members: [] }] }),
    );
    vi.mocked(api.answerGroupInvite).mockResolvedValue({ success: true });
    render(<SeasonalSignupPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(api.answerGroupInvite).toHaveBeenCalledWith('g9', true));
    await waitFor(() => expect(api.fetchSignupMe).toHaveBeenCalledTimes(2));
  });

  it('refused invite shows the API message', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x' }));
    vi.mocked(api.inviteToGroup).mockRejectedValue(
      new DelveApiError('Bob is already in another group', 409),
    );
    render(<SeasonalSignupPage />);
    fireEvent.change(await screen.findByLabelText('Invite by RSN'), { target: { value: 'Bob' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Bob is already in another group');
  });

  it('closed is read-only', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me(
        {
          signed_up_at: 'x',
          group: { id: 'g', is_leader: true, members: [{ rsn: 'Me', state: 'leader' }] },
        },
        'closed',
      ),
    );
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('Sign-ups are closed')).toBeTruthy();
    expect(screen.getByText('Your party')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByLabelText('Invite by RSN')).toBeNull();
  });

  it('an accepted member sees Leave, not the leader controls', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me({
        signed_up_at: 'x',
        group: {
          id: 'g1',
          is_leader: false,
          members: [
            { rsn: 'Lead', state: 'leader' },
            { rsn: 'Me', state: 'accepted' },
          ],
        },
      }),
    );
    vi.mocked(api.leaveMyGroup).mockResolvedValue({ success: true });
    render(<SeasonalSignupPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave group' }));
    expect(screen.queryByRole('button', { name: 'Disband group' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
    expect(screen.queryByLabelText('Invite by RSN')).toBeNull();
    await waitFor(() => expect(api.leaveMyGroup).toHaveBeenCalled());
  });

  it('withdraw and disband ask first; cancelling sends nothing', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me({
        signed_up_at: 'x',
        group: { id: 'g1', is_leader: true, members: [{ rsn: 'Me', state: 'leader' }] },
      }),
    );
    render(<SeasonalSignupPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(confirm).toHaveBeenLastCalledWith(
      'Withdraw from the event? Your group passes to the next member who accepted, or disbands if nobody has.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Disband group' }));
    expect(confirm).toHaveBeenLastCalledWith(
      'Disband your group? Everyone in it goes back to solo.',
    );
    expect(api.withdrawSignup).not.toHaveBeenCalled();
    expect(api.disbandMyGroup).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it('withdraw without a led group uses the plain prompt', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x' }));
    vi.mocked(api.withdrawSignup).mockResolvedValue({ success: true });
    render(<SeasonalSignupPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(confirm).toHaveBeenLastCalledWith('Withdraw from the event?');
    await waitFor(() => expect(api.withdrawSignup).toHaveBeenCalled());
    confirm.mockRestore();
  });

  it('keeps the typed RSN when the invite fails, clears it on success', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x' }));
    vi.mocked(api.inviteToGroup)
      .mockRejectedValueOnce(new DelveApiError('nope', 409))
      .mockResolvedValue({ status: base as never });
    render(<SeasonalSignupPage />);
    const input = (await screen.findByLabelText('Invite by RSN')) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Bob' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    await screen.findByRole('alert');
    expect(input.value).toBe('Bob');
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    await waitFor(() => expect(input.value).toBe(''));
  });

  it('a short ingot balance says by how much', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x', ingots: 45000 }));
    render(<SeasonalSignupPage />);
    expect((await screen.findByText(/45,000 \/ 50,000 ingots/)).textContent).toBe(
      '45,000 / 50,000 ingots ✗ short by 5,000',
    );
  });

  it('never renders a missing sign-up date', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue({
      window: 'closed',
      event: { ...event, signups_open_at: null, signups_close_at: null },
      status: base,
    } as never);
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('Sign-ups are closed')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Invalid Date|19[67][0-9]|null/);
  });

  it('asks signed-out visitors to sign in on 401', async () => {
    vi.mocked(api.fetchSignupMe).mockRejectedValue(new DelveApiError('Not authenticated', 401));
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('Sign in to use sign-ups')).toBeTruthy();
  });

  it('says plainly when there is no seasonal event', async () => {
    vi.mocked(api.fetchSignupMe).mockRejectedValue(new DelveApiError('No seasonal event', 404));
    render(<SeasonalSignupPage />);
    expect(await screen.findByText('There is no seasonal event right now.')).toBeTruthy();
  });
});

describe('SeasonalSignupPage polling before open', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  const before = (opensInMs: number) =>
    ({
      window: 'before',
      event: { ...event, signups_open_at: new Date(Date.now() + opensInMs).toISOString() },
      status: base,
    }) as never;

  it('checks every 10 minutes while opening is far off, and not at all while the tab is hidden', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(before(5 * 3600e3));
    render(<SeasonalSignupPage />);
    await waitFor(() => expect(api.fetchSignupMe).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(61_000);
    expect(api.fetchSignupMe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(api.fetchSignupMe).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(api.fetchSignupMe).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('checks every minute in the last 15 minutes before opening', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(before(5 * 60_000));
    render(<SeasonalSignupPage />);
    await waitFor(() => expect(api.fetchSignupMe).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(61_000);
    expect(api.fetchSignupMe).toHaveBeenCalledTimes(2);
  });

  it('party members show their ingots and whether they cover the entry cost', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me({
        signed_up_at: 'x',
        group: {
          id: 'g',
          is_leader: true,
          members: [
            { rsn: 'Me', state: 'leader', ingots: 60000, can_pay: true },
            { rsn: 'Poor', state: 'accepted', ingots: 1234, can_pay: false },
            { rsn: 'Ghost', state: 'pending', ingots: null, can_pay: false },
          ],
        },
      }),
    );
    render(<SeasonalSignupPage />);
    const party = await screen.findByRole('list', { name: 'Your group' });
    const cell = (rsn: string) => within(party).getByText(rsn).closest('li') as HTMLElement;
    expect(within(cell('Me')).getByText(/60,000/)).toBeInTheDocument();
    expect(within(cell('Me')).getByLabelText('Covers the entry cost')).toBeInTheDocument();
    expect(within(cell('Poor')).getByText(/1,234/)).toBeInTheDocument();
    expect(within(cell('Poor')).getByLabelText('Short of the entry cost')).toBeInTheDocument();
    expect(within(cell('Ghost')).getByLabelText('Ingots unknown')).toBeInTheDocument();
  });

  it('shows a decorative ingot icon by the cost, the ingots panel and each member amount', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(
      me({
        signed_up_at: 'x',
        group: {
          id: 'g',
          is_leader: true,
          members: [
            { rsn: 'Me', state: 'leader', ingots: 60000, can_pay: true },
            { rsn: 'Poor', state: 'accepted', ingots: 1234, can_pay: false },
          ],
        },
      }),
    );
    const { container } = render(<SeasonalSignupPage />);
    const party = await screen.findByRole('list', { name: 'Your group' });
    const icons = (el: Element) =>
      el.querySelectorAll('img.if-ingot[src$="silver-bar.svg"][alt=""]');
    expect(icons(within(party).getByText('Me').closest('li') as HTMLElement)).toHaveLength(1);
    expect(icons(within(party).getByText('Poor').closest('li') as HTMLElement)).toHaveLength(1);
    // cost tag + ingots meter + two members
    expect(icons(container)).toHaveLength(4);
  });

  describe('ingot shortfall notice after signing up', () => {
    const signUpWith = async (ingots: number | null) => {
      vi.mocked(api.fetchSignupMe)
        .mockResolvedValueOnce(me({ ingots }))
        .mockResolvedValue(me({ ingots, signed_up_at: '2026-12-02T10:00:00Z' }));
      vi.mocked(api.signUp).mockResolvedValue({ status: base as never });
      render(<SeasonalSignupPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Sign up' }));
      await screen.findByText('Your party');
    };

    it('shows when the new sign-up is below the cost, keeps the sign-up, and marks the session', async () => {
      await signUpWith(1200);
      const dialog = await screen.findByRole('dialog');
      expect(dialog.textContent).toContain('48,800');
      expect(screen.getByRole('button', { name: 'Withdraw' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(window.sessionStorage.getItem('ironforged_ingot_shortfall_seen')).toBe('1');
    });

    it('stays away when the balance covers the cost or is unknown', async () => {
      await signUpWith(60000);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('stays away when the balance is unknown', async () => {
      await signUpWith(null);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('does not appear for someone who was already signed up when the page loaded', async () => {
      vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ signed_up_at: 'x', ingots: 10 }));
      render(<SeasonalSignupPage />);
      await screen.findByText('Your party');
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
