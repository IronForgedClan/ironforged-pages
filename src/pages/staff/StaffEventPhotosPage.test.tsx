/** Tests for Event Photos: list, edit, reorder, remove and the upload queue. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { HomepageSlide } from '@/lib/homepageSlides';

const api = vi.hoisted(() => ({
  fetchAllSlides: vi.fn(),
  uploadSlide: vi.fn(),
  updateSlide: vi.fn(),
  reorderSlides: vi.fn(),
  deleteSlide: vi.fn(),
}));
vi.mock('@/lib/homepageSlides', async (orig) => ({ ...(await orig<object>()), ...api }));

import { StaffEventPhotosPage } from './StaffEventPhotosPage';

const rows: HomepageSlide[] = [
  { id: 'a', image_url: '/a.webp', caption: 'Alpha', hidden: false, position: 0 },
  { id: 'b', image_url: '/b.webp', caption: 'Bravo', hidden: true, position: 1 },
];
const file = (name: string, type = 'image/png', size = 10) =>
  new File([new Uint8Array(size)], name, { type });
const cards = () => screen.getAllByRole('listitem');

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.fetchAllSlides.mockResolvedValue(rows.map((r) => ({ ...r })));
  api.updateSlide.mockImplementation(async (id: string, patch: object) => ({
    ...rows.find((r) => r.id === id)!,
    ...patch,
  }));
  api.reorderSlides.mockResolvedValue(undefined);
  api.deleteSlide.mockResolvedValue(undefined);
});

describe('StaffEventPhotosPage', () => {
  it('lists photos in order with a Hidden badge', async () => {
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(within(cards()[0]).getByDisplayValue('Alpha')).toBeTruthy();
    expect(within(cards()[1]).getByText('Hidden')).toBeTruthy();
  });

  it('saves an edited caption', async () => {
    render(<StaffEventPhotosPage />);
    const input = await screen.findByDisplayValue('Alpha');
    fireEvent.change(input, { target: { value: 'Alpha 2' } });
    fireEvent.blur(input);
    await waitFor(() => expect(api.updateSlide).toHaveBeenCalledWith('a', { caption: 'Alpha 2' }));
  });

  it('moves a photo down and sends the new order', async () => {
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.click(within(cards()[0]).getByRole('button', { name: /move down/i }));
    await waitFor(() => expect(api.reorderSlides).toHaveBeenCalledWith(['b', 'a']));
  });

  it('asks before removing, in the page', async () => {
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.click(within(cards()[0]).getByRole('button', { name: 'Remove' }));
    expect(api.deleteSlide).not.toHaveBeenCalled();
    fireEvent.click(within(cards()[0]).getByRole('button', { name: /yes, remove/i }));
    await waitFor(() => expect(api.deleteSlide).toHaveBeenCalledWith('a'));
    await waitFor(() => expect(cards()).toHaveLength(1));
  });

  it('uploads chosen files one after another, each with its own caption, and retries a failed one', async () => {
    api.uploadSlide
      .mockResolvedValueOnce({
        id: 'c',
        image_url: '/c.png',
        caption: 'One',
        hidden: false,
        position: 2,
      })
      .mockRejectedValueOnce(new Error('Could not store the photo. Try again.'))
      .mockResolvedValueOnce({
        id: 'd',
        image_url: '/d.png',
        caption: null,
        hidden: false,
        position: 3,
      });
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [file('one.png'), file('two.png')] },
    });
    const captions = screen.getAllByLabelText(/caption for .*.(png|gif)$/i);
    expect(captions).toHaveLength(2);
    fireEvent.change(captions[0], { target: { value: 'One' } });
    fireEvent.click(screen.getByRole('button', { name: /upload 2 photos/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /retry two.png/i })).toBeTruthy(),
    );
    expect(api.uploadSlide.mock.calls[0]).toEqual([
      expect.objectContaining({ name: 'one.png' }),
      'One',
    ]);
    expect(api.uploadSlide.mock.calls[1]).toEqual([
      expect.objectContaining({ name: 'two.png' }),
      '',
    ]);
    fireEvent.click(screen.getByRole('button', { name: /retry two.png/i }));
    await waitFor(() => expect(api.uploadSlide).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(cards()).toHaveLength(4));
  });

  it('rejects files that are too big or not PNG/JPG/WebP before uploading', async () => {
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: {
        files: [file('big.png', 'image/png', 10 * 1024 * 1024 + 1), file('anim.gif', 'image/gif')],
      },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/big\.png.*10 MB/);
    expect(screen.getByRole('alert').textContent).toMatch(/anim\.gif.*PNG, JPG or WebP/);
    expect(screen.queryAllByLabelText(/caption for .*.(png|gif)$/i)).toHaveLength(0);
  });

  it('keeps previews alive while captions are typed, and frees one when it is dropped', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [file('one.png'), file('two.png')] },
    });
    fireEvent.change(screen.getAllByLabelText(/caption for .*\.png$/i)[0], {
      target: { value: 'typing' },
    });
    expect(revoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Drop' })[0]);
    expect(revoke).toHaveBeenCalledTimes(1);
    revoke.mockRestore();
  });

  it('blocks a second move until the first reorder is saved', async () => {
    let finish: () => void = () => {};
    api.reorderSlides.mockImplementation(() => new Promise<void>((r) => (finish = r)));
    render(<StaffEventPhotosPage />);
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.click(within(cards()[0]).getByRole('button', { name: /move down/i }));
    expect(
      (within(cards()[0]).getByRole('button', { name: /move down/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    finish();
    await waitFor(() =>
      expect(
        (within(cards()[0]).getByRole('button', { name: /move down/i }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
  });

  it('explains the empty state', async () => {
    api.fetchAllSlides.mockResolvedValue([]);
    render(<StaffEventPhotosPage />);
    expect(await screen.findByText(/only the landing slide/i)).toBeTruthy();
  });
});
