/** Tests for the staging "preview as" panel and banner. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PreviewLink, PreviewStatus, StagingSignOut } from './PreviewPanel';

const PreviewPanel = () => (
  <footer>
    <PreviewStatus />
    <PreviewLink />
  </footer>
);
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

  it('defaults the Rank picker to the admin themself', async () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: true, preview: null, user: { rsn: 'Yume' } });
    render(<PreviewPanel />);
    fireEvent.click(screen.getByRole('button', { name: /preview as/i }));
    await screen.findByRole('option', { name: 'Admiral' });
    const rank = screen.getByLabelText('Rank') as HTMLSelectElement;
    expect(rank.selectedOptions[0].textContent).toBe('Me (Yume)');
    expect((screen.getByLabelText('Team') as HTMLSelectElement).disabled).toBe(true);
  });

  it('Apply on Me clears an active preview', async () => {
    writePreviewAs('logged-out');
    mockUseAuth.mockReturnValue({
      isSuperAdmin: false,
      preview: { as: 'logged-out' },
      user: null,
    });
    render(<PreviewPanel />);
    fireEvent.click(screen.getByRole('button', { name: /preview as/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(readPreviewAs()).toBeNull();
    expect(reload).toHaveBeenCalled();
  });

  it('writes every team flag in table order when all are ticked', async () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: true, preview: null, user: null });
    render(<PreviewPanel />);
    fireEvent.click(screen.getByRole('button', { name: /preview as/i }));
    await screen.findByRole('option', { name: 'Admiral' });
    fireEvent.change(screen.getByLabelText('Rank'), { target: { value: 'admiral' } });
    for (const label of [
      'Web admin team',
      'Recruitment team',
      'Discord team',
      'Seasonal team',
      'PvM mentor team',
    ]) {
      fireEvent.click(screen.getByLabelText(label));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(readPreviewAs()).toBe('rank:admiral;pvm_mentor;seasonal;discord;recruitment;web_admin');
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

describe('previewing status row', () => {
  it('shows the label and Back to me clears storage', async () => {
    writePreviewAs('rank:admiral;team=2;events');
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'rank:admiral;team=2;events', realDiscordId: '1' },
      user: null,
    });
    render(<PreviewPanel />);
    expect(await screen.findByText(/Admiral · Team Embers · Events team/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to me' }));
    expect(readPreviewAs()).toBeNull();
    expect(reload).toHaveBeenCalled();
  });

  it('lists every chosen team in the label', async () => {
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'rank:admiral;pvm_mentor;web_admin', realDiscordId: '1' },
      user: null,
    });
    render(<PreviewPanel />);
    expect(
      await screen.findByText(/Admiral · PvM mentor team · Web admin team/),
    ).toBeInTheDocument();
  });

  it('shows the previewed member rsn', () => {
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'member:123', realDiscordId: '1' },
      user: { rsn: 'Zezima', username: 'zz' },
    });
    render(<PreviewPanel />);
    expect(screen.getByText(/Zezima/)).toBeInTheDocument();
  });

  it('renders nothing for a non-admin without a preview', () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: false, preview: null, user: null });
    const { container } = render(<PreviewPanel />);
    expect(container.querySelector('footer')?.childElementCount).toBe(0);
  });

  it('has no Back to me when not previewing', () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: true, preview: null, user: null });
    render(<PreviewPanel />);
    expect(screen.queryByRole('button', { name: 'Back to me' })).toBeNull();
  });
});

describe('StagingSignOut', () => {
  it('links to the Cloudflare Access logout for any staging visitor', () => {
    mockUseAuth.mockReturnValue({ isSuperAdmin: false, preview: null, user: null });
    render(<StagingSignOut />);
    expect(screen.getByRole('link', { name: 'Staging sign-out' }).getAttribute('href')).toBe(
      '/cdn-cgi/access/logout',
    );
  });

  it('steps aside while previewing so the status keeps its room', () => {
    mockUseAuth.mockReturnValue({
      isSuperAdmin: true,
      preview: { as: 'rank:member', real_discord_id: '1' },
      user: null,
    });
    render(<StagingSignOut />);
    expect(screen.queryByRole('link', { name: 'Staging sign-out' })).toBeNull();
  });
});
