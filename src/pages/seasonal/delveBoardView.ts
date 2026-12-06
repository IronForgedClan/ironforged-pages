/** Pure view rules for the Delve member board: how deep the team has dug, and how dark the rock below is. */

/** The lowest row with any opened tile (open, pending or completed); row 1 is always playable. */
export function deepestReached(tiles: Array<{ row: number; state: string }>): number {
  let deepest = 1;
  for (const t of tiles) if (t.state !== 'locked' && t.row > deepest) deepest = t.row;
  return deepest;
}

/** Darkness (0-0.7) laid over a row below the deepest reached one: deeper rock is darker. */
export function rockShade(row: number, deepest: number): number {
  const below = row - deepest;
  return below <= 0 ? 0 : Math.min(0.7, 0.2 + 0.1 * below);
}
