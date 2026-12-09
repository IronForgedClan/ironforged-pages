/** Pure builders from SiteMetrics to ECharts options, KPI tiles and drill-down rows (rendered by EChart). */
import type { EChartsCoreOption } from 'echarts/core';
import { bucketKeys, bucketLabel, seriesBy, serviceColor, type SiteMetrics } from './metricsData';

export type MetricsFilter = { route?: string; service?: string };

export type Kpi = {
  key: 'requests' | 'errorRate' | 'p99' | 'visitors' | 'external' | 'limited';
  label: string;
  value: string;
  change: string;
  spark: number[];
};

const STATUS_COLORS: Record<string, string> = {
  '2xx': '#3dba7a',
  '3xx': '#82aaff',
  '4xx': '#e8a060',
  '429': '#ffb454',
  '5xx': '#f07178',
  error: '#f07178',
};
const RED = '#f07178';
const CRON_RANK: Record<string, number> = { ran: 0, skipped: 1, error: 2 };
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const fmt = (n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(n);

function changeText(current: number, previous: number): string {
  if (previous === 0) return current > 0 ? 'new' : '—';
  const pct = Math.round(((current - previous) / previous) * 100);
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

/** Headline tiles: totals for the range, change against `previous`, and a per-bucket sparkline. */
export function kpis(data: SiteMetrics): Kpi[] {
  const keys = bucketKeys(data.range);
  // `requests` is the untruncated AE series `previous` is built from (routeStatus is LIMITed); errors are 5xx only.
  const requests = seriesBy(keys, data.requests, (r) => r.n);
  const errors = seriesBy(
    keys,
    data.requests.filter((r) => r.bucket === '5xx'),
    (r) => r.n,
  );
  const rate = requests.map((n, i) => (n ? (errors[i] / n) * 100 : 0));
  const p99 = seriesBy(keys, data.latency, (r) => r.p99);
  const visitors = seriesBy(keys, data.site, (r) => r.uniques);
  const external = seriesBy(keys, data.external, (r) => r.n);
  const limited = seriesBy(
    keys,
    data.external.filter((r) => r.bucket === '429'),
    (r) => r.n,
  );
  const reqTotal = sum(requests);
  const rateNow = reqTotal ? (sum(errors) / reqTotal) * 100 : 0;
  const prev = data.previous;
  const ratePrev = prev.requests ? (prev.errors / prev.requests) * 100 : 0;
  // Per-bucket p99s can't be compared with the whole-window previous p99, so no change without p99Window (the API sends 0 when empty).
  const p99Now = data.p99Window || Math.max(0, ...p99);
  const p99Change = !data.p99Window ? '—' : changeText(p99Now, prev.p99);
  return [
    {
      key: 'requests',
      label: 'Requests',
      value: fmt(reqTotal),
      change: changeText(reqTotal, prev.requests),
      spark: requests,
    },
    {
      key: 'errorRate',
      label: 'Error rate',
      value: `${fmt(rateNow)}%`,
      change: changeText(rateNow, ratePrev),
      spark: rate,
    },
    {
      key: 'p99',
      label: 'p99 latency',
      value: `${fmt(p99Now)} ms`,
      change: p99Change,
      spark: p99,
    },
    {
      key: 'visitors',
      label: 'Visitors',
      value: fmt(sum(visitors)),
      change: changeText(sum(visitors), prev.visitors),
      spark: visitors,
    },
    {
      key: 'external',
      label: 'External calls',
      value: fmt(sum(external)),
      change: changeText(sum(external), prev.external),
      spark: external,
    },
    {
      key: 'limited',
      label: 'Rate limited',
      value: fmt(sum(limited)),
      change: changeText(sum(limited), prev.limited),
      spark: limited,
    },
  ];
}

/** Latency above this is drawn as slow; one constant to change. */
const SLOW_MS = 1000;

const zoom = [{ type: 'inside' }, { type: 'slider', height: 18 }];

/** Shared skeleton for charts with one bucketed x axis. */
function timeBase(data: SiteMetrics, extra: Partial<EChartsCoreOption> = {}): EChartsCoreOption {
  const keys = bucketKeys(data.range);
  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    // A second y axis prints '100%' on the right and needs room there.
    grid: { left: 44, right: Array.isArray(extra.yAxis) ? 44 : 16, top: 32, bottom: 56 },
    xAxis: { type: 'category', data: keys.map(bucketLabel) },
    yAxis: { type: 'value' },
    dataZoom: zoom,
    ...extra,
  };
}

/** Requests per status bucket, stacked. `routeStatus` is the source so drill-down always agrees. */
export function statusOption(data: SiteMetrics, filter: MetricsFilter = {}): EChartsCoreOption {
  const keys = bucketKeys(data.range);
  const rows = data.routeStatus.filter((r) => !filter.route || r.route === filter.route);
  const buckets = [...new Set(rows.map((r) => r.bucket))].sort();
  const total = seriesBy(keys, rows, (r) => r.n);
  const errors = seriesBy(
    keys,
    rows.filter((r) => r.bucket === '5xx'),
    (r) => r.n,
  );
  return timeBase(data, {
    // Raw bucket keys ride along: Task 6's click handler reads them to map the x index back to `t`.
    keys,
    yAxis: [
      { type: 'value' },
      { type: 'value', min: 0, max: 100, axisLabel: { formatter: '{value}%' } },
    ],
    series: [
      ...buckets.map((bucket) => ({
        name: bucket,
        type: 'bar',
        stack: 's',
        itemStyle: { color: STATUS_COLORS[bucket] ?? '#7d6c60' },
        data: seriesBy(
          keys,
          rows.filter((r) => r.bucket === bucket),
          (r) => r.n,
        ),
      })),
      {
        name: 'Error rate',
        type: 'line',
        yAxisIndex: 1,
        showSymbol: false,
        itemStyle: { color: RED },
        data: total.map((n, i) => (n ? Math.round((errors[i] / n) * 1000) / 10 : 0)),
      },
    ],
  });
}

const slowLine = {
  symbol: 'none',
  lineStyle: { type: 'dashed', color: RED },
  label: { formatter: '1 s', position: 'insideEndTop' }, // inside the grid: the end label is clipped by the right margin
  data: [{ yAxis: SLOW_MS, name: '1 s' }],
};

/** p50/p99 overall, or one average-ms line for a single route. */
export function latencyOption(data: SiteMetrics, filter: MetricsFilter = {}): EChartsCoreOption {
  const keys = bucketKeys(data.range);
  if (filter.route) {
    const rows = data.routeStatus.filter((r) => r.route === filter.route);
    const weighted = seriesBy(keys, rows, (r) => r.n * r.avgMs);
    const counts = seriesBy(keys, rows, (r) => r.n);
    return timeBase(data, {
      series: [
        {
          name: `${filter.route} avg ms`,
          type: 'line',
          showSymbol: false,
          connectNulls: false,
          data: weighted.map((w, i) => (counts[i] ? Math.round(w / counts[i]) : null)),
          markLine: slowLine,
        },
      ],
    });
  }
  const sampled = new Set(data.latency.map((r) => r.t));
  // Hours with no samples are gaps, not 0 ms.
  const gapped = (xs: number[]) => xs.map((v, i) => (sampled.has(keys[i]) ? v : null));
  const p50 = seriesBy(keys, data.latency, (r) => r.p50);
  const p99 = seriesBy(keys, data.latency, (r) => r.p99);
  return timeBase(data, {
    legend: { top: 0, data: ['p50 ms', 'p99 ms'] },
    series: [
      // Invisible base plus the gap to p99, stacked, draws the p50-p99 band.
      {
        name: 'p50 base',
        type: 'line',
        stack: 'band',
        symbol: 'none',
        lineStyle: { opacity: 0 },
        tooltip: { show: false },
        data: gapped(p50),
      },
      {
        name: 'p50-p99 band',
        type: 'line',
        stack: 'band',
        symbol: 'none',
        lineStyle: { opacity: 0 },
        areaStyle: { opacity: 0.18 },
        tooltip: { show: false }, // the gap p99-p50 is not a latency
        data: gapped(p99.map((v, i) => Math.max(0, v - p50[i]))),
      },
      { name: 'p50 ms', type: 'line', showSymbol: false, smooth: true, data: gapped(p50) },
      {
        name: 'p99 ms',
        type: 'line',
        showSymbol: false,
        smooth: true,
        data: gapped(p99),
        markLine: slowLine,
      },
    ],
  });
}

/** Busiest routes as horizontal bars; the route name is the click target for the route filter. */
export function routesOption(data: SiteMetrics, compact = false): EChartsCoreOption {
  const rows = [...data.routes].reverse();
  return {
    tooltip: {
      trigger: 'axis',
      formatter: (p: unknown) => {
        const i = (p as Array<{ dataIndex: number }>)[0].dataIndex;
        return `${rows[i].route}<br/>${rows[i].n} calls, ${rows[i].avgMs} ms avg`;
      },
    },
    // Compact (phone) keeps the plot wide: narrow label column, long routes end in an ellipsis.
    grid: { left: compact ? 84 : 140, right: 16, top: 8, bottom: 8 },
    xAxis: { type: 'value' },
    yAxis: {
      type: 'category',
      data: rows.map((r) => r.route),
      axisLabel: { width: compact ? 76 : 132, overflow: 'truncate' },
    },
    series: [{ type: 'bar', data: rows.map((r) => r.n) }],
  };
}

/** Daily external calls per service against each service's budget (hourly buckets get budget / 24). */
export function budgetOption(data: SiteMetrics, filter: MetricsFilter = {}): EChartsCoreOption {
  const keys = bucketKeys(data.range);
  const services = [...new Set(data.external.map((r) => r.service))]
    .filter((s) => !filter.service || s === filter.service)
    .sort();
  return timeBase(data, {
    series: services.map((service) => {
      const budget = data.budgets[service];
      return {
        name: service,
        type: 'line',
        showSymbol: false,
        itemStyle: { color: serviceColor(service) },
        data: seriesBy(
          keys,
          data.external.filter((r) => r.service === service),
          (r) => r.n,
        ),
        markLine: budget
          ? {
              symbol: 'none',
              lineStyle: { type: 'dashed', color: serviceColor(service) },
              label: { position: 'insideEndTop' },
              data: [
                { yAxis: data.bucket === 'hour' ? budget / 24 : budget, name: `${service} budget` },
              ],
            }
          : undefined,
      };
    }),
  });
}

/** Feature to service flow. Links turn red once any call in them was rate limited. */
export function sankeyOption(data: SiteMetrics, filter: MetricsFilter = {}): EChartsCoreOption {
  const rows = data.externalFeatures.filter((r) => !filter.service || r.service === filter.service);
  const features = [...new Set(rows.map((r) => r.feature))];
  const services = [...new Set(rows.map((r) => r.service))];
  return {
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'sankey',
        left: 8,
        right: 80,
        top: 8,
        bottom: 8,
        label: { formatter: (p: { name: string }) => p.name.slice(2) },
        // Prefixes keep a feature and a service with the same name as separate nodes.
        data: [
          ...features.map((f) => ({ name: `f:${f}` })),
          ...services.map((s) => ({ name: `s:${s}`, itemStyle: { color: serviceColor(s) } })),
        ],
        links: rows.map((r) => ({
          source: `f:${r.feature}`,
          target: `s:${r.service}`,
          value: r.n,
          lineStyle: {
            color: r.n && r.limited / r.n > 0 ? RED : serviceColor(r.service),
            opacity: 0.45,
          },
        })),
      },
    ],
  };
}

