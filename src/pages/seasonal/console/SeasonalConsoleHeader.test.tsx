/** Tests for the Seasonal console header: phase, visibility, readiness list and loading states. */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SeasonalConsoleHeader } from './SeasonalConsoleHeader';
import type { SeasonalConsoleValue } from './SeasonalConsoleContext';

let allowed: (key: string) => boolean = () => true;
vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ loading: false, canAccessRoute: (k: string) => allowed(k) }),
}));

const H = 3600e3;
const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const tasks = Array.from({ length: 15 }, (_, i) => ({
  id: `t${i}`,
  row_index: Math.floor(i / 5) + 1,
  title: 't',
  description: null,
  proof_hint: null,
  required_count: 1,
}));

function value(over: Partial<SeasonalConsoleValue> = {}): SeasonalConsoleValue {
  return {
    loading: false,
    eventState: 'ok',
    event: {
      id: 'e',
      name: 'Delve Test',
      event_type: 'delve',
      status: 'active',
      starts_at: iso(-H),
      ends_at: iso(9 * H),
    },
    visibility: 'member',
    teams: [{ slot: 1, name: 'A', members: ['x'] }],
    tasks,
    rows: 3,
    cols: 5,
    fixedRows: [],
    live: [],
    board: { kind: 'current', teams: 1, missing: 0 },
    pending: 2,
    refresh: async () => {},
    ...over,
  };
}

const show = (v: SeasonalConsoleValue) =>
  render(
    <MemoryRouter>
      <SeasonalConsoleHeader value={v} />
    </MemoryRouter>,
  );

describe('SeasonalConsoleHeader', () => {
  beforeEach(() => {
    allowed = () => true;
  });

  it('shows the event, phase, visibility, board state, pending count and a full ready count', () => {
    show(value());
    expect(screen.getByRole('heading', { name: 'Delve Test' })).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Members: visible/ })).toHaveAttribute(
      'href',
      '/staff/seasonal/config',
    );
    expect(screen.getByText(/Board: up to date/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /2 pending/ })).toHaveAttribute(
      'href',
      '/staff/seasonal/drop-inbox',
    );
    expect(screen.getByRole('button', { name: /Ready 5 of 5/ })).toBeInTheDocument();
  });

  it('lists what is missing when not ready', () => {
    show(value({ visibility: 'admiral', board: { kind: 'stale', teams: 1, missing: 0 } }));
    fireEvent.click(screen.getByRole('button', { name: /Ready 3 of 5/ }));
    expect(screen.getByText('Open to members')).toHaveAttribute('data-ok', 'false');
    expect(screen.getByText('Boards are up to date')).toHaveAttribute('data-ok', 'false');
    expect(screen.getByRole('link', { name: /Members: hidden/ })).toBeInTheDocument();
  });

  it('a Titan event hides Delve items; unknown sources show a dash', () => {
    show(
      value({
        event: { ...value().event!, event_type: 'titan' },
        visibility: null,
        pending: null,
        board: null,
      }),
    );
    expect(screen.queryByText(/Board:/)).toBeNull();
    expect(screen.queryByText(/pending/)).toBeNull();
    expect(screen.getByRole('link', { name: /Members: —/ })).toBeInTheDocument();
  });

  it('no event at all', () => {
    show(value({ event: null }));
    expect(screen.getByRole('heading', { name: 'No seasonal event' })).toBeInTheDocument();
  });

  it('while loading says so instead of claiming there is no event', () => {
    show(value({ loading: true, eventState: 'loading', event: null }));
    expect(screen.queryByText('No seasonal event')).toBeNull();
    expect(screen.getByText('Loading event…')).toBeInTheDocument();
  });

  it('a failed event load is unknown, not "no event"', () => {
    show(value({ eventState: 'error', event: null }));
    expect(screen.queryByText('No seasonal event')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Event unknown' })).toBeInTheDocument();
  });

  it('without Event access the Members state is text, not a link to a page they cannot open', () => {
    allowed = (k) => k !== 'staff.seasonal.config';
    show(value());
    expect(screen.queryByRole('link', { name: /Members:/ })).toBeNull();
    expect(screen.getByText('Members: visible')).toBeInTheDocument();
  });

  it('each ready item says its state in words, and Escape closes the list', () => {
    show(value({ visibility: 'admiral', teams: null }));
    fireEvent.click(screen.getByRole('button', { name: /Ready/ }));
    expect(screen.getByRole('listitem', { name: /Open to members: not yet/ })).toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { name: /Teams have members: unknown/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { name: /Boards are up to date: done/ }),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: /Ready/ }), { key: 'Escape' });
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
