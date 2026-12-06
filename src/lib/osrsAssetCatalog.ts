/**
 * Local OSRS asset pack mirrored from the OSRS Wiki into /public/osrs-assets.
 */

export type OsrsAssetCategory = {
  id: string;
  label: string;
};

export type OsrsAsset = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  file: string;
  tags: string[];
};

export type OsrsAssetManifest = {
  generatedAt: string;
  source: string;
  count: number;
  categories: OsrsAssetCategory[];
  assets: OsrsAsset[];
};

let cachedManifest: OsrsAssetManifest | null = null;
let loadPromise: Promise<OsrsAssetManifest | null> | null = null;

/**
 * Public URL for a mirrored asset file path from the manifest.
 */
export function osrsAssetUrl(file: string): string {
  if (!file) return '';
  if (file.startsWith('/') || file.startsWith('http://') || file.startsWith('https://')) {
    return file;
  }
  const cleaned = file.replace(/^\/+/, '');
  return `/osrs-assets/${cleaned}`;
}

/**
 * Loads (and caches) the generated asset manifest.
 * Uses a cache-busted URL so rebuilds show up after a page refresh.
 */
export async function loadOsrsAssetManifest(): Promise<OsrsAssetManifest | null> {
  if (cachedManifest) return cachedManifest;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const res = await fetch(`/osrs-assets/manifest.json?v=${Date.now()}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as OsrsAssetManifest;
      if (!data?.assets || !Array.isArray(data.assets)) return null;
      cachedManifest = data;
      return data;
    } catch {
      return null;
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

/**
 * Case-insensitive search across name, category, and tags.
 */
export function filterOsrsAssets(
  assets: OsrsAsset[],
  query: string,
  categoryId: string | 'all' = 'all',
): OsrsAsset[] {
  const q = query.trim().toLowerCase();
  return assets.filter((asset) => {
    if (categoryId !== 'all' && asset.category !== categoryId) return false;
    if (!q) return true;
    if (asset.name.toLowerCase().includes(q)) return true;
    if (asset.categoryLabel.toLowerCase().includes(q)) return true;
    return asset.tags.some((tag) => tag.includes(q));
  });
}
