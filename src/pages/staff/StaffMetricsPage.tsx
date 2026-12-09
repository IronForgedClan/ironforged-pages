/**
 * /staff/web-admin/metrics. Developer or super_admin role (staff.web-admin).
 *
 * One interactive ECharts board: KPIs, status (click a bar for its routes), latency, routes,
 * outside-API budget and Sankey, cron heatmap, D1 and site traffic. Clicking a route or a Sankey
 * service filters the charts.
 *
 * Data: GET /admin/devops/metrics (ironforged-services lib/siteMetrics.js), cached 10 min there.
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ECElementEvent } from 'echarts/core';
import { Activity, AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';
import { EChart } from './charts/EChart';
import {
  budgetOption,
  cronHeatmapOption,
  d1Option,
  drilldown,
  kpis,
  latencyOption,
  routesOption,
  sankeyOption,
  statusOption,
  trafficOption,
  type Kpi,
  type MetricsFilter,
} from './metrics/options';
import {
  bucketKeys,
  bucketLabel,
  seriesBy,
  whole,
  emptyMetrics,
  type MetricsRange,
  type MetricsTarget,
  type SiteMetrics,
} from './metrics/metricsData';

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

/** Chart group: linked crosshair and zoom across every chart that shares the time axis. */
const GROUP = 'metrics';

