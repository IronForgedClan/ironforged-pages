/** Tests for the staging "preview as" panel and banner. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PreviewPanel from './PreviewPanel';
import PreviewBanner from './PreviewBanner';
import { readPreviewAs, writePreviewAs } from '@/lib/previewAs';

const mockUseAuth = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mockUseAuth() }));

const options = {
  ranks: [
    { id: 'member', label: 'Member' },
    { id: 'admiral', label: 'Admiral' },
  ],
  teams: [{ slot: 2, name: 'Embers' }],
};
const reload = vi.fn();

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = String(url).includes('/preview/members')
        ? [{ discord_id: '123', rsn: 'Zezima' }]
        : options;
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
  Object.defineProperty(window, 'location', {
    value: { ...window.location, reload },
    configurable: true,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  reload.mockClear();
});

describe('PreviewPanel', () => {
  it('is hidden for a non-admin', () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: false, preview: null, user: null });
    render(<PreviewPanel />);
    expect(screen.queryByRole('button', { name: /preview as/i })).toBeNull();
  });

  it('reserves space below the page for its floating button', () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: true, preview: null, user: null });
    const { unmount } = render(<PreviewPanel />);
    expect(document.documentElement.style.getPropertyValue('--preview-bottom')).toBe('3.75rem');
    unmount();
    expect(document.documentElement.style.getPropertyValue('--preview-bottom')).toBe('');
  });

  it('writes a rank value with team and events on Apply', async () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: true, preview: null, user: null });
    render(<PreviewPanel />);
    fireEvent.click(screen.getByRole('button', { name: /preview as/i }));
    await screen.findByRole('option', { name: 'Admiral' });
    fireEvent.change(screen.getByLabelText('Rank'), { target: { value: 'admiral' } });
    fireEvent.change(screen.getByLabelText('Team'), { target: { value: '2' } });
    fireEvent.click(screen.getByLabelText('Events team'));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(readPreviewAs()).toBe('rank:admiral;team=2;events');
    expect(reload).toHaveBeenCalled();
  });

  it('writes member:<id> when a member is picked', async () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: true, preview: null, user: null });
    render(<PreviewPanel />);
    fireEvent.click(screen.getByRole('button', { name: /preview as/i }));
    fireEvent.click(screen.getByRole('tab', { name: 'Member' }));
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'zez' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Zezima' }));
    await waitFor(() => expect(readPreviewAs()).toBe('member:123'));
    expect(reload).toHaveBeenCalled();
  });
});

describe('PreviewBanner', () => {
  it('shows the label and Back to me clears storage', async () => {
    writePreviewAs('rank:admiral;team=2;events');
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'rank:admiral;team=2;events', realDiscordId: '1' },
      user: null,
    });
    render(<PreviewBanner />);
    expect(await screen.findByText(/Admiral · Team Embers · Events team/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to me' }));
    expect(readPreviewAs()).toBeNull();
    expect(reload).toHaveBeenCalled();
  });

  it('reserves page space while mounted and releases it on unmount', () => {
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'logged-out', realDiscordId: '1' },
      user: null,
    });
    const { unmount } = render(<PreviewBanner />);
    expect(document.documentElement.style.getPropertyValue('--preview-top')).toBe('2.75rem');
    unmount();
    expect(document.documentElement.style.getPropertyValue('--preview-top')).toBe('');
  });

  it('shows the previewed member rsn', () => {
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'member:123', realDiscordId: '1' },
      user: { rsn: 'Zezima', username: 'zz' },
    });
    render(<PreviewBanner />);
    expect(screen.getByText(/Zezima/)).toBeInTheDocument();
  });
});
