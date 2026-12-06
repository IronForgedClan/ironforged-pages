/**
 * Tests for the staff attendance page layout: details panel, totals line, Add drawer and More menu.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAdmin: false, hasPermission: (p: string) => p === 'edit_cruddy' }),
}));
vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ loading: false, canAccessRoute: () => true }),
}));

import { StaffAttendancePage } from './StaffAttendancePage';

const records = [
  { id: 1, name: 'Faal Kun', event: 'Vale Totems', date: '2026-11-12', host: 'Faal Kun' },
  { id: 2, name: 'Umbra', event: 'Vale Totems', date: '2026-11-12', host: 'Faal Kun' },
  { id: 3, name: 'Onrate', event: 'Barrows', date: '2026-11-11', host: 'alighteth' },
];

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = String(url).includes('/attendance/stats')
        ? { total_records: 5705, unique_players: 743, unique_events: 350 }
        : { results: records, total: records.length };
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
});

describe('StaffAttendancePage layout', () => {
  it('opens the newest event in the details panel without a click', async () => {
    render(<StaffAttendancePage />);
    const detail = await screen.findByRole('region', { name: 'Vale Totems' });
    expect(within(detail).getByText('Umbra')).toBeTruthy();
  });

  it('shows the totals as one line instead of tiles', async () => {
    render(<StaffAttendancePage />);
    expect(
      await screen.findByText(
        (_, el) =>
          el?.tagName === 'P' &&
          /5,705 records · 743 players · 350 events/.test(el.textContent ?? ''),
      ),
    ).toBeTruthy();
  });

  it('switches the details panel when another event is picked', async () => {
    render(<StaffAttendancePage />);
    fireEvent.click(await screen.findByRole('button', { name: /Barrows/ }));
    const detail = await screen.findByRole('region', { name: 'Barrows' });
    expect(within(detail).getByText('Onrate')).toBeTruthy();
  });

  it('keeps the add forms in a drawer opened by Add', async () => {
    render(<StaffAttendancePage />);
    await screen.findByRole('region', { name: 'Vale Totems' });
    expect(screen.queryByRole('dialog', { name: 'Add attendance' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add attendance' }));
    const drawer = screen.getByRole('dialog', { name: 'Add attendance' });
    expect(within(drawer).getByPlaceholderText('Player')).toBeTruthy();
  });

  it('puts records and maintenance behind More', async () => {
    render(<StaffAttendancePage />);
    await screen.findByRole('region', { name: 'Vale Totems' });
    expect(screen.queryByText('Scan name changes')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Renames & cleanup/ }));
    expect(screen.getByText('Scan name changes')).toBeTruthy();
  });
});
