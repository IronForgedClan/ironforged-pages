/**
 * Claude's check of one drop inbox submission: a pill, the reason, what it read, and (super-admins only) a
 * re-check button. Anything short of likely valid reads "Couldn't verify" and waits for staff; a Delve claim
 * Claude approved itself (reviewed by `Claude (auto)`) says so. On a Delve claim staff can correct the exact
 * item Claude read (it feeds /v1/seasonal/delve/items). Approve/Reject live in DropReview.
 */
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import type { DropInboxRow } from './DropReview';

/** Colour is spent on the verdict only; failure and unchecked stay neutral. */
const VALID = 'text-[#3dba7a] border-[#3dba7a]';
const UNVERIFIED = { label: 'Couldn’t verify', tone: 'text-[#e8a060] border-[#e8a060]' };
const PILLS = {
  likely_valid: { label: 'Likely valid', tone: VALID },
  likely_invalid: UNVERIFIED,
  unsure: UNVERIFIED,
} as const;
/** reviewed_by the API writes when Claude approves a Delve claim by itself. */
const AUTO_REVIEWER = 'Claude (auto)';
const NEUTRAL = 'text-[#b9a89a] border-[#5c4037]';

/** Filter chips for the list; `value` is the `ai` query param ('' = no filter). */
export const AI_FILTERS = [
  { value: '', label: 'Any suggestion' },
  { value: 'likely_valid', label: 'Likely valid' },
  { value: 'unverified', label: 'Couldn’t verify' },
  { value: 'error', label: 'Check failed' },
] as const;

/**
 * @param row - Inbox row carrying the `ai_*` fields.
 * @param onUpdated - Receives the re-checked row so the list and modal can swap it in.
 * @returns Suggestion block.
 */
export function AiSuggestion({
  row,
  onUpdated,
}: {
  row: DropInboxRow;
  onUpdated: (row: DropInboxRow) => void;
}) {
  const { isSuperAdmin } = useAuth();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const shownItem = row.exact_item || row.ai_item || '';
  const [item, setItem] = useState(shownItem);
  const [savingItem, setSavingItem] = useState(false);

  const saveItem = async () => {
    setSavingItem(true);
    setMessage(null);
    try {
      const response = await fetch(
        `${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(row.id)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: jsonAuthHeaders(),
          body: JSON.stringify({ exact_item: item }),
        },
      );
      const payload = (await response.json().catch(() => ({}))) as DropInboxRow & {
        error?: string;
      };
      if (!response.ok) {
        setMessage(payload.error || `Save failed (HTTP ${response.status})`);
        return;
      }
      setItem(payload.exact_item || payload.ai_item || '');
      onUpdated(payload);
    } catch {
      setMessage('Save failed — network error.');
    } finally {
      setSavingItem(false);
    }
  };

  const pill =
    row.reviewed_by === AUTO_REVIEWER
      ? { label: 'Approved by Claude', tone: VALID }
      : row.ai_verdict
        ? PILLS[row.ai_verdict]
        : row.ai_error
          ? { label: 'Check failed', tone: NEUTRAL }
          : { label: 'Not checked', tone: `${NEUTRAL} opacity-70` };

  const recheck = async () => {
    setChecking(true);
    setMessage(null);
    try {
      const response = await fetch(
        `${API_URLS.API}/clan/drop-inbox/${encodeURIComponent(row.id)}/ai-check`,
        { method: 'POST', credentials: 'include', headers: jsonAuthHeaders(), body: '{}' },
      );
      const payload = (await response.json().catch(() => ({}))) as DropInboxRow & {
        error?: string;
      };
      if (!response.ok) {
        setMessage(payload.error || `Check failed (HTTP ${response.status})`);
        return;
      }
      onUpdated(payload);
    } catch {
      setMessage('Check failed — network error.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-w-0 space-y-1.5 border border-[#5c4037] bg-[#0e0c0a] p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] uppercase text-[#7d6c60]">Claude suggests</span>
        <span
          title={row.ai_error ?? undefined}
          className={`border px-2 py-0.5 text-[11px] font-bold uppercase ${pill.tone}`}
        >
          {pill.label}
        </span>
      </div>
      {row.ai_reason ? <p className="break-words text-sm text-[#f3e8df]">{row.ai_reason}</p> : null}
      {row.ai_seen ? (
        <p className="break-words text-xs text-[#b9a89a]">Read: {row.ai_seen}</p>
      ) : null}
      {row.tile_opened_at ? <ShotTime row={row} /> : null}
      {row.delve_task_id ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void saveItem();
          }}
        >
          <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-[#b9a89a]">
            Item
            <input
              value={item}
              maxLength={100}
              placeholder="Not read"
              onChange={(e) => setItem(e.target.value)}
              className="min-h-11 min-w-0 flex-1 border border-[#5c4037] bg-[#171311] px-2 text-sm text-[#f3e8df]"
            />
          </label>
          <StaffButton
            type="submit"
            className="min-h-11"
            disabled={savingItem || item.trim() === shownItem}
          >
            {savingItem ? 'Saving…' : 'Save'}
          </StaffButton>
        </form>
      ) : null}
      {isSuperAdmin ? (
        <StaffButton className="min-h-11 w-full" onClick={() => void recheck()} disabled={checking}>
          <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Checking…' : 'Check again'}
        </StaffButton>
      ) : null}
      {message ? <p className="text-xs text-[#f07178]">{message}</p> : null}
    </div>
  );
}

const localTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Screenshot time next to the tile's open time, in the viewer's timezone; red when the drop came first. */
function ShotTime({ row }: { row: DropInboxRow }) {
  const opened = row.tile_opened_at as string;
  const before = row.shot_at ? Date.parse(row.shot_at) + 60_000 <= Date.parse(opened) : false;
  const shot = row.shot_at
    ? localTime(row.shot_at)
    : row.ai_shot_time
      ? `${row.ai_shot_time} (player's clock)`
      : 'Not read';
  return (
    <p className={`break-words text-xs ${before ? 'font-bold text-[#f07178]' : 'text-[#b9a89a]'}`}>
      Screenshot: {shot} · Tile opened: {localTime(opened)}
      {before ? ' · before the tile opened' : ''}
    </p>
  );
}
