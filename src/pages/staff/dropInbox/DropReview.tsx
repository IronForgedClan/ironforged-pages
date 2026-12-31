/**
 * The drop inbox row shape and its review UI (card and detail modal) for StaffDropInboxPage,
 * including the authenticated screenshot loader the two share.
 */
import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { AiSuggestion } from './AiSuggestion';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface DropInboxRow {
  id: string;
  rsn: string;
  clan: string;
  boss: string;
  item: string;
  item_id: number | string | null;
  item_name: string;
  date: string;
  time: string;
  event_passphrase: string;
  notes: string;
  data: Record<string, unknown> | null;
  screenshot_url: string | null;
  screenshot_available: boolean;
  client: string;
  source: string;
  team_slot?: number | null;
  delve_task_id?: string | null;
  submitted_by: string;
  reviewed_status: ReviewStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string;
  created_at: string;
  /** Claude's suggestion; all null until checked. `ai_error` set when the check failed. */
  ai_verdict: 'likely_valid' | 'likely_invalid' | 'unsure' | null;
  ai_reason: string | null;
  ai_seen: string | null;
  /** Exact item Claude read; `exact_item` is staff's correction and wins when set. */
  ai_item?: string | null;
  exact_item?: string | null;
  /** Overlay time Claude read (player's clock), it in UTC when the offset was known, and when the tile opened. */
  ai_shot_time?: string | null;
  shot_at?: string | null;
  tile_opened_at?: string | null;
  ai_model: string | null;
  ai_checked_at: string | null;
  ai_error: string | null;
}

/**
 * @param iso - ISO timestamp.
 * @returns Short local date/time.
 */
function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Loads an inbox screenshot through the authenticated API (staging R2 is not on the public CDN).
 *
 * @param id - Inbox row id.
 * @returns Object URL, or null when missing.
 */
