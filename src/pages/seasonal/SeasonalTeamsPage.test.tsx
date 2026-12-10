/**
 * Seasonal team assignment page.
 *
 * The two behaviours worth pinning: it must be usable from an empty roster in the offseason
 * (the API resolves an event id from config, not from a `seasonal_events` row), and a player on
 * two teams must produce a visible warning without blocking the save — the API preserves those
 * duplicates on purpose and the plugin resolves them first-team-wins.
 */
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SeasonalTeamsPage } from '@/pages/seasonal/SeasonalTeamsPage';
import { findDuplicateRsns } from '@/lib/seasonalTeamRoster';

const MEMBERS = [
  { rsn: 'Zezima', display_name: 'Zez', discord_id: '1', rank: 'Marshal' },
  { rsn: 'Woox', display_name: 'Woox', discord_id: '2', rank: 'Staff' },
];

/**
 * Stubs the roster + member endpoints.
 *
 * @param teams - Roster the GET should return.
 */
function stubApi(teams: unknown[], delveSlots: number[] | null = null): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/clan/seasonal-event/teams')) {
        return new Response(
          JSON.stringify({ ok: true, event_id: 'delve_s2', event_name: 'Delve Season 2', teams }),
          {
            status: 200,
          },
        );
      }
      if (url.includes('/clan/members')) {
        return new Response(JSON.stringify({ members: MEMBERS }), { status: 200 });
      }
      if (url.includes('/delve/live') && delveSlots) {
        return new Response(JSON.stringify({ teams: delveSlots.map((slot) => ({ slot })) }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    }),
  );
}

/**
 * jsdom has no DataTransfer, and React reads `dataTransfer` off the native event.
 *
 * @returns The minimal shape the page touches.
 */
function makeDataTransfer() {
  return { setData: vi.fn(), getData: vi.fn(), effectAllowed: '', dropEffect: '' };
}

/**
 * Simulates a full HTML5 drag of `source` onto a team card.
 *
 * @param source - The draggable element (a picker row or an assigned-member chip).
 * @param slot - Destination team slot.
 */
function dragTo(source: Element, slot: number): void {
  const zone = screen.getByTestId(`team-drop-${slot}`);
  fireEvent.dragStart(source, { dataTransfer: makeDataTransfer() });
  fireEvent.dragOver(zone, { dataTransfer: makeDataTransfer() });
  fireEvent.drop(zone, { dataTransfer: makeDataTransfer() });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <SeasonalTeamsPage />
    </MemoryRouter>,
  );
}

describe('findDuplicateRsns', () => {
  it('flags cross-team duplicates case-insensitively', () => {
    const dupes = findDuplicateRsns([
      { slot: 1, members: ['Zezima', 'Woox'] },
      { slot: 2, members: ['zezima'] },
    ]);
    expect([...dupes]).toEqual(['zezima']);
  });

  it('does not flag a name repeated inside a single team', () => {
    const dupes = findDuplicateRsns([{ slot: 1, members: ['Zezima', 'Zezima'] }]);
    expect(dupes.size).toBe(0);
  });
});