function Spark({ values }: { values: number[] }) {
  // A single point is drawn as a flat segment so it stays visible.
  const pts = values.length === 1 ? [values[0], values[0]] : values;
  const max = Math.max(1, ...pts);
  const step = pts.length > 1 ? 100 / (pts.length - 1) : 0;
  const points = pts.map((v, i) => `${(i * step).toFixed(1)},${(18 - (v / max) * 16).toFixed(1)}`);
  return (
    <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="h-5 w-full" aria-hidden>
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="#e8a060"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function KpiTile({ kpi }: { kpi: Kpi }) {
  const up = kpi.change.startsWith('+');
  return (
    <div className="min-w-0 border border-[#5c4037] bg-[#0e0c0a]/60 px-3 py-3">
      <p className="staff-mono text-[10px] font-bold uppercase tracking-wide text-[#7d6c60]">
        {kpi.label}
      </p>
      <p className="staff-serif mt-1 truncate text-2xl text-[#f3e8df]">{kpi.value}</p>
      <p className="staff-mono mb-1 mt-0.5 text-[11px] text-[#b9a89a]">
        <span className={up ? 'text-[#e8a060]' : undefined}>{kpi.change}</span> vs previous
      </p>
      <Spark values={kpi.spark} />
    </div>
  );
}

function Chip({ text, onRemove }: { text: string; onRemove: () => void }) {
  return (
    <span className="staff-mono inline-flex items-center gap-1 border border-[#e24f12] bg-[#e24f12]/15 pl-2 text-xs text-[#f3e8df]">
      {text}
      <button
        type="button"
        aria-label={`Remove filter ${text}`}
        onClick={onRemove}
        className={`inline-flex min-h-[30px] min-w-[30px] items-center justify-center hover:text-[#e8a060] ${staffSurface.focusRing}`}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

type SortKey = 'route' | 'n' | 'avgMs';

/** Sortable route table; a row click sets the route filter, the sparkline is that route's requests. */
function RoutesTable({
  data,
  active,
  onPick,
}: {
  data: SiteMetrics;
  active?: string;
  onPick: (route: string) => void;
}) {
  const [sort, setSort] = useState<SortKey>('n');
  const keys = useMemo(() => bucketKeys(data.range), [data.range]);
  const rows = useMemo(() => {
    const sorted = [...data.routes].sort((a, b) =>
      sort === 'route' ? a.route.localeCompare(b.route) : b[sort] - a[sort],
    );
    return sorted.map((r) => ({
      ...r,
      spark: seriesBy(
        keys,
        data.routeStatus.filter((s) => s.route === r.route),
        (s) => s.n,
      ),
    }));
  }, [data.routes, data.routeStatus, keys, sort]);
  if (!rows.length) return <p className={staffSurface.prose}>Nothing recorded yet.</p>;
  const th = (key: SortKey, label: string, right = false) => (
    <th scope="col" className={`py-1 pr-3 font-bold ${right ? 'text-right' : ''}`}>
      <button
        type="button"
        aria-pressed={sort === key}
        onClick={() => setSort(key)}
        className={`min-h-[30px] uppercase ${sort === key ? 'text-[#e8a060]' : ''} ${staffSurface.focusRing}`}
      >
        {label}
      </button>
    </th>
  );
  return (
    <div className="overflow-x-auto">
      <table className="staff-mono w-full text-left text-xs">
        <thead>
          <tr className="border-b border-[#5c4037] text-[10px] tracking-wide text-[#7d6c60]">
            {th('route', 'Route')}
            <th scope="col" className="hidden w-16 py-1 pr-3 sm:table-cell" />
            {th('n', 'Requests', true)}
            {th('avgMs', 'Avg ms', true)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.route}
              className={`border-b border-[#5c4037]/40 text-[#f3e8df] ${r.route === active ? 'bg-[#e24f12]/15' : ''}`}
            >
              <td className="py-1 pr-3">
                <button
                  type="button"
                  onClick={() => onPick(r.route)}
                  className={`min-h-[30px] break-all text-left hover:text-[#e8a060] ${staffSurface.focusRing}`}
                >
                  {r.route}
                </button>
              </td>
              <td className="hidden py-1 pr-3 sm:table-cell">
                <Spark values={r.spark} />
              </td>
              <td className="py-1 pr-3 text-right tabular-nums">{whole.format(r.n)}</td>
              <td className="py-1 pr-3 text-right tabular-nums">{whole.format(r.avgMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** True below the `sm` breakpoint; tracks resizes. */
function useNarrow(): boolean {
  const query = '(max-width: 639px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return undefined;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

function MetricsBoard({ data }: { data: SiteMetrics }) {
  const narrow = useNarrow();
  const [filter, setFilter] = useState<MetricsFilter>({});
  const [bar, setBar] = useState<{ t: string; bucket: string } | null>(null);
  const keys = useMemo(() => bucketKeys(data.range), [data.range]);
  // A new payload (range or target switch) invalidates the open drill-down.
  useEffect(() => {
    setBar(null);
  }, [data]);

  const tiles = useMemo(() => kpis(data), [data]);
  const status = useMemo(() => statusOption(data, filter), [data, filter]);
  const latency = useMemo(() => latencyOption(data, filter), [data, filter]);
  const routes = useMemo(() => routesOption(data, narrow), [data, narrow]);
  const budget = useMemo(() => budgetOption(data, filter), [data, filter]);
  const sankey = useMemo(() => sankeyOption(data, filter), [data, filter]);
  const cron = useMemo(() => cronHeatmapOption(data), [data]);
  const d1 = useMemo(() => d1Option(data), [data]);
  const traffic = useMemo(() => trafficOption(data), [data]);
  const drill = useMemo(() => (bar ? drilldown(data, bar.t, bar.bucket) : []), [data, bar]);

  const onStatusClick = useCallback(
    (p: ECElementEvent) => {
      // Real clicks carry dataIndex (the label is formatted); the raw bucket key is looked up from it.
      const t = typeof p.dataIndex === 'number' ? keys[p.dataIndex] : p.name;
      if (t && p.seriesName && p.seriesType === 'bar') setBar({ t, bucket: p.seriesName });
    },
    [keys],
  );
  const pickRoute = useCallback((route: string) => setFilter((f) => ({ ...f, route })), []);
  const onRouteClick = useCallback((p: ECElementEvent) => p.name && pickRoute(p.name), [pickRoute]);
  const onSankeyClick = useCallback((p: ECElementEvent) => {
    if (p.dataType === 'node' && p.name.startsWith('s:'))
      setFilter((f) => ({ ...f, service: p.name.slice(2) }));
  }, []);
  const drop = (key: keyof MetricsFilter) => setFilter(({ [key]: _, ...rest }) => rest);

  const err = data.errors;
  return (
    <div className="space-y-6">
      {err.worker || err.previous ? (
        <p className="staff-mono flex items-start gap-2 text-[11px] text-[#f07178]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 break-words">
            {[
              err.worker && `Worker totals: ${err.worker}`,
              err.previous && `Change vs previous: ${err.previous}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((k) => (
          <KpiTile key={k.key} kpi={k} />
        ))}
      </div>

      {filter.route || filter.service ? (
        <div className="flex flex-wrap items-center gap-2">
          {filter.route ? (
            <Chip text={`Route ${filter.route}`} onRemove={() => drop('route')} />
          ) : null}
          {filter.service ? (
            <Chip text={`Service ${filter.service}`} onRemove={() => drop('service')} />
          ) : null}
        </div>
      ) : null}

      <Panel
        code="api.status"
        title="API responses by status"
        error={err.routeStatus || err.requests}
      >
        <EChart
          option={status}
          group={GROUP}
          height={280}
          label="API responses by status"
          onClick={onStatusClick}
        />
        {bar ? (
          <section
            aria-label={`Routes behind ${bar.bucket} at ${bucketLabel(bar.t)}`}
            className="mt-3 border border-[#5c4037] p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="staff-mono text-xs font-bold uppercase text-[#f3e8df]">
                {bar.bucket} · {bucketLabel(bar.t)} <span className="text-[#7d6c60]">{bar.t}</span>
              </h3>
              <button
                type="button"
                aria-label="Close drill-down"
                onClick={() => setBar(null)}
                className={`inline-flex min-h-[30px] min-w-[30px] items-center justify-center text-[#b9a89a] hover:text-[#f3e8df] ${staffSurface.focusRing}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {drill.length ? (
              <ul className="staff-mono space-y-1 text-xs text-[#f3e8df]">
                {drill.map((r) => (
                  <li key={r.route} className="flex justify-between gap-3">
                    <span className="min-w-0 break-all">{r.route}</span>
                    <span className="shrink-0 tabular-nums text-[#b9a89a]">
                      {whole.format(r.n)} · {whole.format(r.avgMs)} ms
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={staffSurface.prose}>No routes recorded for that bar.</p>
            )}
          </section>
        ) : null}
      </Panel>

      <Panel code="api.latency" title="API response time" error={err.latency}>
        <EChart option={latency} group={GROUP} height={240} label="API response time" />
      </Panel>

      <Panel code="api.routes" title="Busiest routes" error={err.routes}>
        <div className="grid gap-4 lg:grid-cols-2">
          <EChart
            option={routes}
            height={Math.max(160, data.routes.length * 22 + 16)}
            label="Busiest routes"
            onClick={onRouteClick}
          />
          <RoutesTable data={data} active={filter.route} onPick={pickRoute} />
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel code="ext.calls" title="Outside API calls vs budget" error={err.external}>
          <EChart
            option={budget}
            group={GROUP}
            height={280}
            label="Outside API calls per service against budget"
          />
        </Panel>
        <Panel code="ext.features" title="What makes the calls" error={err.externalFeatures}>
          <EChart
            option={sankey}
            height={280}
            label="Features and the services they call"
            onClick={onSankeyClick}
          />
        </Panel>
      </div>

      <Panel code="cron.ticks" title="Cron jobs" error={err.cronTimeline || err.crons}>
        {data.cronTimeline.length || err.cronTimeline || err.crons ? (
          <EChart
            option={cron}
            height={Math.max(120, new Set(data.cronTimeline.map((r) => r.job)).size * 26 + 64)}
            label="Cron job outcomes over time"
          />
        ) : (
          <p className={staffSurface.prose}>
            {data.target === 'staging' ? 'Staging runs no crons.' : 'No cron ticks recorded yet.'}
          </p>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel code="d1.queries" title="D1 rows per database" error={err.d1}>
          <EChart option={d1} height={240} label="D1 rows read and written per database" />
        </Panel>
        <Panel code="site.visits" title={`Visitors · ${data.zone}`} error={err.site}>
          <EChart
            option={traffic}
            group={GROUP}
            height={240}
            label="Site visitors, page views and cache hit rate"
          />
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function StaffMetricsPage() {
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
      const empty = emptyMetrics(range, target);
      setData({ ...empty, ...body, previous: { ...empty.previous, ...body.previous } });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load metrics.');
    } finally {
      setLoading(false);
    }
  }, [range, target]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        sectionCode="staff.web_admin.metrics"
        title="Site Metrics"
        description="Outbound API budgets, site traffic and API health."
        icon={<Activity className="h-5 w-5" />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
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
            cached up to 10 min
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
        <MetricsBoard data={data} />
      ) : null}
    </div>
  );
}
