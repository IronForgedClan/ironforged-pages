/** Rank ladder positioning for the profile page's rank bar. */
/** A rung of the clan's rank ladder. */
export type LadderRank = { key: string; name: string; minPoints: number };

/**
 * Where `total` sits on the ladder, as a 0–100 position. Rungs are evenly spaced (the
 * point gaps between ranks grow fast), and the marker moves through the band it is in.
 *
 * @param ranks - The ladder, lowest rank first.
 * @param total - The member's clan points.
 * @returns The index of the rank reached and the marker position.
 */
export function ladderPosition(ranks: LadderRank[], total: number): { index: number; pct: number } {
  let index = 0;
  for (let i = 0; i < ranks.length; i++) if (total >= ranks[i].minPoints) index = i;
  const here = ranks[index];
  const next = ranks[index + 1];
  const within = next ? (total - here.minPoints) / (next.minPoints - here.minPoints) : 0;
  const steps = Math.max(1, ranks.length - 1);
  return { index, pct: (Math.min(steps, index + Math.max(0, Math.min(1, within))) / steps) * 100 };
}
