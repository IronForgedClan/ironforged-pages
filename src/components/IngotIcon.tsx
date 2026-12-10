/** Decorative ingot icon for amounts of clan ingots, sized to sit on the text baseline. */

/**
 * Silver bar drawn as a vector so it stays sharp at any size (the wiki PNG blurred when scaled).
 * `aria-hidden` because the number beside it already says "ingots". The right margin keeps the
 * number from touching the bar.
 */
export function IngotIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`if-ingot inline-block shrink-0 align-[-0.2em] mr-[0.3em] ${className}`}
      strokeLinejoin="round"
    >
      {/* left end, long front face, top face: dark to light reads as lit from above */}
      <path d="M2 10 10.5 14v6L2 16Z" fill="#6f7782" stroke="#262a30" />
      <path d="M10.5 14 22 8.5v6L10.5 20Z" fill="#a4acb6" stroke="#262a30" />
      <path d="M2 10 13.5 4.5 22 8.5 10.5 14Z" fill="#e4e8ed" stroke="#262a30" />
      <path d="M5.5 9.7 13.5 5.9" stroke="#ffffff" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}
