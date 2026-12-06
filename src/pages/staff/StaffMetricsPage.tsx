/**
 * /staff/web-admin/metrics. Developer or super_admin role (staff.web-admin).
 *
 * Budget: outbound calls per service against a daily budget (what the WOM admins
 * care about), the features behind them, and cron health.
 * Traffic: site visitors, API requests, errors, latency, routes and D1.
 *
 * Data: GET /admin/devops/metrics (ironforged-services lib/siteMetrics.js), cached 10 min there.
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import { Activity, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { MetricChart } from './metrics/MetricChart';
import {
  bucketKeys,
  bucketLabel,
  compact,
  dailyCalls,
  fadeFill,
  seriesBy,
  serviceColor,
  whole,
  type MetricsRange,
  type MetricsTarget,
  type SiteMetrics,
} from './metrics/metricsData';

type View = 'budget' | 'traffic';

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex border border-[#5c4037]">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={`staff-mono min-h-[40px] flex-1 px-3 text-xs font-bold uppercase tracking-wide sm:flex-none ${staffSurface.focusRing} ${
            value === opt.value
              ? 'bg-[#e24f12]/80 text-[#f3e8df]'
              : 'bg-[#0e0c0a] text-[#b9a89a] hover:text-[#f3e8df]'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function Panel({
  code,
  title,
  error,
  children,
  aside,
}: {
  code: string;
  title: string;
  error?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="min-w-0 border border-[#5c4037] bg-[#0e0c0a]/60 p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="staff-section-code mb-1">{code}</p>
          <h2 className="staff-serif text-lg text-[#f3e8df]">{title}</h2>
        </div>
        {aside}
      </div>
      {error ? (
        <p className="mb-3 flex items-start gap-2 text-xs text-[#f07178]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      ) : null}
      {children}
    </section>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 border border-[#5c4037] bg-[#0e0c0a]/60 px-3 py-3">
      <p className="staff-mono text-[10px] font-bold uppercase tracking-wide text-[#7d6c60]">
        {label}
      </p>
      <p className="staff-serif mt-1 truncate text-2xl text-[#f3e8df]">{value}</p>
      {note ? (
        <p className="staff-mono mt-0.5 truncate text-[11px] text-[#b9a89a]">{note}</p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

function ServiceCard({
  data,
  keys,
  service,
}: {
  data: SiteMetrics;
  keys: string[];
  service: string;
}) {
  const rows = useMemo(
    () => data.external.filter((r) => r.service === service),
    [data.external, service],
  );
  const budget = data.budgets[service] ?? 0;
  const perDay = dailyCalls(data, service);
  const pct = budget ? perDay / budget : 0;
  const limited = rows.filter((r) => r.bucket === '429').reduce((s, r) => s + r.n, 0);
  const failed = rows
    .filter((r) => r.bucket === '5xx' || r.bucket === 'error')
    .reduce((s, r) => s + r.n, 0);
  const tone = pct >= 1 ? '#f07178' : pct >= 0.75 ? '#e8a060' : '#3dba7a';
  const color = serviceColor(service);
  const bucketBudget = budget ? (data.bucket === 'hour' ? budget / 24 : budget) : null;

  const config = useMemo<ChartConfiguration>(
    () => ({
      type: 'bar',
      data: {
        labels: keys.map(bucketLabel),
        datasets: [
          {
            type: 'bar',
            label: 'Calls',
            data: seriesBy(
              keys,
              rows.filter((r) => r.bucket !== '429'),
              (r) => r.n,
            ),
            backgroundColor: color,
            stack: 'calls',
          },
          {
            type: 'bar',
            label: '429',
            data: seriesBy(
              keys,
              rows.filter((r) => r.bucket === '429'),
              (r) => r.n,
            ),
            backgroundColor: '#f07178',
            stack: 'calls',
          },
          ...(bucketBudget
            ? [
                {
                  type: 'line' as const,
                  label: 'Budget',
                  data: keys.map(() => bucketBudget),
                  borderColor: 'rgba(243, 232, 223, 0.45)',
                  borderDash: [4, 4],
                  borderWidth: 1.5,
                  pointRadius: 0,
                },
              ]
            : []),
        ],
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { stacked: true, ticks: { maxTicksLimit: 6 } },
          y: { stacked: true, beginAtZero: true },
        },
      },
    }),
    [keys, rows, color, bucketBudget],
  );

  return (
    <article className="min-w-0 border border-[#5c4037] bg-[#0e0c0a]/60 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="staff-mono flex min-w-0 items-center gap-2 text-sm font-bold uppercase tracking-wide text-[#f3e8df]">
          <i className="h-2.5 w-2.5 shrink-0" style={{ background: color }} />
          <span className="truncate">{service}</span>
        </h3>
        <span className="staff-mono shrink-0 text-xs" style={{ color: tone }}>
          {budget ? `${Math.round(pct * 100)}%` : 'no budget'}
        </span>
      </div>
      <p className="staff-serif mt-2 text-2xl text-[#f3e8df]">
        {whole.format(Math.round(perDay))}
        <span className="staff-mono ml-2 text-xs text-[#7d6c60]">
          / day{budget ? ` of ${compact.format(budget)}` : ''}
        </span>
      </p>
      {budget ? (
        <div className="mt-2 h-1.5 w-full bg-[#2a211c]" aria-hidden>
          <div
            className="h-full"
            style={{ width: `${Math.min(100, pct * 100)}%`, background: tone }}
          />
        </div>
      ) : null}
      <p className="staff-mono mt-2 text-[11px] text-[#b9a89a]">
        429s{' '}
        <b className={limited ? 'text-[#f07178]' : 'text-[#f3e8df]'}>{whole.format(limited)}</b>
        <span className="mx-2 text-[#5c4037]">·</span>
        failures{' '}
        <b className={failed ? 'text-[#e8a060]' : 'text-[#f3e8df]'}>{whole.format(failed)}</b>
      </p>
      <div className="mt-3">
        <MetricChart config={config} height={120} label={`${service} calls per ${data.bucket}`} />
      </div>
    </article>
  );
}

function BudgetView({ data, keys }: { data: SiteMetrics; keys: string[] }) {
  const seen = new Set(data.external.map((r) => r.service));
  const services = [...seen].sort((a, b) => {
    const pa = dailyCalls(data, a) / (data.budgets[a] || Infinity);
    const pb = dailyCalls(data, b) / (data.budgets[b] || Infinity);
    return pb - pa || dailyCalls(data, b) - dailyCalls(data, a);
  });
  const quiet = Object.keys(data.budgets).filter((s) => !seen.has(s));

  const cronJobs = useMemo(() => {
    const byJob = new Map<
      string,
      { job: string; ran: number; skipped: number; error: number; avgMs: number }
    >();
    for (const row of data.crons) {
      const cur = byJob.get(row.job) ?? { job: row.job, ran: 0, skipped: 0, error: 0, avgMs: 0 };
      if (row.outcome === 'ran' || row.outcome === 'skipped' || row.outcome === 'error')
        cur[row.outcome] += row.n;
      if (row.outcome === 'ran') cur.avgMs = row.avgMs;
      byJob.set(row.job, cur);
    }
    return [...byJob.values()].sort((a, b) => a.job.localeCompare(b.job));
  }, [data.crons]);

  return (
    <div className="space-y-6">
      <Panel code="ext.calls" title="Outbound calls by service" error={data.errors.external}>
        {services.length === 0 ? (
          <p className={staffSurface.prose}>No outbound calls recorded in this range yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service} data={data} keys={keys} service={service} />
            ))}
          </div>
        )}
        {quiet.length ? (
          <p className="staff-mono mt-3 text-[11px] text-[#7d6c60]">No calls: {quiet.join(', ')}</p>
        ) : null}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          code="ext.features"
          title="What makes the calls"
          error={data.errors.externalFeatures}
        >
          <Table
            head={['Service', 'Feature', 'Calls', 'Avg ms']}
            rows={data.externalFeatures.map((r) => [
              <span key="s" className="flex items-center gap-2">
                <i className="h-2 w-2 shrink-0" style={{ background: serviceColor(r.service) }} />
                {r.service}
              </span>,
              r.feature,
              whole.format(r.n),
              whole.format(r.avgMs),
            ])}
          />
        </Panel>
        <Panel code="cron.ticks" title="Cron jobs" error={data.errors.crons}>
          <Table
            head={['Job', 'Ran', 'Skipped', 'Errors', 'Avg ms']}
            rows={cronJobs.map((r) => [
              r.job,
              whole.format(r.ran),
              whole.format(r.skipped),
              <span key="e" className={r.error ? 'text-[#f07178]' : undefined}>
                {whole.format(r.error)}
              </span>,
              whole.format(r.avgMs),
            ])}
            empty={
              data.target === 'staging' ? 'Staging runs no crons.' : 'No cron ticks recorded yet.'
            }
          />
        </Panel>
      </div>
    </div>
  );
}

function Table({
  head,
  rows,
  empty = 'Nothing recorded yet.',
}: {
  head: string[];
  rows: ReactNode[][];
  empty?: string;
}) {
  if (!rows.length) return <p className={staffSurface.prose}>{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="staff-mono w-full min-w-[320px] text-left text-xs">
        <thead>
          <tr className="border-b border-[#5c4037] text-[10px] uppercase tracking-wide text-[#7d6c60]">
            {head.map((h, i) => (
              <th key={h} className={`py-2 pr-3 font-bold ${i >= 2 ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r} className="border-b border-[#5c4037]/40 text-[#f3e8df]">
              {cells.map((cell, i) => (
                <td key={i} className={`py-2 pr-3 tabular-nums ${i >= 2 ? 'text-right' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Traffic
// ---------------------------------------------------------------------------

const DB_COLORS = ['#e8a060', '#e24f12', '#3dba7a', '#c792ea', '#82aaff'];

function TrafficView({ data, keys }: { data: SiteMetrics; keys: string[] }) {
  const labels = useMemo(() => keys.map(bucketLabel), [keys]);
  const sum = <T,>(rows: T[], pick: (r: T) => number) => rows.reduce((s, r) => s + pick(r), 0);

  const visitors = sum(data.site, (r) => r.uniques);
  const pageViews = sum(data.site, (r) => r.pageViews);
  const workerReq = sum(data.worker, (r) => r.requests);
  const workerErr = sum(data.worker, (r) => r.errors);
  const p99 = data.latency.length ? Math.max(...data.latency.map((r) => r.p99)) : null;

  const siteConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Visitors',
            data: seriesBy(keys, data.site, (r) => r.uniques),
            borderColor: '#e8a060',
            backgroundColor: fadeFill('232, 160, 96'),
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
          {
            label: 'Page views',
            data: seriesBy(keys, data.site, (r) => r.pageViews),
            borderColor: '#82aaff',
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: { scales: { y: { beginAtZero: true } } },
    }),
    [keys, labels, data.site],
  );

  const workerConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Requests',
            data: seriesBy(keys, data.worker, (r) => r.requests - r.errors),
            backgroundColor: '#e24f12',
            stack: 'r',
          },
          {
            label: 'Errors',
            data: seriesBy(keys, data.worker, (r) => r.errors),
            backgroundColor: '#f07178',
            stack: 'r',
          },
        ],
      },
      options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } } },
    }),
    [keys, labels, data.worker],
  );

  const statusConfig = useMemo<ChartConfiguration>(() => {
    const colors: Record<string, string> = {
      '2xx': '#3dba7a',
      '3xx': '#82aaff',
      '4xx': '#e8a060',
      '429': '#ffb454',
      '5xx': '#f07178',
      error: '#f07178',
    };
    const buckets = [...new Set(data.requests.map((r) => r.bucket))].sort();
    return {
      type: 'bar',
      data: {
        labels,
        datasets: buckets.map((bucket) => ({
          label: bucket,
          data: seriesBy(
            keys,
            data.requests.filter((r) => r.bucket === bucket),
            (r) => r.n,
          ),
          backgroundColor: colors[bucket] ?? '#7d6c60',
          stack: 's',
        })),
      },
      options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } } },
    };
  }, [keys, labels, data.requests]);

  const latencyConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'p50 ms',
            data: seriesBy(keys, data.latency, (r) => r.p50),
            borderColor: '#3dba7a',
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
          {
            label: 'p99 ms',
            data: seriesBy(keys, data.latency, (r) => r.p99),
            borderColor: '#f07178',
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: { scales: { y: { beginAtZero: true } } },
    }),
    [keys, labels, data.latency],
  );

  const dayKeys = useMemo(
    () => (data.range === '24h' ? bucketKeys('7d').slice(-2) : keys),
    [data.range, keys],
  );
  const d1Config = useMemo<ChartConfiguration>(() => {
    const dbs = [...new Set(data.d1.map((r) => r.db))].sort();
    return {
      type: 'bar',
      data: {
        labels: dayKeys.map(bucketLabel),
        datasets: dbs.flatMap((db, i) => [
          {
            label: `${db} reads`,
            data: seriesBy(
              dayKeys,
              data.d1.filter((r) => r.db === db),
              (r) => r.reads,
            ),
            backgroundColor: DB_COLORS[i % DB_COLORS.length],
            stack: 'reads',
          },
          {
            label: `${db} writes`,
            data: seriesBy(
              dayKeys,
              data.d1.filter((r) => r.db === db),
              (r) => r.writes,
            ),
            backgroundColor: `${DB_COLORS[i % DB_COLORS.length]}88`,
            stack: 'writes',
          },
        ]),
      },
      options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } } },
    };
  }, [dayKeys, data.d1]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Visitors" value={compact.format(visitors)} note={data.zone} />
        <Kpi label="Page views" value={compact.format(pageViews)} />
        <Kpi label="API requests" value={compact.format(workerReq)} note={data.script} />
        <Kpi
          label="API errors"
          value={workerReq ? `${((workerErr / workerReq) * 100).toFixed(2)}%` : '—'}
          note={`${whole.format(workerErr)} errors`}
        />
        <Kpi
          label="Slowest p99"
          value={p99 != null ? `${whole.format(p99)} ms` : '—'}
          note="route time, worst bucket"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel code="site.visits" title={`Visitors · ${data.zone}`} error={data.errors.site}>
          <MetricChart config={siteConfig} label="Site visitors and page views" />
        </Panel>
        <Panel code="api.requests" title="API requests (Cloudflare)" error={data.errors.worker}>
          <MetricChart config={workerConfig} label="API requests and errors" />
        </Panel>
        <Panel code="api.status" title="API responses by status" error={data.errors.requests}>
          <MetricChart config={statusConfig} label="API responses by status" />
        </Panel>
        <Panel code="api.latency" title="API response time" error={data.errors.latency}>
          <MetricChart config={latencyConfig} label="API response time p50 and p99" />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel code="api.routes" title="Busiest routes" error={data.errors.routes}>
          <Table
            head={['Route', '', 'Requests', 'Avg ms']}
            rows={data.routes.map((r) => [
              <span key="r" className="break-all">
                {r.route}
              </span>,
              '',
              whole.format(r.n),
              whole.format(r.avgMs),
            ])}
          />
        </Panel>
        <Panel code="d1.queries" title="D1 queries per day" error={data.errors.d1}>
          <MetricChart config={d1Config} height={260} label="D1 reads and writes per database" />
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function StaffMetricsPage() {
  const [view, setView] = useState<View>('budget');
  const [range, setRange] = useState<MetricsRange>('7d');
  const [target, setTarget] = useState<MetricsTarget>('prod');
  const [data, setData] = useState<SiteMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_URLS.API}/admin/devops/metrics?range=${range}&target=${target}`,
        {
          credentials: 'include',
          headers: authHeaders(),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Failed to load metrics (${res.status}).`);
      setData(body as SiteMetrics);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load metrics.');
    } finally {
      setLoading(false);
    }
  }, [range, target]);

  useEffect(() => {
    void load();
  }, [load]);

  const keys = useMemo(() => bucketKeys(data?.range ?? range), [data?.range, range]);

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        sectionCode="staff.web_admin.metrics"
        title="Site Metrics"
        description="Outbound API budgets, site traffic and API health."
        icon={<Activity className="h-5 w-5" />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Segmented
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: 'budget', label: 'Budget' },
            { value: 'traffic', label: 'Traffic' },
          ]}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Segmented
            label="Range"
            value={range}
            onChange={setRange}
            options={[
              { value: '24h', label: '24h' },
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
            ]}
          />
          <Segmented
            label="Environment"
            value={target}
            onChange={setTarget}
            options={[
              { value: 'prod', label: 'Prod' },
              { value: 'staging', label: 'Staging' },
            ]}
          />
        </div>
      </div>

      <p className="staff-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#7d6c60]">
        {data ? (
          <span>
            {data.cached ? 'Cached' : 'Fresh'} · {new Date(data.generatedAt).toLocaleString()} ·
            refreshes every 10 min
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className={`inline-flex min-h-[32px] items-center gap-1 text-[#e8a060] hover:text-[#f3e8df] disabled:opacity-50 ${staffSurface.focusRing}`}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Reload
        </button>
      </p>

      {error ? (
        <div className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2 text-sm text-[#f07178]">
          {error}
        </div>
      ) : null}

      {!data && loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#e8a060]" />
        </div>
      ) : data ? (
        view === 'budget' ? (
          <BudgetView data={data} keys={keys} />
        ) : (
          <TrafficView data={data} keys={keys} />
        )
      ) : null}
    </div>
  );
}
