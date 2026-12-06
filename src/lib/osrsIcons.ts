/**
 * Where an OSRS icon comes from.
 *
 * Skills and bosses are a fixed set and are vendored under public/osrs-icons,
 * so nothing off-site is asked for them. Items are not: there are tens of
 * thousands, and a clan feed line can name any of them, so those go through
 * the gateway, which caches each one at the edge.
 */

import { API_URLS } from '@/lib/api-config';

const BASE = '/osrs-icons';

/** A skill's icon by name, however the source cased it. */
export function skillIcon(skill: string | null | undefined): string {
  const key = String(skill || '')
    .trim()
    .toLowerCase();
  return key ? `${BASE}/skills/${key}.png` : '';
}

/** An item's icon, by name, through the cached gateway proxy. */
export function itemIcon(itemName: string | null | undefined): string {
  const name = String(itemName || '').trim();
  if (!name) return '';
  return `${API_URLS.API}/osrs/item-icon?name=${encodeURIComponent(name)}`;
}
