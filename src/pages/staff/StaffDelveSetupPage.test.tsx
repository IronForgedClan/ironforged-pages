/**
 * Tests for the Seasonal console Board section: generate, edit, order, import and the
 * started-event lock.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StaffDelveSetupPage from '@/pages/staff/StaffDelveSetupPage';

const H = 3600e3;
let tasks: Array<Record<string, unknown>>;
let fixedRows: number[];
let startsAt: string;
let sizeOverride: { rows: number; cols: number } | null;
let debugOn: boolean;

function seed(counts: number[]) {
  tasks = counts.flatMap((n, i) =>
    Array.from({ length: n }, (_, k) => ({
      id: `t${i + 1}-${k}`,
      row_index: i + 1,
      title: `Task ${i + 1}.${k}`,
      description: null,
      proof_hint: null,
      required_count: 1,
      position: k,
      auto_approve: k === 1 ? 0 : 1,
    })),
  );
}

const calls = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([u, init]) => ({ url: String(u), init: init as RequestInit | undefined }));
const sent = (suffix: string, method: string) =>
  calls().find((c) => c.url.endsWith(suffix) && (c.init?.method ?? 'GET') === method);

function renderPage(path = '/staff/seasonal/delve') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <StaffDelveSetupPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  fixedRows = [2];
  sizeOverride = null;
  debugOn = false;
  startsAt = new Date(Date.now() + H).toISOString();
  seed([15, 15, 15, 15, 15, 15, 15, 15, 14]);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (u: string) => {
      const url = String(u);
      const body = url.endsWith('/delve/tasks')
        ? {
            tasks,
            fixed_rows: fixedRows,
            starts_at: startsAt,
            locked: Date.parse(startsAt) <= Date.now(),
            ...(sizeOverride ?? {}),
            ...(debugOn ? { debug: true } : {}),
          }
        : url.endsWith('/delve/live')
          ? { teams: [] }
          : url.endsWith('/seasonal-event/config')
            ? {
                event: {
                  name: 'Delve Test',
                  starts_at: startsAt,
                  ends_at: new Date(Date.now() + 9 * H).toISOString(),
                  status: 'active',
                },
              }
            : { tasks: [], success: true };
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
});

describe('StaffDelveSetupPage', () => {
  it('staging debug: Clear board history asks first, then posts the reset', async () => {
    debugOn = true;
    const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderPage();
    const btn = await screen.findByRole('button', { name: /Clear board history/i });
    fireEvent.click(btn);
    expect(sent('/delve/debug/reset', 'POST')).toBeUndefined();
    fireEvent.click(btn);
    await waitFor(() => expect(sent('/delve/debug/reset', 'POST')).toBeDefined());
    expect(ask).toHaveBeenCalledTimes(2);
    ask.mockRestore();
  });

  it('no Clear board history without the debug flag', async () => {
    renderPage();
    await screen.findByRole('button', { name: /Generate boards/i });
    expect(screen.queryByRole('button', { name: /Clear board history/i })).toBeNull();
  });

  it('disables Generate boards while any row is short of 15, and shows board state', async () => {
    renderPage();
    expect(await screen.findByLabelText('Row 9, 14 of 15 tasks')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate boards/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import CSV' })).toBeEnabled();
  });

  it('enables Generate boards when every row is exactly 15', async () => {
    seed([15, 15, 15, 15, 15, 15, 15, 15, 15]);
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Generate boards/i })).toBeEnabled(),
    );
  });

  it('clicking a ladder row switches the table', async () => {
    renderPage();
    fireEvent.click(await screen.findByLabelText(/^Row 3, 15 of 15/));
    expect(await screen.findByRole('heading', { name: /Row 3/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Edit title of Task 3.0')).toBeInTheDocument();
  });

  it('Enter saves an edited title; Escape sends nothing and restores', async () => {
    renderPage();
    fireEvent.click(await screen.findByLabelText('Edit title of Task 1.0'));
    const input = screen.getByLabelText('title of Task 1.0');
    fireEvent.change(input, { target: { value: 'Kill a mole' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      const put = sent('/tasks/t1-0', 'PUT');
      expect(put).toBeTruthy();
      expect(JSON.parse(String(put!.init!.body))).toMatchObject({
        title: 'Kill a mole',
        row_index: 1,
        required_count: 1,
      });
    });

    vi.mocked(fetch).mockClear();
    fireEvent.click(await screen.findByLabelText('Edit title of Task 1.1'));
    const other = screen.getByLabelText('title of Task 1.1');
    fireEvent.change(other, { target: { value: 'Nope' } });
    fireEvent.keyDown(other, { key: 'Escape' });
    expect(screen.getByLabelText('Edit title of Task 1.1')).toHaveTextContent('Task 1.1');
    expect(sent('/tasks/t1-1', 'PUT')).toBeUndefined();
  });

  it('pieces typed as "a + 2x b" are sent as a list, and Needs then shows their total', async () => {
    renderPage();
    fireEvent.click(await screen.findByLabelText('Edit pieces of Task 1.0'));
    const input = screen.getByLabelText('pieces of Task 1.0');
    fireEvent.change(input, { target: { value: "Skull of Vet'ion + 2x Zombie axe" } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      const put = sent('/tasks/t1-0', 'PUT');
      expect(put).toBeTruthy();
      expect(JSON.parse(String(put!.init!.body))).toMatchObject({
        parts: [
          { name: "Skull of Vet'ion", count: 1 },
          { name: 'Zombie axe', count: 2 },
        ],
        required_count: 3,
      });
    });
    expect(screen.queryByLabelText('Edit screenshots needed for Task 1.0')).toBeNull();
    expect(screen.getByTitle('Set by its pieces')).toHaveTextContent('3');
  });

  it('the Auto-approve box turns a tile off, even once the event has started', async () => {
    startsAt = new Date(Date.now() - H).toISOString();
    renderPage();
    const box = await screen.findByLabelText('Auto-approve Task 1.0');
    expect((box as HTMLInputElement).checked).toBe(true);
    // The API sends 0 for a tile that's switched off.
    expect((screen.getByLabelText('Auto-approve Task 1.1') as HTMLInputElement).checked).toBe(
      false,
    );
    fireEvent.click(box);
    await waitFor(() => {
      const put = sent('/tasks/t1-0', 'PUT');
      expect(put).toBeTruthy();
      expect(JSON.parse(String(put!.init!.body))).toMatchObject({ auto_approve: false });
    });
  });

  it('order buttons are off while shuffling; with shuffle off, Down sends the swapped order', async () => {
    renderPage();
    expect(await screen.findByLabelText('Move Task 1.0 down')).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/^Row 2, 15 of 15/));
    fireEvent.click(await screen.findByLabelText('Move Task 2.0 down'));
    await waitFor(() => {
      const put = sent('/rows/2/order', 'PUT');
      expect(put).toBeTruthy();
      const ids = JSON.parse(String(put!.init!.body)).task_ids;
      expect(ids.slice(0, 2)).toEqual(['t2-1', 't2-0']);
    });
  });

  it('a started event locks add, delete, order and import', async () => {
    startsAt = new Date(Date.now() - H).toISOString();
    renderPage();
    expect(await screen.findByText(/Locked: the event has started/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Fill missing boards/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Delete Task 1.0')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import CSV' })).toBeDisabled();
  });

  it('row paste sends every line into the selected row in one bulk call', async () => {
    renderPage('/staff/seasonal/delve?row=9');
    fireEvent.click(await screen.findByRole('button', { name: 'Paste / Import' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Tasks to import'), {
      target: { value: 'Last task\tdesc\tproof\t2' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save 1 task' }));
    await waitFor(() => {
      const post = sent('/tasks/bulk', 'POST');
      expect(post).toBeTruthy();
      expect(JSON.parse(String(post!.init!.body))).toEqual({
        replace: false,
        tasks: [
          {
            row_index: 9,
            title: 'Last task',
            description: 'desc',
            proof_hint: 'proof',
            required_count: 2,
            item_id: null,
          },
        ],
      });
    });
  });

  it('all-rows import blocks a bad line and sends replace when ticked', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Import CSV' }));
    const dialog = screen.getByRole('dialog');
    const box = within(dialog).getByLabelText('Tasks to import');
    fireEvent.change(box, { target: { value: '1,Ok\n12,Bad' } });
    expect(within(dialog).getByText('line 2: row must be 1-9')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Save 1 task/ })).toBeDisabled();
    fireEvent.change(box, { target: { value: '1,First\n2,Second,desc,proof,3' } });
    fireEvent.click(within(dialog).getByLabelText(/Replace all existing tasks/));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save 2 tasks' }));
    await waitFor(() =>
      expect(JSON.parse(String(sent('/tasks/bulk', 'POST')!.init!.body)).replace).toBe(true),
    );
  });
  it('follows the event board size: a 4 x 6 board shows four rows of six', async () => {
    tasks = Array.from({ length: 24 }, (_, i) => ({
      id: `s${i}`,
      row_index: Math.floor(i / 6) + 1,
      title: `Small ${i}`,
      description: null,
      proof_hint: null,
      required_count: 1,
      position: i % 6,
    }));
    sizeOverride = { rows: 4, cols: 6 };
    renderPage();
    expect(await screen.findByLabelText('Row 4, 6 of 6 tasks')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Row 5,/)).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Generate boards/i })).toBeEnabled(),
    );
  });
});
