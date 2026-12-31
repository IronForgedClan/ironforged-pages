/** AI suggestion block: one pill per verdict, failure and unchecked states; super-admin re-check with 409 message. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AiSuggestion } from './AiSuggestion';
import type { DropInboxRow } from './DropReview';

const auth = { isSuperAdmin: false };
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

const base = {
  id: 'd1',
  ai_verdict: null,
  ai_reason: null,
  ai_seen: null,
  ai_error: null,
} as unknown as DropInboxRow;
const row = (patch: Partial<DropInboxRow>): DropInboxRow => ({ ...base, ...patch });

afterEach(() => {
  auth.isSuperAdmin = false;
  vi.unstubAllGlobals();
});

describe('AiSuggestion', () => {
  it.each([
    ['likely_valid', 'Likely valid'],
    ['likely_invalid', 'Couldn’t verify'],
    ['unsure', 'Couldn’t verify'],
  ] as const)('shows the %s pill with reason and what was read', (verdict, label) => {
    render(
      <AiSuggestion
        row={row({ ai_verdict: verdict, ai_reason: 'Chat shows the drop.', ai_seen: 'A chest' })}
        onUpdated={vi.fn()}
      />,
    );
    expect(screen.getByText('Claude suggests')).toBeTruthy();
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('Chat shows the drop.')).toBeTruthy();
    expect(screen.getByText('Read: A chest')).toBeTruthy();
  });

  it('shows Approved by Claude on a claim it approved itself', () => {
    render(
      <AiSuggestion
        row={row({ ai_verdict: 'likely_valid', reviewed_by: 'Claude (auto)' })}
        onUpdated={vi.fn()}
      />,
    );
    expect(screen.getByText('Approved by Claude')).toBeTruthy();
  });

  it('shows Check failed with the error in the tooltip', () => {
    render(<AiSuggestion row={row({ ai_error: 'model timeout' })} onUpdated={vi.fn()} />);
    expect(screen.getByText('Check failed').getAttribute('title')).toBe('model timeout');
  });

  it('shows a quiet Not checked when nothing ran', () => {
    render(<AiSuggestion row={row({})} onUpdated={vi.fn()} />);
    expect(screen.getByText('Not checked')).toBeTruthy();
  });

  it('hides Check again from non-super-admins', () => {
    render(<AiSuggestion row={row({})} onUpdated={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /check again/i })).toBeNull();
  });

  it('re-checks for super-admins and passes the updated row up', async () => {
    auth.isSuperAdmin = true;
    const updated = row({ ai_verdict: 'unsure' });
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => updated });
    vi.stubGlobal('fetch', fetchMock);
    const onUpdated = vi.fn();
    render(<AiSuggestion row={row({})} onUpdated={onUpdated} />);
    fireEvent.click(screen.getByRole('button', { name: /check again/i }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
    expect(String(fetchMock.mock.calls[0][0])).toContain('/clan/drop-inbox/d1/ai-check');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('shows the 409 skip reason', async () => {
    auth.isSuperAdmin = true;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({ error: 'Cannot check: no screenshot' }),
      }),
    );
    render(<AiSuggestion row={row({})} onUpdated={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /check again/i }));
    expect(await screen.findByText('Cannot check: no screenshot')).toBeTruthy();
  });

  it('on a Delve claim shows the item Claude read and saves a staff correction', async () => {
    const updated = row({ delve_task_id: 't1', ai_item: 'Bow', exact_item: 'Lightbearer' });
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => updated });
    vi.stubGlobal('fetch', fetchMock);
    const onUpdated = vi.fn();
    render(
      <AiSuggestion row={row({ delve_task_id: 't1', ai_item: 'Bow' })} onUpdated={onUpdated} />,
    );
    const input = screen.getByLabelText('Item') as HTMLInputElement;
    expect(input.value).toBe('Bow');
    fireEvent.change(input, { target: { value: 'Lightbearer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/clan\/drop-inbox\/d1$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ exact_item: 'Lightbearer' });
  });

  it('flags a screenshot taken before the tile opened', () => {
    render(
      <AiSuggestion
        row={row({
          delve_task_id: 't1',
          shot_at: '2026-12-27T19:26:00.000Z',
          tile_opened_at: '2026-12-27T20:00:00.000Z',
        })}
        onUpdated={vi.fn()}
      />,
    );
    expect(screen.getByText(/before the tile opened/)).toBeTruthy();
  });

  it('shows the player clock time when no offset was sent, without flagging it', () => {
    render(
      <AiSuggestion
        row={row({
          delve_task_id: 't1',
          ai_shot_time: '12/27/2026 2:26 PM',
          tile_opened_at: '2026-12-27T20:00:00.000Z',
        })}
        onUpdated={vi.fn()}
      />,
    );
    expect(screen.getByText(/12\/27\/2026 2:26 PM \(player's clock\)/)).toBeTruthy();
    expect(screen.queryByText(/before the tile opened/)).toBeNull();
  });

  it('shows no item field on a claim that is not a Delve tile', () => {
    render(<AiSuggestion row={row({})} onUpdated={vi.fn()} />);
    expect(screen.queryByLabelText('Item')).toBeNull();
  });
});
