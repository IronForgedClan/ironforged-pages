import { useCallback, useEffect, useMemo, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { localSeasonalIcon, runeliteItemIcon, wikiItemFilePath } from '@/lib/seasonalIcons';
import { ListChecks, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';

type StatusFilter = 'all' | 'enabled' | 'disabled';

interface CatalogRow {
  id: string;
  boss: string;
  item: string;
  enabled: boolean;
  base_damage: number | null;
  item_image_url: string;
  item_id: number | null;
  source: string;
}

interface ListResponse {
  items: CatalogRow[];
  enabled_count: number;
  managed_count: number;
  source: string;
}

/**
 * Builds gateway headers, adding a staging bearer when the session cookie is not shared.
 *
 * @returns Headers for authenticated staff fetches.
 */
function staffHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const stagingToken = localStorage.getItem('staging_auth_token');
  if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;
  return headers;
}

/**
 * Cookie fetch with a one-shot retry if a stale staging bearer returns 401.
 *
 * @param path - Gateway path beginning with a slash.
 * @param init - Optional fetch overrides.
 * @returns The response after at most one retry.
 */
async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = localStorage.getItem('staging_auth_token');
  const firstHeaders = {
    ...staffHeaders(),
    ...(init?.headers as Record<string, string> | undefined),
  };
  let res = await fetch(`${API_URLS.API}${path}`, {
    credentials: 'include',
    ...init,
    headers: firstHeaders,
  });
  if (res.status === 401 && token) {
    const retryHeaders = { ...firstHeaders };
    delete retryHeaders.Authorization;
    res = await fetch(`${API_URLS.API}${path}`, {
      credentials: 'include',
      ...init,
      headers: retryHeaders,
    });
    if (res.ok) localStorage.removeItem('staging_auth_token');
  }
  return res;
}

/**
 * Staff-managed plugin catalog — toggle which boss/item pairs the inbox accepts.
 *
 * @returns Drop catalog page.
 */
