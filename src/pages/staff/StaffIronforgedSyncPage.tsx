/**
 * /staff/discord/if-sync: sync clan users from the Iron Forged API into ironforged-services D1 / AUTH_DB.
 * Admiral+ (staff.discord.if-sync).
 */

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, Users } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { relativeAge, statsSummary } from './ironforgedSyncFormat';

type SyncJobState = {
  job?: string;
  last_run_at?: string | null;
  last_ok_at?: string | null;
  last_error?: string | null;
  stats_json?: string | null;
};

type SyncStatus = {
  configured?: boolean;
  label?: string;
  baseUrl?: string;
  memberCount?: number;
  mirrorRunning?: boolean;
  jobs?: Record<string, SyncJobState>;
  /** False on staging, which runs no crons. */
  cronsEnabled?: boolean;
  /** Prod's mirror health, sent on staging only; null when the API could not read it. */
  prodMirror?: { status?: string; newest_synced_at?: string | null } | null;
};

/**
 * Formats an ISO timestamp for the staff console.
 */
function fmtTs(value?: string | null): string {
  if (!value) return '—';
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return String(value);
  return new Date(ms).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'medium' });
}

/**
 * Iron Forged → yume sync controls for Discord team / admirals.
 */
export function StaffIronforgedSyncPage() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingUser, setSyncingUser] = useState(false);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUserResult, setLastUserResult] = useState<Record<string, unknown> | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    setError(null);
    try {
      const res = await fetch(`${API_URLS.AUTH}/auth/admin/ironforged/sync-status`, {
        credentials: 'include',
        headers: jsonAuthHeaders(),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Status failed (${res.status})`);
      }
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync status');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const syncAll = async () => {
    if (syncingAll) return;
    setSyncingAll(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(`${API_URLS.AUTH}/auth/admin/ironforged/sync`, {
        method: 'POST',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: '{}',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Sync failed (${res.status})`);
      }
      if (data?.skipped) {
        setMessage(`Sync skipped: ${data.reason || 'busy'}`);
      } else {
        const upserted = data?.members?.upserted ?? data?.membership?.upsertedUsers ?? '—';
        setMessage(
          `Full IF sync finished in ${data?.ms ?? '?'}ms · members upserted ${upserted} · membership users ${data?.membership?.upsertedUsers ?? '—'}`,
        );
      }
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Full sync failed');
    } finally {
      setSyncingAll(false);
    }
  };

  const syncOne = async () => {
    const raw = query.trim();
    if (!raw || syncingUser) return;
    setSyncingUser(true);
    setMessage(null);
    setError(null);
    setLastUserResult(null);
    try {
      const body = /^\d{17,20}$/.test(raw) ? { discord_id: raw } : { rsn: raw };
      const res = await fetch(`${API_URLS.AUTH}/auth/admin/ironforged/sync-user`, {
        method: 'POST',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `User sync failed (${res.status})`);
      }
      setLastUserResult(data);
      const nick =
        data?.member?.member?.nickname ||
        data?.membership?.nickname ||
        data?.points?.score?.player_name ||
        raw;
      setMessage(`Synced ${nick} from Iron Forged.`);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'User sync failed');
    } finally {
      setSyncingUser(false);
    }
  };

  const jobs = status?.jobs || {};

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        sectionCode="staff.discord.if-sync"
        title="Iron Forged Sync"
        description="Pull roster, scores, and membership from the Iron Forged API into ironforged-services."
        icon={<Users className="h-5 w-5" />}
      />

      {error ? (
        <div className="border border-[#f07178] bg-[#f07178]/10 p-3 text-sm text-[#f07178]">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="border border-[#3dba7a] bg-[#3dba7a]/10 p-3 text-sm text-[#3dba7a]">
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <StaffSheet
          title="Full roster sync"
          description="Runs one forced IF mirror pass (members → scores → breakdowns → ingots → AUTH/clan apply). Respects IF rate limits; may take a bit."
        >
          <div className="space-y-3 text-sm text-[#b9a89a]">
            <p>
              Source:{' '}
              <span className="text-[#e8a060]">
                {status?.configured
                  ? `${status.label || 'api'} · ${status.baseUrl || '—'}`
                  : 'API key not configured'}
              </span>
            </p>
            <p>
              Mirrored members:{' '}
              <span className="text-[#f3e8df]">{status?.memberCount?.toLocaleString() ?? '—'}</span>
              {status?.mirrorRunning ? (
                <span className="ml-2 text-[#e8a060]">· mirror running</span>
              ) : null}
            </p>
            <div className="flex flex-wrap gap-2">
              <StaffButton
                variant="primary"
                onClick={() => void syncAll()}
                disabled={syncingAll || !status?.configured}
              >
                <RefreshCw className={`h-4 w-4 ${syncingAll ? 'animate-spin' : ''}`} />
                {syncingAll ? 'Syncing…' : 'Sync all users'}
              </StaffButton>
              <StaffButton
                variant="secondary"
                onClick={() => void loadStatus()}
                disabled={loadingStatus}
              >
                Refresh status
              </StaffButton>
            </div>
          </div>
        </StaffSheet>

        <StaffSheet
          title="Single user"
          description="Discord snowflake or RSN. Pulls that member from IF, refreshes points/ingots, and applies membership roles."
        >
          <div className="space-y-3">
            <input
              className={staffSurface.input}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Discord id or RSN"
              onKeyDown={(event) => {
                if (event.key === 'Enter') void syncOne();
              }}
            />
            <StaffButton
              variant="primary"
              onClick={() => void syncOne()}
              disabled={syncingUser || !query.trim() || !status?.configured}
              className="w-full"
            >
              <Search className="h-4 w-4" />
              {syncingUser ? 'Updating…' : 'Update this user'}
            </StaffButton>
            {lastUserResult ? (
              <pre className="max-h-48 overflow-auto border border-[#5c4037] bg-[#0e0c0a] p-2 text-[11px] text-[#b9a89a]">
                {JSON.stringify(
                  {
                    member: lastUserResult.member,
                    points: {
                      skipped: (lastUserResult.points as { skipped?: boolean } | undefined)
                        ?.skipped,
                      score: (lastUserResult.points as { score?: unknown } | undefined)?.score,
                    },
                    ingots: (lastUserResult.ingots as { ingots?: unknown } | undefined)?.ingots,
                    membership: lastUserResult.membership,
                  },
                  null,
                  2,
                )}
              </pre>
            ) : null}
          </div>
        </StaffSheet>
      </div>

      <StaffSheet title="Mirror job status">
        {status?.cronsEnabled === false ? (
          <p className="mb-3 border border-[#e8a060] bg-[#e8a060]/10 p-3 text-sm text-[#e8a060]">
            {`Staging runs no mirror cron, so these jobs never run here. Prod's mirror: ${
              status.prodMirror
                ? `${status.prodMirror.status ?? 'unknown'}, newest score synced ${relativeAge(status.prodMirror.newest_synced_at)}`
                : 'unavailable'
            }.`}
          </p>
        ) : null}
        <ul className="divide-y divide-[#3a2a22]">
          {['members', 'scores', 'breakdowns', 'ingots'].map((job) => {
            const row = jobs[job] || {};
            return (
              <li
                key={job}
                className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 py-3 text-sm sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]"
              >
                <span className="font-semibold text-[#e8a060]">{job}</span>
                <span className="text-[#f3e8df]">{statsSummary(row.stats_json)}</span>
                <span className="col-span-2 text-[#b9a89a] sm:col-span-1">
                  <span className="text-[#7d6c60]">last ok </span>
                  <span title={fmtTs(row.last_ok_at)}>{relativeAge(row.last_ok_at)}</span>
                  <span className="text-[#7d6c60]"> · last run </span>
                  <span title={fmtTs(row.last_run_at)}>{relativeAge(row.last_run_at)}</span>
                </span>
                <span
                  className="col-span-2 break-words text-[#f07178] sm:col-span-1"
                  title={row.last_error || ''}
                >
                  {row.last_error || ''}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-[#7d6c60]">
          Profile refresh on ironforged.gg also re-queries IF for that player (score + ingots).
        </p>
      </StaffSheet>
    </div>
  );
}
