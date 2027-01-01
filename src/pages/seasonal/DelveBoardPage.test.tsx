/**
 * Tests for the Delve member board: tile states and icons, the claim panel (paste, pet, teammate),
 * the team's submissions and the shaft layout.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DelveBoardPage } from '@/pages/seasonal/DelveBoardPage';
import { DelveApiError, fetchDelveBoard, submitDelveClaim } from '@/lib/delve';

vi.mock('@/lib/delve', async (orig) => ({
  ...(await orig<typeof import('@/lib/delve')>()),
  fetchDelveBoard: vi.fn(),
  submitDelveClaim: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { rsn: 'Alpha' } }) }));
vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));

const team = { slot: 1, name: 'Red Crew', color: '#cc3333', members: ['Alpha', 'Lynx Titan'] };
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

  it('says when an unfinished tile has claims waiting for review, and is still a button', async () => {
    const { DelveTile } = await import('./DelveTile');
    const tile = {
      row: 1,
      col: 0,
      state: 'open' as const,
      progress: { approved: 0, pending: 1, required: 4, pet: null },
      task: { id: 'm', title: 'Four', description: null, proof_hint: null, required_count: 4 },
    };
    render(<DelveTile tile={tile} onOpen={() => {}} />);
    const btn = screen.getByRole('button', { name: /0\/4 approved, 1 waiting review/ });
    expect(btn.querySelector('.if-delve-mark')).toBeTruthy();
  });

  it('without onOpen (staff live view) no tile is a button', async () => {
    const { DelveTile } = await import('./DelveTile');
    render(<DelveTile tile={{ row: 1, col: 0, state: 'open', task: live.tiles[1].task }} />);
    expect(screen.queryByRole('button')).toBeNull();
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
    await waitFor(() =>
      expect(submitDelveClaim).toHaveBeenCalledWith('b', file, '', true, undefined, undefined),
    );
    unmount();

    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, pet_rows_used: [1] });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    expect(screen.queryByLabelText(/Use our pet for this row/)).toBeNull();
  });

  it('never offers a staff override', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    expect(screen.queryByRole('button', { name: /override/i })).toBeNull();
  });

  it('a screenshot pasted from the clipboard is picked', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const file = new File(['x'], 'image.png', { type: 'image/png' });
    fireEvent.paste(screen.getByRole('dialog'), { clipboardData: { files: [file] } });
    expect(await screen.findByAltText('Selected screenshot')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Submit' })).not.toBeDisabled();
  });

  it('submits for a teammate picked from the team, never yourself', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    vi.mocked(submitDelveClaim).mockResolvedValue({ id: 'x' });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const file = new File(['x'], 'p.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Screenshot'), { target: { files: [file] } });
    fireEvent.click(screen.getByLabelText(/Submitting for a teammate/));
    const pick = screen.getByLabelText('Teammate') as HTMLSelectElement;
    expect([...pick.options].map((o) => o.value)).toEqual(['', 'Lynx Titan']);
    fireEvent.change(pick, { target: { value: 'Lynx Titan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(submitDelveClaim).toHaveBeenCalledWith('b', file, '', false, 'Lynx Titan', undefined),
    );
  });

  it('hovering a tile with the mouse shows its summary; leaving hides it', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    const tile = await screen.findByLabelText('Row 1, column 2, open');
    fireEvent.pointerEnter(tile, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip').textContent).toContain('Click to claim');
    fireEvent.pointerLeave(tile, { pointerType: 'mouse' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('rejected claims stay out of the list and open in their own dialog with the reason', async () => {
    const rejected = (id: string, rsn: string, note: string | null) => ({
      id,
      task_id: 'b',
      title: 'Open task',
      row: 1,
      rsn,
      status: 'rejected' as const,
      pet: false,
      submitted_at: '2026-12-24T10:00:00Z',
      image_url: null,
      review_note: note,
      reviewed_at: '2026-12-24T12:00:00Z',
    });
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      ...live,
      submissions: [
        rejected('r1', 'Lynx Titan', 'Drop message is cut off'),
        rejected('r2', 'Alpha', null),
      ],
    });
    render(<DelveBoardPage />);
    const tile = await screen.findByLabelText('Row 1, column 2, open, 2 rejected');
    fireEvent.click(tile);
    const panel = screen.getByRole('dialog');
    expect(screen.queryByRole('region', { name: 'Submissions for this tile' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Rejected \(2\)/ }));
    const why = screen.getByRole('dialog', { name: 'Rejected claims' });
    expect(why.textContent).toContain('Drop message is cut off');
    expect(why.textContent).toContain('No reason given');
    expect(why.textContent).toContain('Lynx Titan');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Rejected claims' })).toBeNull();
    expect(screen.getByRole('dialog')).toBe(panel);
  });

  it('the team log button opens every recent claim, filters by status, and opens a tile from a row', async () => {
    const sub = (
      id: string,
      task_id: string,
      title: string,
      status: 'pending' | 'approved' | 'rejected',
      extra = {},
    ) => ({
      id,
      task_id,
      title,
      row: 1,
      rsn: 'Lynx Titan',
      status,
      pet: false,
      submitted_at: '2026-12-24T10:00:00Z',
      image_url: null,
      ...extra,
    });
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      ...live,
      submissions: [
        sub('s1', 'c', 'Pending task', 'pending'),
        sub('s2', 'a', 'Done task', 'approved'),
        sub('s3', 'b', 'Open task', 'rejected', { review_note: 'Drop message is cut off' }),
      ],
    });
    render(<DelveBoardPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Team submissions, 1 waiting review' }),
    );
    const log = screen.getByRole('dialog', { name: 'Team submissions' });
    expect(log.querySelectorAll('li[data-status]')).toHaveLength(3);
    expect(log.textContent).toContain('Drop message is cut off');

    fireEvent.click(screen.getByRole('button', { name: /^Rejected 1$/ }));
    expect(log.querySelectorAll('li[data-status]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Waiting 1$/ }));
    expect(log.textContent).toContain('Pending task');
    expect(log.textContent).not.toContain('Done task');

    // A whole row opens its tile, completed ones included.
    fireEvent.click(screen.getByRole('button', { name: /^All 3$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Open tile Done task' }));
    expect(screen.queryByRole('dialog', { name: 'Team submissions' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Submissions for this tile' }).textContent).toContain(
      'Lynx Titan',
    );
    fireEvent.keyDown(window, { key: 'Escape' });

    fireEvent.click(screen.getByRole('button', { name: 'Team submissions, 1 waiting review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open tile Open task' }));
    expect(screen.queryByRole('dialog', { name: 'Team submissions' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeTruthy();
  });

  it('has no jump-to-open-tiles button', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    await screen.findByRole('grid', { name: 'Delve board' });
    expect(screen.queryByRole('button', { name: 'Jump to open tiles' })).toBeNull();
  });

  it('the team log says so when nothing has been sent, and Escape closes it', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, submissions: [] });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Team submissions' }));
    expect(screen.getByRole('dialog', { name: 'Team submissions' }).textContent).toContain(
      'Nothing sent yet',
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Team submissions' })).toBeNull();
  });

  it('a tile with pieces asks which one; a piece already sent is taken and cannot be picked', async () => {
    const parts = [
      { name: "Skull of Vet'ion", count: 1 },
      { name: 'Fangs of Venenatis', count: 1 },
      { name: 'Claws of Callisto', count: 1 },
    ];
    const tiles = live.tiles.map((t) =>
      t.task?.id === 'b'
        ? {
            ...t,
            progress: { approved: 0, pending: 1, required: 3, pet: null },
            task: { ...t.task, required_count: 3, parts },
          }
        : t,
    );
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      ...live,
      tiles,
      submissions: [
        {
          id: 's1',
          task_id: 'b',
          title: 'Open task',
          row: 1,
          rsn: 'Lynx Titan',
          status: 'pending',
          pet: false,
          part: "Skull of Vet'ion",
          submitted_at: '2026-12-24T10:00:00Z',
          image_url: null,
        },
      ],
    });
    vi.mocked(submitDelveClaim).mockResolvedValue({ id: 'x' });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText(/Row 1, column 2, open/));
    const skull = screen.getByRole('radio', { name: /Skull of Vet'ion/ });
    expect(skull).toBeDisabled();
    expect(skull.closest('label')?.textContent).toContain('Lynx Titan');
    fireEvent.change(screen.getByLabelText('Screenshot'), {
      target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] },
    });
    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /Fangs of Venenatis/ }));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(vi.mocked(submitDelveClaim).mock.calls[0]?.[5]).toBe('Fangs of Venenatis'),
    );
  });

  it('a tile with alternatives shows "or" between them', async () => {
    const parts = [
      { name: 'Helm', count: 1, option: 0 },
      { name: 'Boots', count: 1, option: 0 },
      { name: 'Amulet', count: 25, option: 1 },
    ];
    const tiles = live.tiles.map((t) =>
      t.task?.id === 'b' ? { ...t, task: { ...t.task, required_count: 2, parts } } : t,
    );
    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, tiles });
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText(/Row 1, column 2, open/));
    const group = screen.getByRole('group', { name: 'Which piece is this?' });
    expect(group.textContent).toMatch(/Boots.*or.*Amulet/);
    expect(screen.getAllByText('or')).toHaveLength(1);
  });

  it('the tile panel is a centred modal that closes from its backdrop', async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    fireEvent.click(await screen.findByLabelText('Row 1, column 2, open'));
    const panel = screen.getByRole('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.textContent).toContain('1 pt');
    fireEvent.click(screen.getByTestId('delve-panel-backdrop'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("a tile's panel lists that tile's submissions; waiting and finished tiles open read-only", async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({
      ...live,
      submissions: [
        {
          id: 's1',
          task_id: 'c',
          title: 'Pending task',
          row: 1,
          rsn: 'Lynx Titan',
          status: 'pending',
          pet: false,
          submitted_at: '2026-12-24T10:00:00Z',
          image_url: 'https://api.example/media/seasonal-drops/a.png',
        },
        {
          id: 's2',
          task_id: 'a',
          title: 'Done task',
          row: 1,
          rsn: 'Alpha',
          status: 'approved',
          pet: true,
          submitted_at: '2026-12-23T10:00:00Z',
          image_url: null,
        },
      ],
    });
    render(<DelveBoardPage />);
    await screen.findByLabelText('Row 1, column 2, open');
    expect(screen.queryByRole('region', { name: 'Team submissions' })).toBeNull();

    fireEvent.click(screen.getByLabelText('Row 1, column 3, pending'));
    const panel = screen.getByRole('dialog');
    expect(panel.textContent).toContain('Lynx Titan');
    expect(panel.textContent).toContain('Waiting review');
    expect(panel.textContent).not.toContain('Alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Screenshot for Pending task' }));
    const viewer = screen.getByRole('dialog', { name: 'Screenshot from Lynx Titan' });
    expect(viewer.querySelector('img')?.getAttribute('src')).toBe(
      'https://api.example/media/seasonal-drops/a.png',
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Screenshot from Lynx Titan' })).toBeNull();
    expect(screen.getByRole('dialog')).toBe(panel);
    expect(screen.queryByLabelText('Screenshot')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();

    fireEvent.click(screen.getByLabelText('Row 1, column 1, completed'));
    expect(screen.getByRole('dialog').textContent).toContain('Approved');
    expect(screen.getByRole('dialog').textContent).toContain('Pet');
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

  it("shows the team's points between its name and its depth", async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue(live);
    render(<DelveBoardPage />);
    const pts = await screen.findByText('1 point');
    const name = screen.getByText('Red Crew');
    const depth = screen.getByText(/^Depth /);
    expect(name.compareDocumentPosition(pts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pts.compareDocumentPosition(depth) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('re-reads the board every 30 seconds and keeps it on screen when a refresh fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      vi.mocked(fetchDelveBoard).mockResolvedValue(live);
      render(<DelveBoardPage />);
      await screen.findByLabelText('Row 1, column 2, open');
      const before = vi.mocked(fetchDelveBoard).mock.calls.length;
      vi.mocked(fetchDelveBoard).mockRejectedValueOnce(new Error('offline'));
      await vi.advanceTimersByTimeAsync(30_000);
      expect(vi.mocked(fetchDelveBoard).mock.calls.length).toBe(before + 1);
      expect(screen.getByLabelText('Row 1, column 2, open')).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks a row whose pet is used and says so in that row's claim panel", async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, pet_rows_used: [1] });
    render(<DelveBoardPage />);
    expect(await screen.findByText('Row 1, pet used')).toBeTruthy();
    expect(screen.getByText('Row 2')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Row 1, column 2, open'));
    expect(screen.getByText(/pet for this row is already used/)).toBeTruthy();
    expect(screen.queryByLabelText(/Use our pet/)).toBeNull();
  });

  it("staff view: loads the given team's board and opens tiles read-only", async () => {
    vi.mocked(fetchDelveBoard).mockResolvedValue({ ...live, pet_rows_used: [1] });
    render(<DelveBoardPage team={2} />);
    expect(await screen.findByText('Row 1, pet used')).toBeTruthy();
    expect(fetchDelveBoard).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByLabelText('Row 1, column 2, open'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();
    expect(screen.queryByLabelText('Screenshot')).toBeNull();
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
    expect(screen.getByRole('heading', { name: 'How to prove it' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Screenshot'), {
      target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] },
    });
    expect(screen.getByAltText('Selected screenshot').getAttribute('src')).toBe('blob:test');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
