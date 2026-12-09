/**
 * /staff/web-admin/health: one row per Iron Forged service, worst news first.
 * Developer or super_admin role (staff.web-admin).
 *
 * Data: GET /admin/devops/health (ironforged-services lib/healthBoard.js), cached 60 s there; outside services
 * come from outbound call counts, so this page never calls a third party.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { EChart } from './charts/EChart';
import { latencySparkOption } from './metrics/options';

type HealthStatus = 'ok' | 'degraded' | 'down' | 'idle';
type HealthRow = {
  id: string;
  group: 'api' | 'site' | 'service' | 'outside';
  label: string;
  env?: 'prod' | 'staging';
  status: HealthStatus;
  version?: string | null;
  detail?: string;
  latencyMs?: number;
  history?: Array<{ t: string; status: HealthStatus }>;
  spark?: Array<number | null>;
  lastRunAt?: string;
  nextDueAt?: string;
};
type HealthBoard = {
  checkedAt: string;
  environment: 'prod' | 'staging';
  rows: HealthRow[];
  drift?: { prod: string | null; staging: string | null; stagingAhead: boolean };
};

const REFRESH_MS = 60_000;

const GROUPS: Array<{ key: HealthRow['group'][]; title: string }> = [
  { key: ['api', 'site'], title: 'Iron Forged' },
  { key: ['service'], title: 'Services' },
  { key: ['outside'], title: 'Outside services · last 24h' },
];

const STATUS: Record<HealthStatus, { word: string; dot: string; text: string }> = {
  ok: { word: 'Up', dot: 'bg-[#3dba7a]', text: 'text-[#3dba7a]' },
  degraded: { word: 'Degraded', dot: 'bg-[#e8a060]', text: 'text-[#e8a060]' },
  down: { word: 'Down', dot: 'bg-[#f07178]', text: 'text-[#f07178]' },
  idle: { word: 'Idle', dot: 'bg-[var(--if-text-dim)]', text: 'text-[var(--if-text-muted)]' },
};

/** "5 min ago" / "in 55 min"; hours from 60 min. */
function relative(iso: string, now = Date.now()): string {
  const diff = Date.parse(iso) - now;
  const mins = Math.max(1, Math.round(Math.abs(diff) / 60e3));
  const span = mins >= 60 ? `${Math.round(mins / 60)} h` : `${mins} min`;
  return diff < 0 ? `${span} ago` : `in ${span}`;
}

/** "Last 24 hours: 3 hours down, 1 degraded", "all up", or "no activity" (idle hours are not news). */
function stripSummary(history: NonNullable<HealthRow['history']>): string {
  const count = (st: HealthStatus) => history.filter((h) => h.status === st).length;
  const down = count('down');
  const degraded = count('degraded');
  const parts = [
    down ? `${down} hour${down === 1 ? '' : 's'} down` : '',
    degraded ? `${degraded} degraded` : '',
  ].filter(Boolean);
  const quiet = history.every((h) => h.status === 'idle') ? 'no activity' : 'all up';
  return `Last 24 hours: ${parts.length ? parts.join(', ') : quiet}`;
}

/**
 * 24 hourly cells, oldest first. Each cell is a 32px-tall button so it can be tapped; the chosen
 * hour reads out beneath. Arrow keys move the selection (roving tabindex).
 */
function Strip({ history }: { history: NonNullable<HealthRow['history']> }) {
  const [sel, setSel] = useState<number | null>(null);
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pick = (i: number) => {
    const next = Math.min(history.length - 1, Math.max(0, i));
    setSel(next);
    cellRefs.current[next]?.focus();
  };
  const hourText = (h: (typeof history)[number]) =>
    `${new Date(`${h.t}:00:00Z`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} · ${STATUS[h.status].word}`;
  return (
    <div className="min-w-0">
      <div
        className="grid min-w-0 grid-cols-8 gap-px sm:flex"
        role="group"
        aria-label={stripSummary(history)}
      >
        {history.map((h, i) => (
          <button
            key={h.t}
            type="button"
            ref={(el) => {
              cellRefs.current[i] = el;
            }}
            data-testid="history-cell"
            title={hourText(h)}
            aria-label={hourText(h)}
            aria-current={sel === i ? 'true' : undefined}
            tabIndex={(sel ?? history.length - 1) === i ? 0 : -1}
            onClick={() => setSel(i)}
            onKeyDown={(e) => {
              const from = sel ?? history.length - 1;
              if (e.key === 'ArrowRight') pick(from + 1);
              else if (e.key === 'ArrowLeft') pick(from - 1);
              else return;
              e.preventDefault();
            }}
            className={`h-8 min-w-0 sm:flex-1 ${STATUS[h.status].dot} ${sel === i ? 'outline outline-2 outline-[var(--if-text)]' : 'opacity-80'}`}
          />
        ))}
      </div>
      <p data-testid="history-readout" className={`${staffSurface.mono} mt-1 h-4`}>
        {sel != null ? hourText(history[sel]) : ''}
      </p>
    </div>
  );
}

const envName = (env?: HealthRow['env']) =>
  env === 'prod' ? 'live' : env === 'staging' ? 'dev' : '';
const rowName = (row: HealthRow) => [row.label, envName(row.env)].filter(Boolean).join(' ');

