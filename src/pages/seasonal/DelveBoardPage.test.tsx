/**
 * Tests for the Delve member board: tile states and icons, the claim panel, staff override
 * and the shaft layout.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DelveBoardPage } from '@/pages/seasonal/DelveBoardPage';
import {
  DelveApiError,
  staffOverrideCompleteDelveTile,
  fetchDelveBoard,
  submitDelveClaim,
} from '@/lib/delve';

vi.mock('@/lib/delve', async (orig) => ({
  ...(await orig<typeof import('@/lib/delve')>()),
  fetchDelveBoard: vi.fn(),
  submitDelveClaim: vi.fn(),
  staffOverrideCompleteDelveTile: vi.fn(),
}));
vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));

const team = { slot: 1, name: 'Red Crew', color: '#cc3333' };
const live = {
  state: 'live' as const,
  team,
  completed_count: 2,
  pet_rows_used: [] as number[],
  tiles: [
    {
      row: 1,
      col: 0,
      state: 'completed' as const,
      task: { id: 'a', title: 'Done task', description: null, proof_hint: null, required_count: 1 },
    },
    {
      row: 1,
      col: 1,
      state: 'open' as const,
      task: {
        id: 'b',
        title: 'Open task',
        description: 'Do it',
        proof_hint: 'Show inventory',
        required_count: 1,
      },
    },
    {
      row: 1,
      col: 2,
      state: 'pending' as const,
      task: {
        id: 'c',
        title: 'Pending task',
        description: null,
        proof_hint: null,
        required_count: 1,
      },
    },
    { row: 2, col: 0, state: 'locked' as const },
  ],
};

describe('DelveTile progress', () => {
  it('shows approved/required on an unfinished multi-count tile and nothing on a locked one', async () => {
    const { DelveTile } = await import('./DelveTile');
    const open = {
      row: 1,
      col: 0,
      state: 'open' as const,
      progress: { approved: 1, pending: 1, required: 3, pet: null },
      task: {
        id: 'm',
        title: 'Three pets',
        description: null,
        proof_hint: null,
        required_count: 3,
      },
    };
    const { rerender } = render(<DelveTile tile={open} onOpen={() => {}} />);
    expect(screen.getByRole('button', { name: /1\/3 approved/ })).toHaveTextContent('1/3');
    rerender(<DelveTile tile={{ row: 2, col: 0, state: 'locked' }} onOpen={() => {}} />);
    expect(screen.getByRole('img')).toHaveTextContent('');
  });
});

describe('DelveBoardPage', () => {
  beforeEach(() => vi.resetAllMocks());

  it('locked tile renders no task title or text', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    const locked = await screen.findByLabelText('Row 2, column 1, locked');
    expect(locked.textContent).toBe('');
    expect(locked.tagName).not.toBe('BUTTON');
    expect(screen.getByText(/2 \/ 135 tiles/)).toBeTruthy();
    expect(screen.getByText('Red Crew')).toBeTruthy();
  });

  it('open tile click shows the dialog, image-only input', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Show inventory')).toBeTruthy();
    expect(screen.getByLabelText('Screenshot').getAttribute('accept')).toBe(
      'image/png,image/jpeg,image/webp',
    );
  });

  it('shows API error inline on 409', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    vi.mocked(submitDelveClaim).mockRejectedValue(new DelveApiError('Already claimed', 409));
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const file = new File(['x'], 'p.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Screenshot'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Already claimed');
  });

  it('sends a pet claim when the box is ticked, and hides the box once the row has used its pet', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    vi.mocked(submitDelveClaim).mockResolvedValue({ id: 'x' });
    const { unmount } = render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const file = new File(['x'], 'p.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Screenshot'), { target: { files: [file] } });
    fireEvent.click(screen.getByLabelText(/Use our pet for this row/));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(submitDelveClaim).toHaveBeenCalledWith('b', file, '', true));
    unmount();

    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, pet_rows_used: [1] });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    expect(screen.queryByLabelText(/Use our pet for this row/)).toBeNull();
  });

  it('staff override button only for seasonal staff; it asks, completes the tile and refetches', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    const { unmount } = render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    expect(screen.queryByRole('button', { name: /staff override/i })).toBeNull();
    unmount();

    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, staff_override: true });
    vi.mocked(staffOverrideCompleteDelveTile).mockResolvedValue({ ok: true, approved: 1 });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Staff Override: Complete Tile' }));
    expect(ask).toHaveBeenCalled();
    ask.mockRestore();
    await waitFor(() => expect(staffOverrideCompleteDelveTile).toHaveBeenCalledWith('b'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('refetches the board after a successful claim', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    vi.mocked(submitDelveClaim).mockResolvedValue({ id: 'x' });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    fireEvent.change(screen.getByLabelText('Screenshot'), {
      target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(fetchDelveBoard).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it.each([
    ['no_team', "You're not on a team for this event."],
    ['ended', 'The event has ended.'],
  ])('%s renders its line', async (state, line) => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({ state } as never);
    render(<DelveBoardPage />);
    expect(await screen.findByText(line)).toBeTruthy();
  });

  it('not_started renders its line', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      state: 'not_started',
      starts_at: '2099-01-01T00:00:00Z',
    });
    render(<DelveBoardPage />);
    expect(await screen.findByText("The event hasn't started yet.")).toBeTruthy();
  });

  it('not_ready renders its line', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({ state: 'not_ready', team });
    render(<DelveBoardPage />);
    expect(await screen.findByText("Your team's board isn't ready yet.")).toBeTruthy();
  });
});

describe('DelveTile icons', () => {
  it('shows the item icon on an open tile and never on a locked one', async () => {
    const { DelveTile } = await import('./DelveTile');
    const open = {
      row: 1,
      col: 0,
      state: 'open' as const,
      progress: { approved: 0, pending: 0, required: 1, pet: null },
      task: {
        id: 'w',
        title: 'Shear a sheep',
        description: null,
        proof_hint: null,
        required_count: 1,
        item_id: 1737,
      },
    };
    const { container, rerender } = render(<DelveTile tile={open} onOpen={() => {}} />);
    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/\/delve\/icon\/1737$/);
    rerender(<DelveTile tile={{ row: 2, col: 0, state: 'locked' }} onOpen={() => {}} />);
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('the shaft', () => {
  const second = {
    row: 1,
    col: 3,
    state: 'open' as const,
    task: { id: 'd', title: 'Second open', description: null, proof_hint: null, required_count: 1 },
  };

  it('shows depth, a legend for every state, and marks the deepest reached row', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    expect(await screen.findByText(/Depth 1 of 9/)).toBeTruthy();
    for (const word of ['Locked', 'Open', 'Waiting on review', 'Done'])
      expect(screen.getByText(word)).toBeTruthy();
    expect(screen.getByText('Deepest reached')).toBeTruthy();
    expect(screen.getByText('Row 1')).toBeTruthy();
  });

  it('task panel: proof hint in its own box, preview after choosing a file, Escape closes', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const panel = screen.getByRole('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('false');
    expect(screen.getByRole('heading', { name: 'How to prove it' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Screenshot'), {
      target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] },
    });
    expect(screen.getByAltText('Selected screenshot').getAttribute('src')).toBe('blob:test');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('picking another open tile while the panel is open switches it', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, tiles: [...live.tiles, second] });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    expect(screen.getByRole('heading', { name: 'Open task' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Row 1, column 4, open'));
    expect(screen.getByRole('heading', { name: 'Second open' })).toBeTruthy();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
});