/** Job by time grid; each cell shows the worst outcome seen (error over skipped over ran). */
export function cronHeatmapOption(data: SiteMetrics): EChartsCoreOption {
  const keys = bucketKeys(data.range);
  const jobs = [...new Set(data.cronTimeline.map((r) => r.job))].sort();
  const worst = new Map<string, number>();
  for (const r of data.cronTimeline) {
    const x = keys.indexOf(r.t);
    const rank = CRON_RANK[r.outcome];
    if (x < 0 || rank === undefined) continue;
    const id = `${x}:${r.job}`;
    worst.set(id, Math.max(worst.get(id) ?? 0, rank));
  }
  return {
    tooltip: {
      formatter: (p: { data: number[] }) =>
        `${jobs[p.data[1]]}: ${['ran', 'skipped', 'error'][p.data[2]]}`,
    },
    grid: { left: 140, right: 16, top: 8, bottom: 56 },
    xAxis: { type: 'category', data: keys.map(bucketLabel) },
    yAxis: { type: 'category', data: jobs },
    visualMap: {
      type: 'piecewise',
      show: false,
      dimension: 2,
      pieces: [
        { value: 0, color: '#3dba7a' },
        { value: 1, color: '#e8a060' },
        { value: 2, color: RED },
      ],
    },
    series: [
      {
        type: 'heatmap',
        data: [...worst].map(([id, rank]) => {
          const [x, job] = [Number(id.split(':')[0]), id.slice(id.indexOf(':') + 1)];
          return [x, jobs.indexOf(job), rank];
        }),
      },
    ],
  };
}

