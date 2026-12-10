/** Tests for the app-shell ingot shortfall popup: each show / no-show case and the session flag. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IngotShortfallGate } from '@/components/seasonal/IngotShortfallGate';
import * as api from '@/lib/seasonalSignups';
import { markShortfallHandled } from '@/lib/ingotShortfall';

const auth = vi.hoisted(() => ({ user: { id: '1' } as { id: string } | null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/lib/seasonalSignups', () => ({ fetchSignupMe: vi.fn() }));

const me = (status: Record<string, unknown> = {}, window = 'open') =>
  ({
    window,
    event: { name: 'Delve', cost: 500, signups_close_at: '2026-12-20T00:00:00Z' },
    status: { signed_up_at: 'x', ingots: 120, cost: 500, ...status },
  }) as never;

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  auth.user = { id: '1' };
});

describe('IngotShortfallGate', () => {
  it('shows the popup once, with balance, cost and gap, and Got it closes it', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me());
    render(<IngotShortfallGate enabled />);
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('120');
    expect(dialog.textContent).toContain('500');
    expect(dialog.textContent).toContain('380');
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes on Escape', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me());
    render(<IngotShortfallGate enabled />);
    await screen.findByRole('dialog');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not ask again in the same session once handled', async () => {
    markShortfallHandled();
    render(<IngotShortfallGate enabled />);
    await Promise.resolve();
    expect(api.fetchSignupMe).not.toHaveBeenCalled();
  });

  it('asks once per session even when there is nothing to show', async () => {
    vi.mocked(api.fetchSignupMe).mockResolvedValue(me({ ingots: 900 }));
    const first = render(<IngotShortfallGate enabled />);
    await waitFor(() => expect(api.fetchSignupMe).toHaveBeenCalledTimes(1));
    first.unmount();
    render(<IngotShortfallGate enabled />);
    await Promise.resolve();
    expect(api.fetchSignupMe).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['logged out', () => (auth.user = null), true, me()],
    ['sign-ups not offered', () => undefined, false, me()],
    ['ingots unknown', () => undefined, true, me({ ingots: null })],
    ['not signed up', () => undefined, true, me({ signed_up_at: null })],
    ['window closed', () => undefined, true, me({}, 'closed')],
  ])('never shows when %s', async (_n, setup, enabled, answer) => {
    setup();
    vi.mocked(api.fetchSignupMe).mockResolvedValue(answer);
    render(<IngotShortfallGate enabled={enabled} />);
    await new Promise((r) => setTimeout(r, 10));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays quiet when the request fails', async () => {
    vi.mocked(api.fetchSignupMe).mockRejectedValue(new Error('x'));
    render(<IngotShortfallGate enabled />);
    await new Promise((r) => setTimeout(r, 10));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
