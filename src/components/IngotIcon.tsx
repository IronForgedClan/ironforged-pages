/** Decorative ingot icon for amounts of clan ingots, sized to sit on the text baseline. */
import { CLAN_INGOTS_ICON } from '@/pages/profile/profileData';

/** Inline silver-bar icon; `alt=""` because the number beside it already says "ingots". */
export function IngotIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src={CLAN_INGOTS_ICON}
      alt=""
      width={size}
      height={size}
      className={`inline-block shrink-0 align-[-0.2em] ${className}`}
    />
  );
}