/** Rows read and written per database over the range. */
export function d1Option(data: SiteMetrics): EChartsCoreOption {
  const dbs = [...new Set(data.d1.map((r) => r.db))].sort();
  const total = (db: string, pick: (r: SiteMetrics['d1'][number]) => number) =>
    sum(data.d1.filter((r) => r.db === db).map(pick));
  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 56, right: 16, top: 32, bottom: 24 },
    xAxis: { type: 'category', data: dbs },
    yAxis: { type: 'value' },
    series: [
      { name: 'rows read', type: 'bar', data: dbs.map((d) => total(d, (r) => r.rowsRead)) },
      { name: 'rows written', type: 'bar', data: dbs.map((d) => total(d, (r) => r.rowsWritten)) },
    ],
  };
}

/** Visitors and page views, with the cache hit rate on a second axis. */
export function trafficOption(data: SiteMetrics): EChartsCoreOption {
  const keys = bucketKeys(data.range);
  const requests = seriesBy(keys, data.site, (r) => r.requests);
  const cached = seriesBy(keys, data.site, (r) => r.cached);
  return timeBase(data, {
    yAxis: [
      { type: 'value' },
      { type: 'value', min: 0, max: 100, axisLabel: { formatter: '{value}%' } },
    ],
    series: [
      {
        name: 'visitors',
        type: 'line',
        showSymbol: false,
        data: seriesBy(keys, data.site, (r) => r.uniques),
      },
      {
        name: 'page views',
        type: 'line',
        showSymbol: false,
        data: seriesBy(keys, data.site, (r) => r.pageViews),
      },
      {
        name: 'cache hit %',
        type: 'line',
        yAxisIndex: 1,
        showSymbol: false,
        data: requests.map((n, i) => (n ? Math.round((cached[i] / n) * 100) : 0)),
      },
    ],
  });
}

/** Routes behind one status bar segment, busiest first. */
export function drilldown(
  data: SiteMetrics,
  t: string,
  bucket: string,
): Array<{ route: string; n: number; avgMs: number }> {
  return data.routeStatus
    .filter((r) => r.t === t && r.bucket === bucket)
    .map(({ route, n, avgMs }) => ({ route, n, avgMs }))
    .sort((a, b) => b.n - a.n);
}

/** Tiny axis-less p50 latency line for a health row (24 hourly values, oldest first). */
export function latencySparkOption(values: Array<number | null>): EChartsCoreOption {
  return {
    animation: false,
    grid: { left: 4, right: 8, top: 4, bottom: 4 },
    xAxis: { type: 'category', show: false, data: values.map((_, i) => `${24 - i}h ago`) },
    yAxis: { type: 'value', show: false, min: 0 },
    tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `${v} ms` },
    series: [{ type: 'line', showSymbol: false, data: values, lineStyle: { width: 1.5 } }],
  };
}
