/**
 * Drawn icons for the sidebar profile's stat strip (Clan points, XP this month), in the same style
 * as IngotIcon: flat shaded faces lit from above, a dark #262a30 outline, vector so they stay sharp.
 * Decorative (`aria-hidden`): the row's label already names the number.
 */

type IconProps = { size?: number; className?: string };

const OUTLINE = '#262a30';

/** Gold cup on a stepped base, for clan points. */
export function TrophyIcon({ size = 22, className = '' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 ${className}`}
      strokeLinejoin="round"
    >
      {/* handles: an outline stroke under a gold one, so they read as solid metal */}
      <path
        d="M6.5 6H3.5v2.5c0 2 1.5 3.2 3.6 3.3M17.5 6h3v2.5c0 2-1.5 3.2-3.6 3.3"
        fill="none"
        stroke={OUTLINE}
        strokeWidth="3"
      />
      <path
        d="M6.5 6H3.5v2.5c0 2 1.5 3.2 3.6 3.3M17.5 6h3v2.5c0 2-1.5 3.2-3.6 3.3"
        fill="none"
        stroke="#d9a032"
        strokeWidth="1.2"
      />
      {/* bowl: shaded side, lit side, then the rim */}
      <path d="M6 4h12v5c0 3.6-2.7 6-6 6s-6-2.4-6-6Z" fill="#b8801f" stroke={OUTLINE} />
      <path d="M12 4h6v5c0 3.6-2.7 6-6 6Z" fill="#f0c04a" />
      <path d="M6 4h12v1.6H6Z" fill="#ffe08a" stroke={OUTLINE} />
      <path d="M8.2 7.2v2.4" stroke="#ffffff" strokeLinecap="round" opacity="0.8" />
      {/* stem and base */}
      <path d="M10.5 15h3v3h-3Z" fill="#9a6a1a" stroke={OUTLINE} />
      <path d="M7 18h10v3H7Z" fill="#6f4a14" stroke={OUTLINE} />
      <path d="M7 18h10v1H7Z" fill="#c48a2a" />
    </svg>
  );
}

/** Three rising bars, for XP gained this month. */
export function XpBarsIcon({ size = 22, className = '' }: IconProps) {
  // x and top edge of each bar; all stand on y = 21.
  const bars = [
    [2.5, 14],
    [9, 9.5],
    [15.5, 4],
  ];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 ${className}`}
      strokeLinejoin="round"
    >
      {bars.map(([x, top]) => (
        <g key={x}>
          {/* front face, then the lit top strip */}
          <path d={`M${x} ${top}h6v${21 - top}h-6Z`} fill="#3c9a3f" stroke={OUTLINE} />
          <path d={`M${x} ${top}h6v1.8h-6Z`} fill="#8fe07a" stroke={OUTLINE} />
        </g>
      ))}
    </svg>
  );
}
