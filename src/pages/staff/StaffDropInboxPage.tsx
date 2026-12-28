/**
 * /staff/seasonal/drop-inbox: staff review queue for plugin and web drop submissions.
 * Seasonal team members with staff+ rank (route key staff.seasonal.drop-inbox).
 * The review card and detail modal are in ./dropInbox/.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useConsoleRefresh } from '@/pages/seasonal/console/SeasonalConsoleContext';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { auditBeacon } from '@/lib/auditBeacon';
import { fetchDelveLive } from '@/lib/delve';
import { RefreshCw, Search, Trash2 } from 'lucide-react';
import { AI_FILTERS } from './dropInbox/AiSuggestion';
import {
  DropCard,
  DropDetailModal,
  type DropInboxRow,
  type ReviewStatus,
} from './dropInbox/DropReview';

type StatusFilter = ReviewStatus | 'all';
type SourceFilter = '' | 'plugin' | 'web' | 'delve';

interface ListResponse {
  items: DropInboxRow[];
  total: number;
  limit: number;
  offset: number;
}

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
];

/**
 * Staff review queue for plugin/web notable-drop submissions.
 *
 * @returns Drop inbox page.
 */
export function StaffDropInboxPage() {
  const refreshConsole = useConsoleRefresh();
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFilter>('pending');
  const [source, setSource] = useState<SourceFilter>('');
  const [ai, setAi] = useState('');
  const [byTeam, setByTeam] = useState(false);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<DropInboxRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // slot -> team name for Delve rows; best effort, rows fall back to "Team <slot>".
  const [teamNames, setTeamNames] = useState<Record<number, string>>({});
  const hasDelveRows = items.some((r) => r.delve_task_id);
  useEffect(() => {
    if (!hasDelveRows) return;
    fetchDelveLive()
      .then((teams) =>
        setTeamNames(
          Object.fromEntries(teams.filter((t) => t.name).map((t) => [t.slot, t.name as string])),
        ),
      )
      .catch(() => {});
  }, [hasDelveRows]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [selected, setSelected] = useState<DropInboxRow | null>(null);
  const [purging, setPurging] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ status, limit: '60' });
    if (source) params.set('source', source);
    if (ai) params.set('ai', ai);
    if (byTeam) params.set('sort', 'team');
    if (search.trim()) params.set('q', search.trim());
    try {
      let response = await fetch(`${API_URLS.API}/clan/drop-inbox?${params}`, {
        credentials: 'include',
        headers: jsonAuthHeaders(),
      });
      if (response.status === 401 && localStorage.getItem('staging_auth_token')) {
        response = await fetch(`${API_URLS.API}/clan/drop-inbox?${params}`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const payload = (await response.json().catch(() => ({}))) as ListResponse & {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error || `Could not load inbox (HTTP ${response.status})`);
        setItems([]);
        setTotal(0);
        return;
      }
      setItems(payload.items || []);
      setTotal(Number(payload.total || 0));
    } catch {
      setError('Could not load inbox — network error.');
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [ai, byTeam, search, source, status]);

  useEffect(() => {
    if (!user) return;
    auditBeacon('drop_inbox_open');
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setConfirmPurge(false);
  }, [status]);

  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const review = useCallback(
    async (row: DropInboxRow, next: ReviewStatus, note = '') => {
      setBusyId(row.id);
      setError(null);
      try {
        let response = await fetch(
          `${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(row.id)}`,
          {
            method: 'PATCH',
            credentials: 'include',
            headers: jsonAuthHeaders(),
            body: JSON.stringify({ status: next, note }),
          },
        );
        if (response.status === 401 && localStorage.getItem('staging_auth_token')) {
          response = await fetch(`${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(row.id)}`, {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: next, note }),
          });
        }
        const payload = (await response.json().catch(() => ({}))) as DropInboxRow & {
          error?: string;
        };
        if (!response.ok) {
          setError(payload.error || `Review failed (HTTP ${response.status})`);
          return;
        }
        setRejectingId(null);
        setRejectNote('');
        setSelected((current) => (current?.id === row.id ? payload : current));
        if (status !== 'all' && payload.reviewed_status !== status) {
          setItems((current) => current.filter((item) => item.id !== row.id));
          setTotal((current) => Math.max(0, current - 1));
          setSelected(null);
        } else {
          setItems((current) => current.map((item) => (item.id === row.id ? payload : item)));
        }
        // An approval can complete a tile and change the header's board, pending and readiness.
        refreshConsole();
      } catch {
        setError('Review failed — network error.');
      } finally {
        setBusyId(null);
      }
    },
    [status, refreshConsole],
  );

  /** Swaps a re-checked row into the list and the open modal. */
  const applyAiUpdate = useCallback((row: DropInboxRow) => {
    setItems((current) => current.map((item) => (item.id === row.id ? row : item)));
    setSelected((current) => (current?.id === row.id ? row : current));
  }, []);

  const removeRejected = useCallback(async (row: DropInboxRow) => {
    setBusyId(row.id);
    setError(null);
    try {
      let response = await fetch(`${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(row.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: jsonAuthHeaders(),
      });
      if (response.status === 401 && localStorage.getItem('staging_auth_token')) {
        response = await fetch(`${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(row.id)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error || `Delete failed (HTTP ${response.status})`);
        return;
      }
      setItems((current) => current.filter((item) => item.id !== row.id));
      setTotal((current) => Math.max(0, current - 1));
      setSelected((current) => (current?.id === row.id ? null : current));
    } catch {
      setError('Delete failed — network error.');
    } finally {
      setBusyId(null);
    }
  }, []);

  const purgeRejected = useCallback(async () => {
    setPurging(true);
    setError(null);
    try {
      let response = await fetch(`${API_URLS.API}/clan/drop-inbox/purge-rejected`, {
        method: 'POST',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify({}),
      });
      if (response.status === 401 && localStorage.getItem('staging_auth_token')) {
        response = await fetch(`${API_URLS.API}/clan/drop-inbox/purge-rejected`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
      }
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        deleted?: number;
      };
      if (!response.ok) {
        setError(payload.error || `Clear failed (HTTP ${response.status})`);
        return;
      }
      setConfirmPurge(false);
      if (status === 'rejected' || status === 'all') {
        await load();
      }
    } catch {
      setError('Clear failed — network error.');
    } finally {
      setPurging(false);
    }
  }, [load, status]);

  const emptyCopy = useMemo(() => {
    if (search.trim()) return 'No drops match that search.';
    if (status === 'pending') return 'Inbox is clear — new plugin and website drops land here.';
    return 'Nothing in this filter.';
  }, [search, status]);

  return (
    <div className="space-y-6">
      {/* Title and summary come from the seasonal console; only the action stays here. */}
      <div className="flex justify-end">
        <StaffButton onClick={() => void load()} disabled={loading} className="min-h-11">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </StaffButton>
      </div>

      <StaffSheet>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {STATUS_TABS.map((tab) => (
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
          <label className="block min-w-0 sm:w-40">
            <span className={`${staffSurface.sectionCode} mb-1 block`}>Source</span>
            <select
              className={staffSurface.select}
              value={source}
              onChange={(event) => setSource(event.target.value as SourceFilter)}
            >
              <option value="">All sources</option>
              <option value="plugin">Plugin</option>
              <option value="web">Website</option>
              <option value="delve">Delve</option>
            </select>
          </label>
          <label className="block min-w-0 sm:w-40">
            <span className={`${staffSurface.sectionCode} mb-1 block`}>Sort</span>
            <select
              className={staffSurface.select}
              value={byTeam ? 'team' : ''}
              onChange={(event) => setByTeam(event.target.value === 'team')}
            >
              <option value="">Newest first</option>
              <option value="team">By team</option>
            </select>
          </label>
          <form
            className="flex min-w-0 flex-1 gap-2 sm:max-w-sm"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(query);
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Search RSN, boss, or item</span>
              <input
                className={staffSurface.input}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="RSN, boss, or item"
              />
            </label>
            <StaffButton type="submit" className="min-h-11 shrink-0">
              <Search className="h-4 w-4" />
              <span className="sr-only sm:not-sr-only">Search</span>
            </StaffButton>
          </form>
        </div>
        <div
          role="group"
          aria-label="Claude suggestion"
          className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        >
          {AI_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={ai === filter.value}
              onClick={() => setAi(filter.value)}
              className={`min-h-11 px-3 text-sm font-bold ${staffSurface.focusRing} ${
                ai === filter.value
                  ? 'border border-[#e8a060] bg-[#e8a060]/15 text-[#fff4e6]'
                  : 'border border-[#5c4037] bg-[#0e0c0a] text-[#b9a89a]'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <p className={`mt-3 ${staffSurface.mono}`}>
          {loading ? 'Loading…' : `${total} drop${total === 1 ? '' : 's'}`}
        </p>
        {error ? <p className="mt-2 text-sm text-[#f07178]">{error}</p> : null}
      </StaffSheet>

      {status === 'rejected' ? (
        <StaffSheet
          code="inbox.rejected"
          title="Rejected images"
          description="Clear rejected drops from storage and the inbox database. Pending and approved rows stay."
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className={staffSurface.prose}>
              {loading
                ? 'Loading…'
                : `${total} rejected drop${total === 1 ? '' : 's'} ready to delete.`}
            </p>
            {confirmPurge ? (
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <StaffButton
                  className="min-h-11"
                  onClick={() => setConfirmPurge(false)}
                  disabled={purging}
                >
                  Cancel
                </StaffButton>
                <StaffButton
                  variant="danger"
                  className="min-h-11"
                  onClick={() => void purgeRejected()}
                  disabled={purging || total === 0}
                >
                  <Trash2 className="h-4 w-4" />
                  Confirm clear
                </StaffButton>
              </div>
            ) : (
              <StaffButton
                variant="danger"
                className="min-h-11"
                onClick={() => setConfirmPurge(true)}
                disabled={loading || total === 0}
              >
                <Trash2 className="h-4 w-4" />
                Clear rejected
              </StaffButton>
            )}
          </div>
        </StaffSheet>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className="staff-sheet h-72 animate-pulse bg-[#0e0c0a]" />
          ))}
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        <StaffSheet>
          <p className={staffSurface.prose}>{emptyCopy}</p>
        </StaffSheet>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((row) => (
          <DropCard
            teamNames={teamNames}
            key={row.id}
            row={row}
            busy={busyId === row.id}
            rejecting={rejectingId === row.id}
            rejectNote={rejectingId === row.id ? rejectNote : ''}
            onRejectNote={setRejectNote}
            onOpen={() => setSelected(row)}
            onApprove={() => void review(row, 'approved')}
            onStartReject={() => {
              setRejectingId(row.id);
              setRejectNote(row.review_note || '');
            }}
            onCancelReject={() => {
              setRejectingId(null);
              setRejectNote('');
            }}
            onConfirmReject={() => void review(row, 'rejected', rejectNote)}
            onDelete={() => void removeRejected(row)}
            onAiUpdated={applyAiUpdate}
          />
        ))}
      </div>

      {selected ? (
        <DropDetailModal
          row={selected}
          busy={busyId === selected.id}
          rejecting={rejectingId === selected.id}
          rejectNote={rejectingId === selected.id ? rejectNote : ''}
          onRejectNote={setRejectNote}
          onClose={() => setSelected(null)}
          onApprove={() => void review(selected, 'approved')}
          onStartReject={() => {
            setRejectingId(selected.id);
            setRejectNote(selected.review_note || '');
          }}
          onCancelReject={() => {
            setRejectingId(null);
            setRejectNote('');
          }}
          onConfirmReject={() => void review(selected, 'rejected', rejectNote)}
          onDelete={() => void removeRejected(selected)}
          onAiUpdated={applyAiUpdate}
        />
      ) : null}
    </div>
  );
}
