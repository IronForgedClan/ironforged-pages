/**
 * foldable/keepPlace: restoring the scroll position of the element under a point across a layout
 * switch.
 */

import { describe, expect, it, vi } from 'vitest';
import { keepPlace } from './keepPlace';

function fakeEl(tops: number[], parent: unknown = null) {
  let i = 0;
  return {
    isConnected: true,
    parentElement: parent,
    getBoundingClientRect: () => ({ top: tops[Math.min(i++, tops.length - 1)] }),
  };
}

describe('keepPlace', () => {
  it('scrolls the nearest scrolling ancestor back by how far the anchor moved', () => {
    const pane = { scrollBy: vi.fn(), parentElement: null, overflowY: 'auto' };
    const anchor = fakeEl([120, 420], pane);
    const apply = vi.fn();
    keepPlace(
      { elementFromPoint: () => anchor as unknown as Element },
      { x: 10, y: 10 },
      apply,
      (el) => ({ overflowY: (el as unknown as { overflowY?: string }).overflowY ?? 'visible' }),
    );
    expect(apply).toHaveBeenCalledOnce();
    expect(pane.scrollBy).toHaveBeenCalledWith(0, 300);
  });

  it('does nothing when the anchor did not move or there is no anchor', () => {
    const pane = { scrollBy: vi.fn(), parentElement: null, overflowY: 'auto' };
    const style = () => ({ overflowY: 'auto' });
    keepPlace(
      { elementFromPoint: () => fakeEl([50, 50], pane) as unknown as Element },
      { x: 0, y: 0 },
      () => {},
      style,
    );
    keepPlace({ elementFromPoint: () => null }, { x: 0, y: 0 }, () => {}, style);
    keepPlace({}, { x: 0, y: 0 }, () => {}, style);
    expect(pane.scrollBy).not.toHaveBeenCalled();
  });
});
