/** Decorative ingot icon for amounts of clan ingots, sized to sit on the text baseline. */

/**
 * The game's silver bar, traced face for face from the wiki render into an SVG
 * (public/osrs-icons/svg/silver-bar.svg) so it stays sharp at icon sizes. `alt=""` because the
 * number beside it already says "ingots"; the right margin keeps the number off the bar.
 */
export function IngotIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/osrs-icons/svg/silver-bar.svg"
      alt=""
      width={size}
      height={size}
      className={`if-ingot inline-block shrink-0 object-contain align-[-0.2em] mr-[0.3em] ${className}`}
    />
  );
}