export function StaffDropCatalogPage() {
  const [items, setItems] = useState<CatalogRow[]>([]);
  const [enabledCount, setEnabledCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [newBoss, setNewBoss] = useState('');
  const [newItem, setNewItem] = useState('');
  const [newItemId, setNewItemId] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch('/clan/drop-catalog');
      const payload = (await response.json().catch(() => ({}))) as ListResponse & {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error || `Could not load catalog (HTTP ${response.status})`);
        setItems([]);
        return;
      }
      setItems(payload.items || []);
      setEnabledCount(Number(payload.enabled_count || 0));
    } catch {
      setError('Could not load catalog — network error.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((row) => {
      if (status === 'enabled' && !row.enabled) return false;
      if (status === 'disabled' && row.enabled) return false;
      if (!needle) return true;
      return `${row.boss} ${row.item} ${row.item_id ?? ''}`.toLowerCase().includes(needle);
    });
  }, [items, search, status]);

  const grouped = useMemo(() => {
    const map = new Map<string, CatalogRow[]>();
    for (const row of visible) {
      const key = row.boss || 'Unknown';
      const list = map.get(key) || [];
      list.push(row);
      map.set(key, list);
    }
    return [...map.entries()].sort(([a], [b]) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' }),
    );
  }, [visible]);

  const toggle = async (row: CatalogRow, enabled: boolean) => {
    setBusyId(row.id);
    setError(null);
    setSuccess(null);
    try {
      const response = await apiFetch(`/clan/drop-catalog/${encodeURIComponent(row.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      const payload = (await response.json().catch(() => ({}))) as CatalogRow & { error?: string };
      if (!response.ok) {
        setError(payload.error || 'Could not update item.');
        return;
      }
      setItems((current) =>
        current.map((item) => (item.id === row.id ? { ...item, enabled: payload.enabled } : item)),
      );
      setEnabledCount((count) => count + (payload.enabled ? 1 : -1));
    } catch {
      setError('Could not update item — network error.');
    } finally {
      setBusyId(null);
    }
  };

  const bulkSet = async (enabled: boolean) => {
    const ids = visible.map((row) => row.id);
    if (!ids.length) return;
    setBulkBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await apiFetch('/clan/drop-catalog/bulk', {
        method: 'POST',
        body: JSON.stringify({ ids, enabled }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        updated?: number;
      };
      if (!response.ok) {
        setError(payload.error || 'Bulk update failed.');
        return;
      }
      const idSet = new Set(ids);
      const nextItems = items.map((item) => (idSet.has(item.id) ? { ...item, enabled } : item));
      setItems(nextItems);
      setEnabledCount(nextItems.filter((item) => item.enabled).length);
      setSuccess(
        `${enabled ? 'Enabled' : 'Disabled'} ${payload.updated || ids.length} shown item${ids.length === 1 ? '' : 's'}.`,
      );
    } catch {
      setError('Bulk update failed — network error.');
    } finally {
      setBulkBusy(false);
    }
  };

  const addItem = async () => {
    if (!newBoss.trim() || !newItem.trim()) {
      setError('Boss and item are required.');
      return;
    }
    const itemIdRaw = newItemId.trim();
    let itemId: number | undefined;
    if (itemIdRaw) {
      const parsed = Number(itemIdRaw);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setError('Item ID must be a positive integer.');
        return;
      }
      itemId = parsed;
    }
    setAdding(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await apiFetch('/clan/drop-catalog', {
        method: 'POST',
        body: JSON.stringify({
          boss: newBoss.trim(),
          item: newItem.trim(),
          enabled: true,
          ...(itemId != null ? { item_id: itemId } : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as CatalogRow & { error?: string };
      if (!response.ok) {
        setError(payload.error || 'Could not add item.');
        return;
      }
      setNewBoss('');
      setNewItem('');
      setNewItemId('');
      setSuccess(
        `Added ${payload.boss} / ${payload.item}${payload.item_id != null ? ` · id ${payload.item_id}` : ''} (enabled).`,
      );
      await load();
    } catch {
      setError('Could not add item — network error.');
    } finally {
      setAdding(false);
    }
  };

  const remove = async (row: CatalogRow) => {
    setBusyId(row.id);
    setError(null);
    setSuccess(null);
    try {
      const response = await apiFetch(`/clan/drop-catalog/${encodeURIComponent(row.id)}`, {
        method: 'DELETE',
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error || 'Could not remove item.');
        return;
      }
      setItems((current) => current.filter((item) => item.id !== row.id));
      if (row.enabled) setEnabledCount((count) => Math.max(0, count - 1));
    } catch {
      setError('Could not remove item — network error.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        title="Drop Catalog"
        sectionCode="staff.seasonal.catalog"
        icon={<ListChecks className="h-5 w-5" />}
        description="Choose which boss/item pairs the plugin and website will accept into the inbox. This list is independent of any seasonal event sheet."
        actions={
          <StaffButton onClick={() => void load()} disabled={loading} className="min-h-11">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </StaffButton>
        }
      />

      {error ? (
        <p className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2 text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="border border-[#3dba7a] bg-[#3dba7a]/10 px-3 py-2 text-sm text-[#3dba7a]">
          {success}
        </p>
      ) : null}

      <StaffSheet
        code="cat.live"
        title="Live catalog"
        description="The plugin accepts submissions while at least one item is enabled."
      >
        <p className={staffSurface.mono}>
          {loading
            ? 'Loading…'
            : items.length === 0
              ? 'Empty — add a boss and item to start accepting drops.'
              : `${enabledCount} enabled · ${items.length} total · plugin ${enabledCount > 0 ? 'accepting' : 'not accepting'}`}
        </p>
      </StaffSheet>

      <StaffSheet
        code="cat.add"
        title="Add item"
        description="Manual rows start enabled. Item ID is the OSRS cache id the plugin uses for icons."
      >
        <form
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            void addItem();
          }}
        >
          <label className="min-w-0">
            <span className={`${staffSurface.sectionCode} mb-1 block`}>Boss</span>
            <input
              className={`${staffSurface.input} min-h-11`}
              value={newBoss}
              onChange={(event) => setNewBoss(event.target.value)}
              placeholder="Callisto"
            />
          </label>
          <label className="min-w-0">
            <span className={`${staffSurface.sectionCode} mb-1 block`}>Item</span>
            <input
              className={`${staffSurface.input} min-h-11`}
              value={newItem}
              onChange={(event) => setNewItem(event.target.value)}
              placeholder="Tyrannical ring"
            />
          </label>
          <label className="min-w-0">
            <span className={`${staffSurface.sectionCode} mb-1 block`}>Item ID</span>
            <input
              className={`${staffSurface.input} min-h-11`}
              value={newItemId}
              onChange={(event) => setNewItemId(event.target.value)}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="12603"
            />
          </label>
          <div className="flex items-end sm:col-span-2 xl:col-span-1">
            <StaffButton
              type="submit"
              variant="primary"
              className="min-h-11 w-full xl:w-auto"
              disabled={adding}
            >
              <Plus className="h-4 w-4" />
              Add
            </StaffButton>
          </div>
        </form>
      </StaffSheet>

      <StaffSheet>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 sm:flex sm:flex-wrap">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'enabled', label: 'On' },
                { id: 'disabled', label: 'Off' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatus(tab.id)}
                className={`min-h-11 px-3 text-sm font-bold ${staffSurface.focusRing} ${
                  status === tab.id
                    ? 'border border-[#e8a060] bg-[#e8a060]/15 text-[#fff4e6]'
                    : 'border border-[#5c4037] bg-[#0e0c0a] text-[#b9a89a]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <form
            className="flex min-w-0 flex-1 gap-2 sm:max-w-sm"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(query);
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Search boss or item</span>
              <input
                className={staffSurface.input}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Boss, item, or ID"
              />
            </label>
            <StaffButton type="submit" className="min-h-11 shrink-0">
              <Search className="h-4 w-4" />
              <span className="sr-only sm:not-sr-only">Search</span>
            </StaffButton>
          </form>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <StaffButton
            className="min-h-11"
            onClick={() => void bulkSet(true)}
            disabled={bulkBusy || visible.length === 0}
          >
            Enable shown
          </StaffButton>
          <StaffButton
            className="min-h-11"
            onClick={() => void bulkSet(false)}
            disabled={bulkBusy || visible.length === 0}
          >
            Disable shown
          </StaffButton>
        </div>
        <p className={`mt-3 ${staffSurface.mono}`}>
          {loading ? 'Loading…' : `${visible.length} shown`}
        </p>
      </StaffSheet>

      {!loading && visible.length === 0 ? (
        <StaffSheet>
          <p className={staffSurface.prose}>
            {items.length === 0
              ? 'No catalog yet. Add a boss and item to start.'
              : 'Nothing matches that filter.'}
          </p>
        </StaffSheet>
      ) : null}

      <div className="space-y-4">
        {grouped.map(([boss, rows]) => (
          <StaffSheet
            key={boss}
            title={boss}
            code={`cat.${boss.replace(/\s+/g, '-').slice(0, 24)}`}
          >
            <ul className="divide-y divide-[#5c4037]">
              {rows.map((row) => {
                const busy = busyId === row.id || bulkBusy;
                const cacheIcon = runeliteItemIcon(row.item_id);
                const localIcon = localSeasonalIcon(row.item);
                const wikiIcon = row.item_image_url || wikiItemFilePath(row.item);
                const iconSrc = cacheIcon || localIcon || wikiIcon;
                return (
                  <li
                    key={row.id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {iconSrc ? (
                        <img
                          src={iconSrc}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 shrink-0 object-contain"
                          onError={(event) => {
                            const img = event.currentTarget;
                            if (wikiIcon && img.dataset.fallback !== '1') {
                              img.dataset.fallback = '1';
                              img.src = wikiIcon;
                            }
                          }}
                        />
                      ) : (
                        <span className="h-8 w-8 shrink-0 border border-[#5c4037] bg-[#0e0c0a]" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#f3e8df]">{row.item}</p>
                        <p className={staffSurface.mono}>
                          {row.item_id != null ? `id ${row.item_id}` : 'no item id'}
                          {row.source ? ` · ${row.source}` : ''}
                          {row.base_damage != null ? ` · ${row.base_damage}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={row.enabled}
                        disabled={busy}
                        onClick={() => void toggle(row, !row.enabled)}
                        className={`relative h-11 min-w-[4.5rem] border px-2 text-xs font-bold ${staffSurface.focusRing} ${
                          row.enabled
                            ? 'border-[#3dba7a] bg-[#3dba7a]/15 text-[#3dba7a]'
                            : 'border-[#5c4037] bg-[#0e0c0a] text-[#7d6c60]'
                        }`}
                      >
                        {row.enabled ? 'On' : 'Off'}
                      </button>
                      <StaffButton
                        className="min-h-11 min-w-11 px-2"
                        onClick={() => void remove(row)}
                        disabled={busy}
                        aria-label={`Remove ${row.item}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </StaffButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          </StaffSheet>
        ))}
      </div>
    </div>
  );
}
