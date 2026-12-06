/**
 * Icon URLs for seasonal drops: self-hosted /seasonal-icons, the RuneLite item cache and a wiki
 * fallback.
 */

import { normalizeRsnKey } from '@/lib/seasonalEventUtils';

/** Bump when replacing files under /public/seasonal-icons. */
const SEASONAL_ICON_VERSION = '4';

/**
 * Self-hosted drop icon. The wiki rate-limits hotlinking when a full catalog loads.
 *
 * @param itemName - Drop item name (e.g. "Ahrim's hood").
 * @returns Local WebP path, or empty when the name is blank.
 */
export function localSeasonalIcon(itemName: string | null | undefined): string {
  const slug = normalizeRsnKey(itemName).replace(/\s+/g, '-');
  return slug ? `/seasonal-icons/${slug}.webp?v=${SEASONAL_ICON_VERSION}` : '';
}

/**
 * RuneLite cache icon. Prefer this when the catalog has an OSRS item id.
 *
 * @param itemId - OSRS cache item id.
 * @returns PNG URL, or empty when the id is missing.
 */
export function runeliteItemIcon(itemId: number | string | null | undefined): string {
  const id = Number(itemId);
  if (!Number.isInteger(id) || id <= 0) return '';
  return `https://static.runelite.net/cache/item/icon/${id}.png`;
}

/**
 * Wiki FilePath URL for an item sprite. Used only after the local icon 404s.
 *
 * @param itemName - Drop item name.
 * @returns Special:FilePath URL, or empty when the name is blank.
 */
export function wikiItemFilePath(itemName: string | null | undefined): string {
  const file = String(itemName || '')
    .trim()
    .replace(/\s+/g, '_');
  if (!file) return '';
  const withExt = /\.(png|gif|webp)$/i.test(file) ? file : `${file}.png`;
  return `https://oldschool.runescape.wiki/w/Special:FilePath/${encodeURIComponent(withExt)}`;
}
