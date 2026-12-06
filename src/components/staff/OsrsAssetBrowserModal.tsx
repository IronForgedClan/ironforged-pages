/**
 * Searchable OSRS asset browser for the infographic maker.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  filterOsrsAssets,
  loadOsrsAssetManifest,
  osrsAssetUrl,
  type OsrsAsset,
  type OsrsAssetManifest,
} from '@/lib/osrsAssetCatalog';

type OsrsAssetBrowserModalProps = {
  open: boolean;
  onClose: () => void;
  onPick: (asset: OsrsAsset) => void;
};

/**
 * Full-screen searchable picker over the local OSRS asset mirror.
 */
export function OsrsAssetBrowserModal({ open, onClose, onPick }: OsrsAssetBrowserModalProps) {
  const [manifest, setManifest] = useState<OsrsAssetManifest | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | 'all'>('all');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void loadOsrsAssetManifest().then((data) => {
      if (cancelled) return;
      setLoading(false);
      if (!data) {
        setError('Asset pack not found. Run: npm run assets:osrs');
        setManifest(null);
        return;
      }
      setManifest(data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const filtered = useMemo(() => {
    if (!manifest) return [];
    return filterOsrsAssets(manifest.assets, query, categoryId).slice(0, 240);
  }, [manifest, query, categoryId]);

  if (!open) return null;

  return (
    <div
      className="ig-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="glass-card flex max-h-[min(90dvh,720px)] w-full max-w-3xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#5c4037] px-4 py-3">
          <div>
            <h3 className="!mb-0">OSRS Assets</h3>
            <p className="mt-1 text-[11px] text-[#b9a89a]">
              {manifest
                ? `${manifest.count} icons · search or filter, click to add`
                : 'Loading local wiki mirror…'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="ig-ghost-btn" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-b border-[#5c4037] px-4 py-3 sm:flex-row sm:items-center">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search names, tags…"
            className="min-w-0 flex-1 border border-[#5c4037] bg-[#0e0c0a] px-3 py-2 text-sm text-[#f3e8df] placeholder:text-[#7d6c60]"
            autoFocus
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="border border-[#5c4037] bg-[#0e0c0a] px-3 py-2 text-sm text-[#f3e8df]"
          >
            <option value="all">All categories</option>
            {(manifest?.categories || []).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {loading && <p className="py-8 text-center text-sm text-[#b9a89a]">Loading assets…</p>}
          {error && <p className="py-8 text-center text-sm text-[#f07178]">{error}</p>}
          {!loading && !error && filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-[#b9a89a]">No matches.</p>
          )}
          {!loading && !error && filtered.length > 0 && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {filtered.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  title={`${asset.name} (${asset.categoryLabel})`}
                  onClick={() => onPick(asset)}
                  className="flex flex-col items-center gap-1 border border-transparent bg-[#0e0c0a]/60 p-2 hover:border-[#e8a060] hover:bg-[#1a1512]"
                >
                  <img
                    src={osrsAssetUrl(asset.file)}
                    alt=""
                    loading="lazy"
                    className="h-8 w-8 object-contain [image-rendering:pixelated]"
                  />
                  <span className="line-clamp-2 w-full text-center text-[9px] leading-tight text-[#b9a89a]">
                    {asset.name}
                  </span>
                </button>
              ))}
            </div>
          )}
          {!loading && !error && filtered.length >= 240 && (
            <p className="mt-3 text-center text-[11px] text-[#7d6c60]">
              Showing first 240 matches — refine search for more.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
