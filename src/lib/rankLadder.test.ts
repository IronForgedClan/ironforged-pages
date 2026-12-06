/** rankLadder ladderPosition: where a member's points sit on the rank ladder. */

import { describe, expect, it } from 'vitest';
import { ladderPosition, type LadderRank } from '@/lib/rankLadder';

const ranks: LadderRank[] = [0, 700, 1500, 3000, 5000, 9000, 13000, 20000].map((minPoints, i) => ({
  key: `r${i}`,
  name: `R${i}`,
  minPoints,
}));

describe('ladderPosition', () => {
  it('places a member inside the band they are in', () => {
    // 9,348 is Legend (index 5), 348 of the 4,000 to Myth.
    const { index, pct } = ladderPosition(ranks, 9348);
    expect(index).toBe(5);
    expect(pct).toBeCloseTo(((5 + 348 / 4000) / 7) * 100);
  });

  it('pins the ends', () => {
    expect(ladderPosition(ranks, 0)).toEqual({ index: 0, pct: 0 });
    expect(ladderPosition(ranks, 50000)).toEqual({ index: 7, pct: 100 });
  });
});