describe('SeasonalTeamsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('names the event these teams belong to and the id players enter in the plugin', async () => {
    stubApi([]);
    renderPage();
    const line = await screen.findByText(/Teams for/);
    expect(line.textContent).toMatch(/Delve Season 2/);
    expect(line.textContent).toMatch(/delve_s2/);
    expect(line.textContent).toMatch(/Seasonal Event ID/);
  });

  it('renders an empty roster in the offseason without erroring', async () => {
    stubApi([]);
    renderPage();

    expect(await screen.findByText(/No teams configured/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/Loading roster…/)).not.toBeInTheDocument());
    // Empty roster is a valid state, not a failure.
    expect(screen.queryByText(/Failed to/i)).not.toBeInTheDocument();
    expect(screen.getByText(/0 \/ 10 teams/)).toBeInTheDocument();
    // The replace-not-merge semantics must be stated up front.
    expect(screen.getByText(/replaces the entire published roster/i)).toBeInTheDocument();
    // Adding a team is still possible with no event row.
    expect(screen.getByRole('button', { name: /Add team/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Download template/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Import CSV/i })).toBeEnabled();
  });

  it('downloads a fillable CSV template from an empty roster', async () => {
    stubApi([]);
    const click = vi.fn();
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = createElement(tag);
      if (tag === 'a') {
        Object.defineProperty(el, 'click', { value: click });
      }
      return el;
    });
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:template'),
      revokeObjectURL: vi.fn(),
    });

    renderPage();
    await screen.findByText(/No teams configured/i);
    fireEvent.click(screen.getByRole('button', { name: /Download template/i }));

    expect(click).toHaveBeenCalled();
    const link = click.mock.instances[0] as HTMLAnchorElement;
    expect(link.download).toBe('seasonal-teams-template.csv');
  });

  it('imports a multi-team CSV into the draft without publishing', async () => {
    stubApi([]);
    renderPage();
    await screen.findByText(/No teams configured/i);

    const csv = [
      'slot,team_name,color,rsn',
      '1,Copper,#e24f12,Zezima',
      '2,Steel,#3d7eff,Woox',
    ].join('\n');
    const input = screen.getByLabelText(/Import roster CSV/i) as HTMLInputElement;
    const file = new File([csv], 'roster.csv', { type: 'text/csv' });
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    fireEvent.change(input);

    expect(await screen.findByDisplayValue('Copper')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Steel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Remove Zezima from team 1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Remove Woox from team 2/i })).toBeInTheDocument();
    expect(screen.getByText(/Imported 2 teams, 2 players into the draft/i)).toBeInTheDocument();

    const fetchMock = vi.mocked(fetch);
    expect(
      fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'PUT'),
    ).toBe(false);
  });

  it('imports team_name,rsn and warns about RSNs that are not clan members', async () => {
    stubApi([]);
    renderPage();
    await screen.findByText(/No teams configured/i);

    const input = screen.getByLabelText(/Import roster CSV/i) as HTMLInputElement;
    const file = new File(
      [['team_name,rsn', 'Copper,Zezima', 'Copper,Stranger'].join(String.fromCharCode(10))],
      'r.csv',
    );
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    fireEvent.change(input);

    expect(await screen.findByDisplayValue('Copper')).toBeInTheDocument();
    expect(screen.getByText(/Imported 1 team, 2 players/i)).toBeInTheDocument();
    expect(screen.getByText(/Not a clan member: Stranger/i)).toBeInTheDocument();
  });

  it('warns about a player on two teams but still allows publishing', async () => {
    stubApi([
      { slot: 1, name: 'Copper', members: ['Zezima'] },
      { slot: 2, name: 'Steel', members: ['Zezima'] },
    ]);
    renderPage();

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent(/1 player is on more than one team/i);
    expect(warning).toHaveTextContent(/Saving is not blocked/i);
    // Save stays available — the duplicate is a warning, not a validation failure.
    expect(screen.getByRole('button', { name: /Publish roster/i })).toBeEnabled();
  });

  it('adds a picked clan member to the active team', async () => {
    stubApi([{ slot: 1, name: 'Copper', members: [] }]);
    renderPage();

    await screen.findByDisplayValue('Copper');
    fireEvent.click(await screen.findByRole('button', { name: /Woox/ }));

    const roster = screen.getByRole('button', { name: /Remove Woox from team 1/i });
    expect(roster).toBeInTheDocument();
  });

  it('drops a picked member onto a team that is not the active one', async () => {
    stubApi([
      { slot: 1, name: 'Copper', members: [] },
      { slot: 2, name: 'Steel', members: [] },
    ]);
    renderPage();

    // Slot 1 is active on load, so a drop onto slot 2 proves the target is the card, not activeSlot.
    await screen.findByDisplayValue('Steel');
    dragTo(screen.getByRole('button', { name: /Woox/ }).closest('li')!, 2);

    expect(screen.getByRole('button', { name: /Remove Woox from team 2/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Remove Woox from team 1/i }),
    ).not.toBeInTheDocument();
  });

  it('moves a member across teams instead of duplicating them', async () => {
    stubApi([
      { slot: 1, name: 'Copper', members: ['Zezima'] },
      { slot: 2, name: 'Steel', members: [] },
    ]);
    renderPage();

    const chip = (
      await screen.findByRole('button', { name: /Remove Zezima from team 1/i })
    ).closest('li')!;
    dragTo(chip, 2);

    expect(screen.getByRole('button', { name: /Remove Zezima from team 2/i })).toBeInTheDocument();
    // Source team must not keep a copy, and the duplicate banner must stay away.
    expect(
      screen.queryByRole('button', { name: /Remove Zezima from team 1/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('is a no-op when a member is dropped back on their own team', async () => {
    stubApi([{ slot: 1, name: 'Copper', members: ['Zezima'] }]);
    renderPage();

    const chip = (
      await screen.findByRole('button', { name: /Remove Zezima from team 1/i })
    ).closest('li')!;
    dragTo(chip, 1);

    expect(screen.getAllByRole('button', { name: /Remove Zezima from team 1/i })).toHaveLength(1);
  });

  it('clears the drop highlight after dropping', async () => {
    stubApi([{ slot: 1, name: 'Copper', members: [] }]);
    renderPage();

    await screen.findByDisplayValue('Copper');
    const zone = screen.getByTestId('team-drop-1');
    const row = screen.getByRole('button', { name: /Woox/ }).closest('li')!;

    fireEvent.dragStart(row, { dataTransfer: makeDataTransfer() });
    fireEvent.dragOver(zone, { dataTransfer: makeDataTransfer() });
    expect(zone.querySelector('section')?.className).toMatch(/ring-2/);

    fireEvent.drop(zone, { dataTransfer: makeDataTransfer() });
    expect(zone.querySelector('section')?.className).not.toMatch(/ring-2/);
  });

  it('keeps the click path working with no drag events at all', async () => {
    // Touch devices never fire HTML5 drag events; this is the mobile assignment route.
    stubApi([{ slot: 1, name: 'Copper', members: [] }]);
    renderPage();

    await screen.findByDisplayValue('Copper');
    fireEvent.click(screen.getByRole('button', { name: /Zezima/ }));

    expect(screen.getByRole('button', { name: /Remove Zezima from team 1/i })).toBeInTheDocument();
  });

  it('does not reuse a slot that still has a Delve board', async () => {
    stubApi([{ slot: 2, name: 'Two', members: [] }], [1, 2]);
    renderPage();
    const addTeam = await screen.findByRole('button', { name: /Add team/i });
    await waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).includes('/delve/live'))).toBe(
        true,
      ),
    );
    await new Promise((r) => setTimeout(r, 20));
    fireEvent.click(addTeam);
    expect(await screen.findByText(/2 \/ 10 teams/)).toBeInTheDocument();
    expect(screen.getByTestId('team-drop-3')).toBeInTheDocument();
    expect(screen.queryByTestId('team-drop-1')).not.toBeInTheDocument();
  });

  it('stops adding teams at the plugin cap of 10', async () => {
    stubApi(
      Array.from({ length: 9 }, (_, index) => ({
        slot: index + 1,
        name: `Team ${index + 1}`,
        members: [],
      })),
    );
    renderPage();

    const addTeam = await screen.findByRole('button', { name: /Add team/i });
    expect(addTeam).toBeEnabled();
    fireEvent.click(addTeam);

    expect(await screen.findByText(/10 \/ 10 teams/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add team/i })).toBeDisabled();
    expect(screen.getByText(/Maximum of 10 teams reached/i)).toBeInTheDocument();
  });

  it('falls back to manual RSN entry when the member list is forbidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/clan/seasonal-event/teams')) {
          return new Response(
            JSON.stringify({ ok: true, event_id: 'debug_v1', teams: [{ slot: 1, members: [] }] }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 });
      }),
    );
    renderPage();

    expect(await screen.findByText(/Could not load the clan member list/i)).toBeInTheDocument();
    // The roster itself is still editable.
    const manual = screen.getByLabelText(/Add RSN manually/i);
    expect(manual).toBeInTheDocument();

    fireEvent.change(manual, { target: { value: 'Settled' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(
      await screen.findByRole('button', { name: /Remove Settled from team 1/i }),
    ).toBeInTheDocument();
  });
});