export function StaffHealthPage() {
  const [board, setBoard] = useState<HealthBoard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URLS.API}/admin/devops/health`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Health check failed (${res.status}).`);
      setBoard(body as HealthBoard);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Health check failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const attention = board?.rows.filter((r) => r.status === 'down' || r.status === 'degraded') ?? [];
  const checked = board
    ? new Date(board.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className="w-full min-w-0 space-y-3 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`${staffSurface.title} text-2xl`}>Health</h1>
          <p className={staffSurface.mono}>
            {checked ? `Checked ${checked} · refreshes every minute` : 'Checking…'}
          </p>
        </div>
        <StaffButton size="sm" disabled={loading} onClick={() => void load()}>
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          )}
          Refresh
        </StaffButton>
      </div>

      {error ? (
        <div
          role="alert"
          className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2.5 text-sm text-[#f07178] break-words"
        >
          {error}
        </div>
      ) : null}

      {board ? (
        <>
          <div role="status" className="staff-sheet p-4">
            {board.rows.length === 0 ? (
              <p className={`${staffSurface.title} text-xl`}>No services reported</p>
            ) : attention.length === 0 && board.rows.every((r) => r.status === 'idle') ? (
              <p className={`${staffSurface.title} text-xl`}>Nothing running right now</p>
            ) : attention.length === 0 ? (
              <p className={`${staffSurface.title} text-xl text-[#3dba7a]`}>Everything is up</p>
            ) : (
              <>
                <p className={`${staffSurface.title} text-xl`}>
                  {attention.length} need{attention.length === 1 ? 's' : ''} attention
                </p>
                <p className="mt-1 text-sm text-[var(--if-text)]">
                  {attention.map((r, i) => (
                    <span key={r.id}>
                      {i ? ' · ' : ''}
                      <span className={STATUS[r.status].text}>{rowName(r)}</span>
                      {r.detail ? (
                        <span className="text-[var(--if-text-muted)]"> ({r.detail})</span>
                      ) : null}
                    </span>
                  ))}
                </p>
              </>
            )}
          </div>

          {GROUPS.map((group) => {
            const rows = board.rows.filter((r) => group.key.includes(r.group));
            if (rows.length === 0) return null;
            return (
              <section key={group.title} aria-label={group.title} className="staff-sheet p-1">
                <h2 className={`${staffSurface.mono} px-3 pb-1 pt-2 uppercase tracking-wide`}>
                  {group.title}
                </h2>
                <ul>
                  {rows.map((row) => {
                    const s = STATUS[row.status];
                    return (
                      <li
                        key={row.id}
                        aria-label={rowName(row)}
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-t border-[rgba(255,178,92,0.08)] px-3 py-2.5 first:border-t-0 sm:grid-cols-[6.5rem_minmax(0,14rem)_minmax(0,1fr)_auto]"
                      >
                        <span className={`flex items-center gap-2 text-sm font-semibold ${s.text}`}>
                          <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
                          {s.word}
                        </span>
                        <span className="min-w-0 truncate font-semibold text-[var(--if-text)]">
                          {row.label}
                          {row.env ? (
                            <span className={`${staffSurface.mono} ml-2 font-normal`}>
                              {envName(row.env)}
                            </span>
                          ) : null}
                        </span>
                        <span
                          className={`${staffSurface.mono} col-span-3 row-start-2 min-w-0 truncate sm:col-span-1 sm:row-start-auto`}
                        >
                          {row.detail ?? ''}
                        </span>
                        <span
                          className={`${staffSurface.mono} col-start-3 row-start-1 text-right sm:col-start-auto sm:row-start-auto`}
                        >
                          {row.version ? (
                            <span className="text-[var(--if-text)]">{row.version}</span>
                          ) : null}
                          {row.latencyMs != null ? (
                            <span className="ml-2">{row.latencyMs} ms</span>
                          ) : null}
                        </span>
                        {row.lastRunAt || row.nextDueAt ? (
                          <span
                            className={`${staffSurface.mono} col-span-3 min-w-0 break-words sm:col-start-2 sm:col-span-2`}
                          >
                            {[
                              row.lastRunAt ? `last run ${relative(row.lastRunAt)}` : '',
                              row.nextDueAt
                                ? `${Date.parse(row.nextDueAt) < Date.now() ? 'was ' : 'next '}due ${relative(row.nextDueAt)}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        ) : null}
                        {row.history || row.spark ? (
                          <div className="col-span-3 mt-1 grid min-w-0 grid-cols-1 items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_10rem]">
                            {row.history ? <Strip history={row.history} /> : <span />}
                            {row.spark ? (
                              <EChart
                                option={latencySparkOption(row.spark)}
                                height={30}
                                label={`${rowName(row)} latency, last 24 hours`}
                              />
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                {group.title === 'Iron Forged' && board.drift?.stagingAhead ? (
                  <p className={`${staffSurface.mono} px-3 pb-2 pt-1 text-[#e8a060]`}>
                    Staging is ahead: {board.drift.staging} vs {board.drift.prod}
                  </p>
                ) : null}
              </section>
            );
          })}
        </>
      ) : !error ? (
        <p className={`flex items-center gap-2 ${staffSurface.prose}`}>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking every service…
        </p>
      ) : null}
    </div>
  );
}
