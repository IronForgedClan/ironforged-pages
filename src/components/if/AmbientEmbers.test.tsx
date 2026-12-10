/** Tests AmbientEmbers: shown behind ordinary pages, absent on the home page and under reduced motion. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AmbientEmbers } from './AmbientEmbers';

const reducedMotion = (matches: boolean) =>
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches } as MediaQueryList);

describe('AmbientEmbers', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws a click-through ember layer on ordinary pages', () => {
    reducedMotion(false);
    render(<AmbientEmbers off={false} />);
    const layer = screen.getByTestId('ambient-embers');
    expect(layer).toHaveClass('pointer-events-none');
    expect(layer.children.length).toBeGreaterThan(0);
  });

  it('stays off where the home hero already has embers', () => {
    reducedMotion(false);
    render(<AmbientEmbers off />);
    expect(screen.queryByTestId('ambient-embers')).toBeNull();
  });

  it('stays off when the user prefers reduced motion', () => {
    reducedMotion(true);
    render(<AmbientEmbers off={false} />);
    expect(screen.queryByTestId('ambient-embers')).toBeNull();
  });
});
