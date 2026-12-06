/** Tests for the Delve board view rules: deepest reached row and rock shade. */
import { describe, expect, it } from 'vitest';
import { deepestReached, rockShade } from './delveBoardView';

const t = (row: number, state: 'locked' | 'open' | 'pending' | 'completed') => ({
  row,
  col: 0,
  state,
});

describe('deepestReached', () => {
  it('is the lowest row with any opened tile (open, pending or completed)', () => {
    expect(deepestReached([t(1, 'open'), t(2, 'locked'), t(3, 'locked')])).toBe(1);
    expect(deepestReached([t(1, 'completed'), t(2, 'pending'), t(3, 'locked')])).toBe(2);
    expect(
      deepestReached([t(1, 'completed'), t(2, 'completed'), t(3, 'open'), t(4, 'locked')]),
    ).toBe(3);
  });
  it('is 1 when nothing is open yet (row 1 is always playable)', () => {
    expect(deepestReached([t(1, 'locked')])).toBe(1);
  });
});

describe('rockShade', () => {
  it('is 0 at or above the deepest row and grows with distance, capped', () => {
    expect(rockShade(3, 3)).toBe(0);
    expect(rockShade(1, 3)).toBe(0);
    expect(rockShade(4, 3)).toBeGreaterThan(0);
    expect(rockShade(6, 3)).toBeGreaterThan(rockShade(4, 3));
    expect(rockShade(30, 3)).toBeLessThanOrEqual(0.7);
  });
});
