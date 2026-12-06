/**
 * Tests for SeasonalConsoleProvider: which sources load for each event type, and partial failures.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeasonalConsoleProvider, useSeasonalConsole } from './SeasonalConsoleContext';

function Probe() {
  const c = useSeasonalConsole();
  return (
    <pre data-testid="probe">
      {JSON.stringify({
        loading: c.loading,
        type: c.event?.event_type ?? null,
        visibility: c.visibility,
        state: c.eventState,
        teams: c.teams?.length ?? null,
        tasks: c.tasks?.length ?? null,
        rows: c.rows,
        pending: c.pending,
        board: c.board?.kind ?? null,
      })}
    </pre>
  );
}

function stub(routes: Record<string, unknown | Error>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (u: string) => {
      const key = Object.keys(routes).find((k) => String(u).includes(k));
      const v = key ? routes[key] : { error: 'nope' };
      if (v instanceof Error)
        return new Response(JSON.stringify({ error: v.message }), { status: 500 });
      return new Response(JSON.stringify(v), { status: key ? 200 : 404 });
    }),
  );
}

const read = async () => {
  await waitFor(() =>
    expect(JSON.parse(screen.getByTestId('probe').textContent!).loading).toBe(false),
  );
  return JSON.parse(screen.getByTestId('probe').textContent!);
};

afterEach(() => vi.unstubAllGlobals());

describe('SeasonalConsoleProvider', () => {
  it('loads every source for a Delve event', async () => {
    stub({
      '/seasonal-event/config': {
        event: { id: 'e', name: 'D', event_type: 'delve', starts_at: '', ends_at: '' },
      },
      '/seasonal-event/visibility': { visibility_scope: 'member' },
      '/seasonal-event/teams': { teams: [{ slot: 1, name: 'A', members: ['x'] }] },
      '/delve/tasks': { tasks: [{ id: 't', row_index: 1 }], fixed_rows: [], rows: 4, cols: 6 },
      '/delve/live': { teams: [] },
      '/drop-inbox': { items: [], total: 3 },
    });
    render(
      <SeasonalConsoleProvider>
        <Probe />
      </SeasonalConsoleProvider>,
    );
    expect(await read()).toEqual({
      loading: false,
      type: 'delve',
      visibility: 'member',
      state: 'ok',
      teams: 1,
      tasks: 1,
      rows: 4,
      pending: 3,
      board: 'none',
    });
  });

  it('one failing source leaves only that field empty', async () => {
    stub({
      '/seasonal-event/config': { event: { id: 'e', event_type: 'delve' } },
      '/seasonal-event/visibility': { visibility_scope: 'admiral' },
      '/seasonal-event/teams': new Error('down'),
      '/delve/tasks': { tasks: [], fixed_rows: [] },
      '/delve/live': new Error('down'),
      '/drop-inbox': { items: [], total: 0 },
    });
    render(
      <SeasonalConsoleProvider>
        <Probe />
      </SeasonalConsoleProvider>,
    );
    expect(await read()).toMatchObject({
      visibility: 'admiral',
      teams: null,
      tasks: 0,
      board: null,
      pending: 0,
    });
  });

  it('a Titan event skips the Delve sources', async () => {
    stub({
      '/seasonal-event/config': { event: { id: 'e', event_type: 'titan' } },
      '/seasonal-event/visibility': { visibility_scope: 'member' },
      '/seasonal-event/teams': { teams: [] },
    });
    render(
      <SeasonalConsoleProvider>
        <Probe />
      </SeasonalConsoleProvider>,
    );
    expect(await read()).toMatchObject({ type: 'titan', tasks: null, pending: null, board: null });
    expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u).includes('/delve/'))).toBe(false);
  });

  it('takes visibility from the event row (the visibility route is edge-cached and can lag a save)', async () => {
    stub({
      '/seasonal-event/config': {
        event: { id: 'e', event_type: 'titan', seasonal_visibility_scope: 'member' },
      },
      '/seasonal-event/visibility': { visibility_scope: 'admiral' },
      '/seasonal-event/teams': { teams: [] },
    });
    render(
      <SeasonalConsoleProvider>
        <Probe />
      </SeasonalConsoleProvider>,
    );
    expect(await read()).toMatchObject({ visibility: 'member', state: 'ok' });
  });

  it('a failed config load is an error state, not "no event"', async () => {
    stub({
      '/seasonal-event/config': new Error('down'),
      '/seasonal-event/visibility': { visibility_scope: 'member' },
    });
    render(
      <SeasonalConsoleProvider>
        <Probe />
      </SeasonalConsoleProvider>,
    );
    expect(await read()).toMatchObject({ state: 'error', type: null });
  });
});
