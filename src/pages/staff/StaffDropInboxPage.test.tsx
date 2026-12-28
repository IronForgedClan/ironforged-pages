/** Drop inbox page: the suggestion filter sends the `ai` query param. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StaffDropInboxPage } from './StaffDropInboxPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: '1' }, isSuperAdmin: false }),
}));
vi.mock('@/pages/seasonal/console/SeasonalConsoleContext', () => ({
  useConsoleRefresh: () => vi.fn(),
}));
vi.mock('@/lib/auditBeacon', () => ({ auditBeacon: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

describe('StaffDropInboxPage suggestion filter', () => {
  it('adds ai= to the list request and drops it again on All', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [], total: 0, limit: 60, offset: 0 }),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<StaffDropInboxPage />);
    const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
    await waitFor(() => expect(urls().length).toBeGreaterThan(0));
    expect(urls().every((u) => !u.includes('ai='))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Couldn’t verify' }));
    await waitFor(() => expect(urls().some((u) => u.includes('ai=unverified'))).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: 'Check failed' }));
    await waitFor(() => expect(urls().some((u) => u.includes('ai=error'))).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: 'Any suggestion' }));
    await waitFor(() => expect(urls()[urls().length - 1]).not.toContain('ai='));
  });

  it('By team sort adds sort=team to the list request', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [], total: 0, limit: 60, offset: 0 }),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<StaffDropInboxPage />);
    const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
    await waitFor(() => expect(urls().length).toBeGreaterThan(0));
    expect(urls().every((u) => !u.includes('sort='))).toBe(true);
    fireEvent.change(screen.getByLabelText('Sort'), { target: { value: 'team' } });
    await waitFor(() => expect(urls()[urls().length - 1]).toContain('sort=team'));
  });
});
