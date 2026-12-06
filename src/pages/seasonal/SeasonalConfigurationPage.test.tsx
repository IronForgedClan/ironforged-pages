/**
 * Offseason behaviour for the staff seasonal config page.
 *
 * "No active event" is a normal state, not an error: the page must render an explicit empty
 * state instead of crashing, spinning forever, or surfacing the API's null event as a failure.
 * Sheet settings are not editable on this page, so the empty state must not advertise them.
 */
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SeasonalConfigurationPage } from '@/pages/seasonal/SeasonalConfigurationPage';

/** Mirrors the API in the offseason: 200 everywhere, but `event` is null. */
function stubOffseasonApi(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/clan/seasonal-event/visibility')) {
        return new Response(JSON.stringify({ visibility_scope: 'member', event_ended: false }), {
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({ event: null, teams: [], milestones: [], drop_values: [] }),
        { status: 200 },
      );
    }),
  );
}

describe('SeasonalConfigurationPage (no active seasonal event)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('shows the offseason empty state without sheet controls', async () => {
    stubOffseasonApi();

    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/No seasonal event is configured/i)).toBeInTheDocument();
    // Not an error state.
    expect(screen.queryByText(/Failed to/i)).not.toBeInTheDocument();
    // Visibility is a field of the event form, saved with the event, so creating one sets it too.
    expect(screen.getByLabelText('Who can see it')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save visibility/i })).not.toBeInTheDocument();
  });

  it('does not render the event sheet or shared desk sections', async () => {
    stubOffseasonApi();

    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );

    await screen.findByText(/No seasonal event is configured/i);
    expect(screen.queryByRole('button', { name: /Save sheet settings/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Google Sheet ID/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Shared seasonal desk/i)).not.toBeInTheDocument();
    // The banner must not point staff at a control this page does not have.
    expect(screen.queryByText(/save the sheet settings/i)).not.toBeInTheDocument();
    // What remains.
    expect(screen.getByRole('heading', { name: /Event settings/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Developer preview/i })).toBeInTheDocument();
  });
});

describe('SeasonalConfigurationPage event editor', () => {
  it('sends event_type (and the existing sheet settings) on save', async () => {
    const puts: Array<{ event: Record<string, unknown>; sheet_config: Record<string, unknown> }> =
      [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/visibility')) {
          return new Response(JSON.stringify({ visibility_scope: 'member' }), { status: 200 });
        }
        if (init?.method === 'PUT') {
          puts.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            event: {
              id: 'evt1',
              name: 'Spring',
              event_type: 'delve',
              status: 'draft',
              starts_at: '2026-11-10T12:00:00.000Z',
              ends_at: '2026-11-20T12:00:00.000Z',
            },
            sheet_config: { sheet_id: 'abc' },
          }),
          { status: 200 },
        );
      }),
    );
    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByLabelText('Event id')).toHaveValue('evt1'));
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].event).toMatchObject({
      id: 'evt1',
      event_type: 'delve',
      starts_at: '2026-11-10T12:00:00.000Z',
    });
    expect(puts[0].sheet_config).toMatchObject({ sheet_id: 'abc' });
    expect(puts[0].event).toMatchObject({ seasonal_visibility_scope: 'member' });
  });

  it('saves who can see the event together with the event', async () => {
    const puts: Array<{ event: Record<string, unknown> }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/visibility')) {
          return new Response(JSON.stringify({ visibility_scope: 'member' }), { status: 200 });
        }
        if (init?.method === 'PUT') {
          puts.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            event: {
              id: 'evt1',
              name: 'Spring',
              event_type: 'delve',
              status: 'active',
              seasonal_visibility_scope: 'member',
            },
          }),
          { status: 200 },
        );
      }),
    );
    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );
    const who = await screen.findByLabelText('Who can see it');
    await waitFor(() => expect(who).toHaveValue('member'));
    fireEvent.change(who, { target: { value: 'admiral' } });
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].event).toMatchObject({ id: 'evt1', seasonal_visibility_scope: 'admiral' });
  });

  it('creates a new event without inheriting the old sheet settings when the id changes', async () => {
    const puts: Array<{ event: Record<string, unknown>; sheet_config: Record<string, unknown> }> =
      [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/visibility')) {
          return new Response(JSON.stringify({ visibility_scope: 'member' }), { status: 200 });
        }
        if (init?.method === 'PUT') {
          puts.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            event: {
              id: 'evt1',
              sheet_write_webhook: 'https://hook',
              status: 'completed',
              name: 'Spring',
              event_type: 'delve',
              starts_at: '2026-11-10T12:00:00.000Z',
              ends_at: '2026-11-20T12:00:00.000Z',
            },
            sheet_config: { sheet_id: 'abc' },
          }),
          { status: 200 },
        );
      }),
    );
    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByLabelText('Event id')).toHaveValue('evt1'));
    expect(screen.getByLabelText('Status')).toHaveValue('ended');
    fireEvent.change(screen.getByLabelText('Event id'), { target: { value: 'evt2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].event).toMatchObject({ id: 'evt2', event_type: 'delve' });
    expect(puts[0].event).not.toHaveProperty('sheet_write_webhook');
    expect(puts[0]).not.toHaveProperty('sheet_config');
  });

  it('config saves the sign-up window and cost', async () => {
    const puts: Array<{ event: Record<string, unknown> }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes('/visibility')) {
          return new Response(JSON.stringify({ visibility_scope: 'member' }), { status: 200 });
        }
        if (init?.method === 'PUT') {
          puts.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            event: {
              id: 'evt1',
              name: 'Spring',
              event_type: 'delve',
              status: 'draft',
              signups_open_at: '2026-11-01T12:00:00.000Z',
              signups_close_at: null,
              entry_cost_ingots: null,
            },
          }),
          { status: 200 },
        );
      }),
    );
    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );
    const cost = await screen.findByLabelText('Entry cost (ingots)');
    await waitFor(() => expect(screen.getByLabelText('Sign-ups open')).not.toHaveValue(''));
    fireEvent.change(screen.getByLabelText('Sign-ups close'), {
      target: { value: '2026-11-08T12:00' },
    });
    fireEvent.change(cost, { target: { value: '60000' } });
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].event).toMatchObject({
      signups_open_at: '2026-11-01T12:00:00.000Z',
      signups_close_at: new Date('2026-11-08T12:00').toISOString(),
      entry_cost_ingots: 60000,
    });
  });

  it('refuses to save only one sign-up date', async () => {
    const puts: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes('/visibility')) {
          return new Response(JSON.stringify({ visibility_scope: 'member' }), { status: 200 });
        }
        if (init?.method === 'PUT') puts.push(init.body);
        return new Response(
          JSON.stringify({
            event: {
              id: 'evt1',
              name: 'Spring',
              event_type: 'delve',
              status: 'draft',
              signups_open_at: '2026-11-01T12:00:00.000Z',
              signups_close_at: null,
            },
          }),
          { status: 200 },
        );
      }),
    );
    render(
      <MemoryRouter>
        <SeasonalConfigurationPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByLabelText('Sign-ups open')).not.toHaveValue(''));
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Set both sign-up dates, or leave both blank.',
    );
    expect(puts).toHaveLength(0);
  });
});
