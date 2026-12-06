/** seasonalIcons: local drop icon paths, RuneLite cache icons and the wiki FilePath fallback. */

import { describe, expect, it } from 'vitest';
import { localSeasonalIcon, runeliteItemIcon, wikiItemFilePath } from './seasonalIcons';

describe('seasonalIcons', () => {
  it('slugs an item name into a versioned local icon path', () => {
    expect(localSeasonalIcon("Ahrim's hood")).toMatch(/^\/seasonal-icons\/ahrims-hood\.webp\?v=/);
    expect(localSeasonalIcon('')).toBe('');
  });

  it('builds a RuneLite cache icon from an item id', () => {
    expect(runeliteItemIcon(12603)).toBe('https://static.runelite.net/cache/item/icon/12603.png');
    expect(runeliteItemIcon(null)).toBe('');
  });

  it('builds a wiki FilePath fallback', () => {
    expect(wikiItemFilePath("Ahrim's hood")).toContain('Special:FilePath/');
    expect(wikiItemFilePath("Ahrim's hood")).toMatch(/Ahrim.*hood\.png/);
  });
});
