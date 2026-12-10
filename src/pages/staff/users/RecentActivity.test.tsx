/** Tests for the person panel's lazy "Recent activity" list: loading, rows, empty and error states. */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecentActivity } from './RecentActivity';
import * as api from './staffUsersApi';

vi.mock('./staffUsersApi', () => ({ fetchUserAudit: vi.fn() }));

const NOW = Date.parse('2026-12-10T12:00:00Z');

beforeEach(() => vi.resetAllMocks());

describe('RecentActivity', () => {
  it('shows a loading note, then compact rows with relative time, action, actor and details', async () => {
    vi.mocked(api.fetchUserAudit).mockResolvedValue([
      {
        at: '2026-12-10 09:00:00',
        action: 'role_assigned',
        actor: 'Boss',
        details: { role: 'staff' },
      },
    ]);
    render(<RecentActivity discordId="1" now={NOW} />);
    expect(screen.getByText('Loading activity…')).toBeTruthy();
    const row = (await screen.findByText('role assigned')).closest('li')!;
    expect(row.textContent).toContain('3 hours ago');
    expect(row.textContent).toContain('Boss');
    expect(row.textContent).toContain('role: staff');
    expect(api.fetchUserAudit).toHaveBeenCalledWith('1');
  });

  it('says so when there is nothing', async () => {
    vi.mocked(api.fetchUserAudit).mockResolvedValue([]);
    render(<RecentActivity discordId="1" now={NOW} />);
    expect(await screen.findByText('No activity recorded.')).toBeTruthy();
  });

  it('shows the error without breaking the panel', async () => {
    vi.mocked(api.fetchUserAudit).mockRejectedValue(new Error('Forbidden'));
    render(<RecentActivity discordId="1" now={NOW} />);
    expect((await screen.findByRole('alert')).textContent).toContain('Forbidden');
  });

  it('reloads when another person is opened', async () => {
    vi.mocked(api.fetchUserAudit).mockResolvedValue([]);
    const view = render(<RecentActivity discordId="1" now={NOW} />);
    await screen.findByText('No activity recorded.');
    view.rerender(<RecentActivity discordId="2" now={NOW} />);
    await screen.findByText('No activity recorded.');
    expect(api.fetchUserAudit).toHaveBeenLastCalledWith('2');
  });
});