async function fetchInboxScreenshot(id: string): Promise<string | null> {
  const path = `${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(id)}/screenshot`;
  let response = await fetch(path, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (response.status === 401 && localStorage.getItem('staging_auth_token')) {
    response = await fetch(path, { credentials: 'include' });
  }
  if (!response.ok) return null;
  const blob = await response.blob();
  const type = String(blob.type || '').toLowerCase();
  if (!blob.size || (type && type !== 'application/octet-stream' && !type.startsWith('image/'))) {
    return null;
  }
  return URL.createObjectURL(blob);
}

/**
 * Fetches and revokes an inbox screenshot object URL.
 *
 * @param rowId - Inbox row id.
 * @param enabled - Whether a screenshot should be requested.
 * @returns Object URL, loading flag, and failure flag.
 */
function useInboxScreenshot(rowId: string | null, enabled: boolean) {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!rowId || !enabled) {
      setSrc(null);
      setLoading(false);
      setFailed(false);
      return undefined;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    setLoading(true);
    setFailed(false);
    void fetchInboxScreenshot(rowId)
      .then((url) => {
        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
        setFailed(!url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [enabled, rowId]);

  return { src, loading, failed };
}

interface DropReviewProps {
  row: DropInboxRow;
  busy: boolean;
  rejecting: boolean;
  rejectNote: string;
  onRejectNote: (value: string) => void;
  onApprove: () => void;
  onStartReject: () => void;
  onCancelReject: () => void;
  onConfirmReject: () => void;
  onDelete: () => void;
  onAiUpdated: (row: DropInboxRow) => void;
}

interface DropCardProps extends DropReviewProps {
  onOpen: () => void;
  teamNames: Record<number, string>;
}

/**
 * One inbox card — screenshot thumb, identity, and review actions.
 */
export function DropCard({
  row,
  busy,
  rejecting,
  rejectNote,
  onRejectNote,
  onOpen,
  teamNames,
  onApprove,
  onStartReject,
  onCancelReject,
  onConfirmReject,
  onDelete,
  onAiUpdated,
}: DropCardProps) {
  const shot = useInboxScreenshot(row.id, Boolean(row.screenshot_available));
  const statusTone =
    row.reviewed_status === 'approved'
      ? 'text-[#3dba7a] border-[#3dba7a]'
      : row.reviewed_status === 'rejected'
        ? 'text-[#f07178] border-[#f07178]'
        : 'text-[#e8a060] border-[#e8a060]';

  return (
    <article className="staff-sheet flex min-w-0 flex-col overflow-hidden">
      <button
        type="button"
        onClick={onOpen}
        className={`relative block aspect-[16/10] w-full overflow-hidden border-b border-[#5c4037] bg-[#0e0c0a] ${staffSurface.focusRing}`}
      >
        {shot.src ? (
          <img
            src={shot.src}
            alt={`${row.item_name || row.item} screenshot`}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full items-center justify-center text-sm text-[#7d6c60]">
            {shot.loading ? 'Loading screenshot…' : 'No screenshot'}
          </span>
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`border px-2 py-0.5 text-[11px] font-bold uppercase ${statusTone}`}>
            {row.reviewed_status}
          </span>
          <span className="border border-[#5c4037] px-2 py-0.5 text-[11px] uppercase text-[#b9a89a]">
            {row.source}
          </span>
          <span className={`${staffSurface.mono} ml-auto`}>{formatWhen(row.created_at)}</span>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className={`min-w-0 text-left ${staffSurface.focusRing}`}
        >
          <p className={`${staffSurface.title} truncate text-lg`}>{row.rsn || 'Unknown RSN'}</p>
          <p className="mt-1 truncate text-sm text-[#f3e8df]">
            {row.boss} · {row.item_name || row.item}
          </p>
          {row.delve_task_id ? (
            <p className="mt-1 truncate text-sm text-[#e8a060]">
              {teamNames[row.team_slot ?? -1] || `Team ${row.team_slot}`} · {row.item}
            </p>
          ) : null}
          {row.notes ? <p className={`mt-2 ${staffSurface.prose}`}>{row.notes}</p> : null}
        </button>
        <AiSuggestion row={row} onUpdated={onAiUpdated} />
        {rejecting ? (
          <div className="space-y-2">
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>Reject note</span>
              <input
                className={staffSurface.input}
                value={rejectNote}
                onChange={(event) => onRejectNote(event.target.value)}
                placeholder="Optional reason"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <StaffButton className="min-h-11 w-full" onClick={onCancelReject} disabled={busy}>
                Cancel
              </StaffButton>
              <StaffButton
                variant="danger"
                className="min-h-11 w-full"
                onClick={onConfirmReject}
                disabled={busy}
              >
                <X className="h-4 w-4" />
                Reject
              </StaffButton>
            </div>
          </div>
        ) : row.reviewed_status === 'rejected' ? (
          <div className="mt-auto grid grid-cols-2 gap-2">
            <StaffButton
              variant="primary"
              className="min-h-11 w-full"
              onClick={onApprove}
              disabled={busy}
            >
              <Check className="h-4 w-4" />
              Approve
            </StaffButton>
            <StaffButton
              variant="danger"
              className="min-h-11 w-full"
              onClick={onDelete}
              disabled={busy}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </StaffButton>
          </div>
        ) : (
          <div className="mt-auto grid grid-cols-2 gap-2">
            <StaffButton
              variant="primary"
              className="min-h-11 w-full"
              onClick={onApprove}
              disabled={busy || row.reviewed_status === 'approved'}
            >
              <Check className="h-4 w-4" />
              Approve
            </StaffButton>
            <StaffButton
              variant="danger"
              className="min-h-11 w-full"
              onClick={onStartReject}
              disabled={busy}
            >
              <X className="h-4 w-4" />
              Reject
            </StaffButton>
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * Full payload modal for one inbox drop.
 */
export function DropDetailModal({
  row,
  busy,
  rejecting,
  rejectNote,
  onRejectNote,
  onClose,
  onApprove,
  onStartReject,
  onCancelReject,
  onConfirmReject,
  onDelete,
  onAiUpdated,
}: DropReviewProps & { onClose: () => void }) {
  const shot = useInboxScreenshot(row.id, Boolean(row.screenshot_available));
  const fields: { label: string; value: string }[] = [
    { label: 'RSN', value: row.rsn || '—' },
    { label: 'Clan', value: row.clan || '—' },
    { label: 'Boss', value: row.boss || '—' },
    {
      label: 'Item ID',
      value: row.item_id == null || row.item_id === '' ? '—' : String(row.item_id),
    },
    { label: 'Item Name', value: row.item_name || row.item || '—' },
    { label: 'Date', value: row.date || '—' },
    { label: 'Time', value: row.time || '—' },
    { label: 'EventPassphrase', value: row.event_passphrase || '—' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/80 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drop-detail-title"
      onClick={onClose}
    >
      <div
        className="staff-sheet flex max-h-[100dvh] w-full max-w-3xl flex-col overflow-hidden sm:max-h-[min(92dvh,880px)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#5c4037] px-4 py-3">
          <div className="min-w-0">
            <p className={staffSurface.sectionCode}>drop.inbox.detail</p>
            <h2 id="drop-detail-title" className={`${staffSurface.title} truncate text-xl`}>
              {row.rsn || 'Unknown RSN'}
            </h2>
          </div>
          <StaffButton className="min-h-11 shrink-0" onClick={onClose} aria-label="Close drop">
            <X className="h-4 w-4" />
            Close
          </StaffButton>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="border-b border-[#5c4037] bg-[#0e0c0a]">
            {shot.src ? (
              <img
                src={shot.src}
                alt={`${row.item_name || row.item} screenshot`}
                className="mx-auto max-h-[50vh] w-full object-contain sm:max-h-[56vh]"
              />
            ) : (
              <p className="flex min-h-40 items-center justify-center text-sm text-[#7d6c60]">
                {shot.loading ? 'Loading screenshot…' : 'No screenshot'}
              </p>
            )}
          </div>
          <dl className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.label} className="min-w-0">
                <dt className={staffSurface.sectionCode}>{field.label}</dt>
                <dd className="mt-1 break-words text-sm text-[#f3e8df]">{field.value}</dd>
              </div>
            ))}
          </dl>
          <div className="px-4 pb-4">
            <AiSuggestion row={row} onUpdated={onAiUpdated} />
          </div>
        </div>

        <div className="shrink-0 border-t border-[#5c4037] p-4">
          {rejecting ? (
            <div className="space-y-2">
              <label className="block">
                <span className={`${staffSurface.sectionCode} mb-1 block`}>Reject note</span>
                <input
                  className={staffSurface.input}
                  value={rejectNote}
                  onChange={(event) => onRejectNote(event.target.value)}
                  placeholder="Optional reason"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <StaffButton className="min-h-11 w-full" onClick={onCancelReject} disabled={busy}>
                  Cancel
                </StaffButton>
                <StaffButton
                  variant="danger"
                  className="min-h-11 w-full"
                  onClick={onConfirmReject}
                  disabled={busy}
                >
                  <X className="h-4 w-4" />
                  Reject
                </StaffButton>
              </div>
            </div>
          ) : row.reviewed_status === 'rejected' ? (
            <div className="grid grid-cols-2 gap-2">
              <StaffButton
                variant="primary"
                className="min-h-11 w-full"
                onClick={onApprove}
                disabled={busy}
              >
                <Check className="h-4 w-4" />
                Approve
              </StaffButton>
              <StaffButton
                variant="danger"
                className="min-h-11 w-full"
                onClick={onDelete}
                disabled={busy}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </StaffButton>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <StaffButton
                variant="primary"
                className="min-h-11 w-full"
                onClick={onApprove}
                disabled={busy || row.reviewed_status === 'approved'}
              >
                <Check className="h-4 w-4" />
                Approve
              </StaffButton>
              <StaffButton
                variant="danger"
                className="min-h-11 w-full"
                onClick={onStartReject}
                disabled={busy}
              >
                <X className="h-4 w-4" />
                Reject
              </StaffButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
