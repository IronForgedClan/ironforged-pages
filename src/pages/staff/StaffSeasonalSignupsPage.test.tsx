/**
 * Tests for the Seasonal console Sign-ups section: report, removal, groups, payouts,
 * search and sort.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StaffSeasonalSignupsPage from '@/pages/staff/StaffSeasonalSignupsPage';

const fresh = new Date(Date.now() - 600e3).toISOString();
const stale = new Date(Date.now() - 5 * 3600e3).toISOString();
const report = {
  event: { id: 'e1', name: 'Spring Titan' },
  cost: 50000,
  signups: [
    {
      rsn: 'Rich One',
      discord_id: 'd1',
      rank: 'Gold',
      joined_date: '2025-01-01',
      join_date_unknown: false,
      ingots: 60000,
      ingots_synced_at: fresh,
      can_pay: true,
      roster_problem: null,
      group_id: 'g1',
      group_state: 'leader',
      signed_up_at: fresh,
    },
    {
      rsn: 'Old Sync',
      discord_id: 'd2',
      rank: 'Iron',
      joined_date: '2025-01-01',
      join_date_unknown: false,
      ingots: 100,
      ingots_synced_at: stale,
      can_pay: false,
      roster_problem: null,
      group_id: null,
      group_state: null,
      signed_up_at: fresh,
    },
    {
      rsn: 'No Sync',
      discord_id: 'd3',
      rank: null,
      joined_date: null,
      join_date_unknown: false,
      ingots: null,
      ingots_synced_at: null,
      can_pay: false,
      roster_problem: 'not_on_roster',
      group_id: null,
      group_state: null,
      signed_up_at: fresh,
    },
  ],
  groups: [
    {
      id: 'g1',
      leader_rsn: 'Rich One',
      members: [
        { rsn: 'Rich One', state: 'leader' },
        { rsn: 'Old Sync', state: 'pending' },
      ],
    },
  ],
};

const calls = () =>
  vi.mocked(fetch).mock.calls.map(([u, init]) => ({
    url: String(u),
    method: (init as RequestInit | undefined)?.method ?? 'GET',
    body: (init as RequestInit | undefined)?.body,
  }));

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (u: string, init?: RequestInit) =>
        new Response(
          JSON.stringify(
            String(u).endsWith('/report') && !init?.method ? report : { success: true },
          ),
          { status: 200 },
        ),
    ),
  );
});
afterEach(() => vi.restoreAllMocks());

const renderPage = () =>
  render(
    <MemoryRouter>
      <StaffSeasonalSignupsPage />
    </MemoryRouter>,
  );

describe('StaffSeasonalSignupsPage', () => {
  it('report shows can-pay and flags stale or missing ingots', async () => {
    renderPage();
    expect(
      await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ }),
    ).toBeInTheDocument();
    const row = (rsn: string) => screen.getByRole('row', { name: new RegExp(rsn) });
    expect(within(row('Rich One')).getByText(/Can pay/)).toBeInTheDocument();
    expect(within(row('Rich One')).queryByText('Stale')).not.toBeInTheDocument();
    expect(within(row('Old Sync')).getByText('Stale')).toBeInTheDocument();
    expect(within(row('No Sync')).getByText('Missing')).toBeInTheDocument();
    expect(within(row('No Sync')).getByText('not_on_roster')).toBeInTheDocument();
  });

  it('remove asks first then calls the staff route', async () => {
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    const btn = () => screen.getAllByRole('button', { name: 'Remove Old Sync' })[0];
    fireEvent.click(btn());
    expect(calls().some((c) => c.method === 'DELETE')).toBe(false);
    fireEvent.click(btn());
    await waitFor(() =>
      expect(
        calls().some((c) => c.method === 'DELETE' && c.url.endsWith('/staff/signups/d2')),
      ).toBe(true),
    );
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('hero leads with how many can pay; tiles count parties, invites, problems and unpaid', async () => {
    renderPage();
    expect(await screen.findByText('1 of 3 can pay')).toBeInTheDocument();
    const tile = (name: RegExp) => screen.getByRole('button', { name });
    expect(tile(/^Parties 1/)).toHaveTextContent('0 ready');
    expect(tile(/^Pending invites 1/)).toBeInTheDocument();
    expect(tile(/^Problems 1/)).toBeInTheDocument();
    expect(tile(/^Can't pay 2/)).toBeInTheDocument();
    expect(screen.getByText('pending').className).toMatch(/amber/);
    expect(screen.getByText('leader').className).not.toMatch(/amber/);
  });

  it('counts a party as ready only when every member signed up and can pay', async () => {
    const rich = { ...report.signups[0], rsn: 'Rich Two', discord_id: 'd9', group_id: 'g2' };
    const next = {
      ...report,
      signups: [...report.signups, rich],
      groups: [
        ...report.groups,
        {
          id: 'g2',
          leader_rsn: 'Rich Two',
          members: [{ rsn: 'rich two', state: 'leader' }],
        },
      ],
    };
    vi.mocked(fetch).mockImplementation(
      async (u: RequestInfo | URL, init?: RequestInit) =>
        new Response(JSON.stringify(String(u).endsWith('/report') && !init?.method ? next : {}), {
          status: 200,
        }),
    );
    renderPage();
    expect(await screen.findByRole('button', { name: /^Parties 2/ })).toHaveTextContent('1 ready');
  });

  it('group column shows the leader name and state', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    expect(
      within(screen.getByRole('row', { name: /Rich One/ })).getByText("Rich One's group · leader"),
    ).toBeInTheDocument();
  });

  it('leader row has no Remove member; removing a leader warns about the group', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    expect(screen.queryByRole('button', { name: 'Remove member Rich One' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove member Old Sync' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove Rich One' })[0]);
    expect(confirm).toHaveBeenLastCalledWith(
      "Remove Rich One's sign-up? Their group passes to the next member who accepted, or disbands if nobody has.",
    );
  });

  it('add to group sends the rsn', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    fireEvent.change(screen.getByLabelText('Add signed-up player to group of Rich One'), {
      target: { value: 'No Sync' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to group of Rich One' }));
    await waitFor(() => {
      const c = calls().find(
        (x) => x.method === 'POST' && x.url.endsWith('/staff/groups/g1/members'),
      );
      expect(c && JSON.parse(String(c.body))).toEqual({ rsn: 'No Sync' });
    });
  });

  it('add to group suggests clan members as you type, like the member page', async () => {
    vi.mocked(fetch).mockImplementation(async (u: RequestInfo | URL, init?: RequestInit) => {
      const url = String(u);
      const body = url.includes('/roster?q=')
        ? { players: [{ rsn: 'No Sync', signed_up: true }] }
        : url.endsWith('/report') && !init?.method
          ? report
          : { success: true };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    const box = screen.getByLabelText(
      'Add signed-up player to group of Rich One',
    ) as HTMLInputElement;
    fireEvent.change(box, { target: { value: 'no' } });
    fireEvent.click(await screen.findByRole('option', { name: /No Sync/ }));
    expect(box.value).toBe('No Sync');
    expect(calls().some((c) => c.url.includes('/signups/roster?q=no'))).toBe(true);
  });

  it('Update queues every applicant for the ingot refresh and says how long it takes', async () => {
    vi.mocked(fetch).mockImplementation(async (u: RequestInfo | URL, init?: RequestInit) => {
      const url = String(u);
      const body = url.endsWith('/staff/sync-ingots')
        ? { queued: 25 }
        : url.endsWith('/report') && !init?.method
          ? report
          : { success: true };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Update ingots' }));
    expect(await screen.findByText(/Queued 25 players/)).toBeTruthy();
    expect(calls().some((c) => c.method === 'POST' && c.url.endsWith('/staff/sync-ingots'))).toBe(
      true,
    );
  });

  it('payout commands deduct the entry cost from players who can pay, 50 per command', async () => {
    const many = Array.from({ length: 51 }, (_, i) => ({
      ...report.signups[0],
      rsn: `P${i + 1}`,
      discord_id: `x${i}`,
      group_id: null,
      group_state: null,
    }));
    vi.mocked(fetch).mockImplementation(
      async (u: RequestInfo | URL, init?: RequestInit) =>
        new Response(
          JSON.stringify(
            String(u).endsWith('/report') && !init?.method
              ? { ...report, signups: [...many, report.signups[1]] }
              : { success: true },
          ),
          { status: 200 },
        ),
    );
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText: write } });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Entry fee commands (2)' }));
    const first = await screen.findByLabelText('Payout command 1 of 2');
    expect(screen.getByRole('dialog', { name: 'Entry fee commands' })).toBeTruthy();
    expect(first.textContent).toBe(
      `/add_remove_ingots players: ${many
        .slice(0, 50)
        .map((s) => s.rsn)
        .join(', ')} ingots:-50,000 reason:Spring Titan entry fee`,
    );
    expect(screen.getByLabelText('Payout command 2 of 2').textContent).toBe(
      '/add_remove_ingots players: P51 ingots:-50,000 reason:Spring Titan entry fee',
    );
    expect(screen.getByText(/1 can't cover the cost and is left out/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy payout command 2' }));
    await waitFor(() =>
      expect(write).toHaveBeenCalledWith(
        '/add_remove_ingots players: P51 ingots:-50,000 reason:Spring Titan entry fee',
      ),
    );
  });
  it('search narrows the table by RSN', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search sign-ups' }), {
      target: { value: 'sync' },
    });
    const names = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((r) => r.querySelector('td')?.textContent);
    expect(names()).toEqual(['Old Sync', 'No Sync']);
    expect(screen.getByText('2 of 3 shown')).toBeInTheDocument();
  });

  it('column headers sort both ways with unknowns last', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    const names = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((r) => r.querySelector('td')?.textContent);
    fireEvent.click(screen.getByRole('button', { name: 'Sort by ingots' }));
    expect(names()).toEqual(['Old Sync', 'Rich One', 'No Sync']);
    expect(screen.getByRole('button', { name: 'Sort by ingots' }).closest('th')).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sort by ingots' }));
    expect(names()).toEqual(['Rich One', 'Old Sync', 'No Sync']);
    expect(screen.getByRole('button', { name: 'Sort by ingots' }).closest('th')).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort sign-ups' }), {
      target: { value: 'rsn:asc' },
    });
    expect(names()).toEqual(['No Sync', 'Old Sync', 'Rich One']);
  });

  describe('pending invites include people who have not signed up', () => {
    const mixed = {
      ...report,
      groups: [
        {
          ...report.groups[0],
          members: [
            ...report.groups[0].members,
            { rsn: 'Ghost One', state: 'not_signed_up', ingots: 1234567 },
          ],
        },
        {
          id: 'g2',
          leader_rsn: 'Other Lead',
          members: [
            { rsn: 'Other Lead', state: 'leader' },
            { rsn: 'Ghost One', state: 'not_signed_up' },
          ],
        },
      ],
    };
    const renderMixed = async () => {
      vi.mocked(fetch).mockImplementation(
        async (u, init) =>
          new Response(
            JSON.stringify(
              String(u).endsWith('/report') && !init?.method ? mixed : { success: true },
            ),
            { status: 200 },
          ),
      );
      renderPage();
      await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    };

    it('tile and filter chip count every invite, and the tile says how many are not signed up', async () => {
      await renderMixed();
      // Invites, not people: Ghost One is invited to two parties. 1 pending + 2 not signed up.
      const tile = screen.getByRole('button', { name: /^Pending invites 3/ });
      expect(tile).toHaveTextContent('2 not signed up');
      expect(screen.getByRole('button', { name: /^Pending invites \(3\)/ })).toBeInTheDocument();
    });

    it('the filter lists one row per not-signed-up invite, with no Remove button', async () => {
      await renderMixed();
      fireEvent.click(screen.getByRole('button', { name: /^Pending invites 3/ }));
      const rows = screen.getAllByRole('row').slice(1);
      expect(rows).toHaveLength(3);
      const ghosts = rows.filter((r) => /Ghost One/.test(r.textContent ?? ''));
      expect(ghosts).toHaveLength(2);
      expect(ghosts[0]).toHaveTextContent('Not signed up');
      expect(ghosts[0]).toHaveTextContent("Invited to Rich One's party");
      expect(ghosts[0]).toHaveTextContent('1,234,567');
      expect(ghosts[1]).toHaveTextContent("Invited to Other Lead's party");
      expect(within(ghosts[0]).queryByRole('button')).not.toBeInTheDocument();
      expect(screen.getByText('3 of 5 shown')).toBeInTheDocument();
    });

    it('search narrows the invitee rows too, and they stay out of other filters', async () => {
      await renderMixed();
      fireEvent.click(screen.getByRole('button', { name: /^Pending invites 3/ }));
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search sign-ups' }), {
        target: { value: 'ghost' },
      });
      expect(screen.getAllByRole('row').slice(1)).toHaveLength(2);
      fireEvent.click(screen.getByRole('button', { name: /^All \(/ }));
      expect(screen.queryByText('Not signed up')).not.toBeInTheDocument();
    });
  });

  it('formats the joined date and keeps the entry-fee commands collapsed by default', async () => {
    const iso = {
      ...report,
      signups: [{ ...report.signups[0], joined_date: '2024-10-26T00:00:00Z' }],
    };
    vi.mocked(fetch).mockImplementation(
      async (u, init) =>
        new Response(JSON.stringify(String(u).endsWith('/report') && !init?.method ? iso : {}), {
          status: 200,
        }),
    );
    renderPage();
    await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
    expect(screen.getAllByText('2024-10-26').length).toBeGreaterThan(0);
    expect(screen.queryByText(/2024-10-26T00/)).not.toBeInTheDocument();
    // The commands open in a dialog on demand, so they never push the table down.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Payout command/)).not.toBeInTheDocument();
  });

  describe("can't pay", () => {
    const names = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((r) => r.querySelector('td')?.textContent);

    it('labels why a player cannot pay: short by an amount, or no ingot data', async () => {
      renderPage();
      await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
      const row = (rsn: string) => screen.getByRole('row', { name: new RegExp(rsn) });
      expect(within(row('Old Sync')).getByText(/Short by 49,900/)).toBeInTheDocument();
      expect(within(row('No Sync')).getByText(/No ingot data/)).toBeInTheDocument();
    });

    it("the Can't pay chip shows only them, together with search and sort", async () => {
      renderPage();
      await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
      const toggle = screen.getByRole('button', { name: /Can't pay \(2\)/ });
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-pressed', 'true');
      expect(names()).toEqual(['Old Sync', 'No Sync']);
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search sign-ups' }), {
        target: { value: 'no s' },
      });
      expect(names()).toEqual(['No Sync']);
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search sign-ups' }), {
        target: { value: '' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Sort by rsn' }));
      expect(names()).toEqual(['No Sync', 'Old Sync']);
      fireEvent.click(screen.getByRole('button', { name: /^All \(3\)/ }));
      expect(names()).toEqual(['No Sync', 'Old Sync', 'Rich One']);
    });

    it('each stat tile applies its filter chip', async () => {
      renderPage();
      await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
      const pressed = (re: RegExp) =>
        expect(screen.getByRole('button', { name: re })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(screen.getByRole('button', { name: /^Problems 1/ }));
      expect(names()).toEqual(['No Sync']);
      pressed(/^Problems \(1\)/);
      fireEvent.click(screen.getByRole('button', { name: /^Can't pay 2/ }));
      expect(names()).toEqual(['Old Sync', 'No Sync']);
      pressed(/^Can't pay \(2\)/);
      fireEvent.click(screen.getByRole('button', { name: /^Pending invites 1/ }));
      expect(names()).toEqual(['Old Sync']);
      pressed(/^Pending invites \(1\)/);
      fireEvent.click(screen.getByRole('button', { name: /^Not in a party/ }));
      expect(names()).toEqual(['Old Sync', 'No Sync']);
    });

    it('copies the RSNs of everyone who cannot pay', async () => {
      const write = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText: write } });
      renderPage();
      await screen.findByRole('heading', { name: /Sign-ups for Spring Titan/ });
      fireEvent.click(screen.getByRole('button', { name: "Can't-pay list (2)" }));
      expect(screen.getByLabelText("Players who can't pay").textContent).toBe('Old Sync, No Sync');
      fireEvent.click(screen.getByRole('button', { name: "Copy players who can't pay" }));
      await waitFor(() => expect(write).toHaveBeenCalledWith('Old Sync, No Sync'));
    });
  });
});
