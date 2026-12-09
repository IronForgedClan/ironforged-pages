/** Shapes and helpers for GET /admin/devops/metrics, used by the Web Admin metrics page. */

export type MetricsRange = '24h' | '7d' | '30d';
export type MetricsTarget = 'prod' | 'staging';

export type SiteMetrics = {
  generatedAt: string;
  range: MetricsRange;
  target: MetricsTarget;
  bucket: 'hour' | 'day';
  script: string;
  zone: string;
  cached?: boolean;
  /** Whole-window p99 ms for `range`, comparable with `previous.p99`. */
  p99Window?: number;
  budgets: Record<string, number>;
  site: Array<{
    t: string;
    requests: number;
    pageViews: number;
    cached: number;
    threats: number;
    uniques: number;
  }>;
  worker: Array<{
    t: string;
    requests: number;
    errors: number;
    subrequests: number;
    cpuP50: number;
    cpuP99: number;
  }>;
  d1: Array<{
    t: string;
    db: string;
    reads: number;
    writes: number;
    rowsRead: number;
    rowsWritten: number;
  }>;
  external: Array<{ t: string; service: string; bucket: string; n: number }>;
  externalFeatures: Array<{
    service: string;
    feature: string;
    n: number;
    avgMs: number;
    limited: number;
  }>;
  requests: Array<{ t: string; bucket: string; n: number }>;
  latency: Array<{ t: string; p50: number; p99: number }>;
  routes: Array<{ route: string; n: number; avgMs: number }>;
  crons: Array<{ job: string; outcome: string; n: number; avgMs: number }>;
  routeStatus: Array<{ t: string; route: string; bucket: string; n: number; avgMs: number }>;
  cronTimeline: Array<{ t: string; job: string; outcome: string; n: number }>;
  /** Totals for the period just before `range`, for the KPI change text. */
  previous: {
    requests: number;
    errors: number;
    p99: number;
    visitors: number;
    pageViews: number;
    external: number;
    limited: number;
  };
  errors: Record<string, string>;
};

/**
 * Every bucket key in the range, oldest first, matching the API's keys
 * (`YYYY-MM-DDTHH` hourly, `YYYY-MM-DD` daily, UTC), so gaps draw as zero. The API window is
 * `NOW() - range`, so it starts inside a bucket: N+1 keys, the oldest one partial.
 */
export function bucketKeys(range: MetricsRange, now = new Date()): string[] {
  if (range === '24h') {
    const keys: string[] = [];
    const start = new Date(now.getTime() - 24 * 3600e3);
    for (let i = 0; i < 25; i += 1) {
      keys.push(new Date(start.getTime() + i * 3600e3).toISOString().slice(0, 13));
    }
    return keys;
  }
  const days = range === '7d' ? 7 : 30;
  const keys: string[] = [];
  for (let i = days; i >= 0; i -= 1) {
    keys.push(new Date(now.getTime() - i * 864e5).toISOString().slice(0, 10));
  }
  return keys;
}

/** Short axis label for a bucket key, in the viewer's time zone for hours. */
export function bucketLabel(key: string): string {
  if (key.length === 13) {
    const d = new Date(`${key}:00:00Z`);
    return d.toLocaleTimeString([], { hour: 'numeric' });
  }
  const d = new Date(`${key}T00:00:00Z`);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Sum `pick(row)` per bucket key over `keys`. */
export function seriesBy<T extends { t: string }>(
  keys: string[],
  rows: T[],
  pick: (row: T) => number,
): number[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.t, (totals.get(row.t) ?? 0) + pick(row));
  return keys.map((key) => totals.get(key) ?? 0);
}

export const whole = new Intl.NumberFormat();

/** Colours per outbound service, stable across charts. */
export const SERVICE_COLORS: Record<string, string> = {
  WOM: '#e8a060',
  'Iron Forged': '#e24f12',
  Google: '#3dba7a',
  RuneProfile: '#c792ea',
  Discord: '#82aaff',
  'OSRS Wiki': '#ffcb6b',
  GitHub: '#b9a89a',
  Cloudflare: '#f78c6c',
};

export function serviceColor(service: string): string {
  return SERVICE_COLORS[service] ?? '#7d6c60';
}

/** What the page needs from a payload; an older API or `{configured:false}` fills in from this. */
export function emptyMetrics(range: MetricsRange, target: MetricsTarget): SiteMetrics {
  return {
    generatedAt: new Date(0).toISOString(),
    range,
    target,
    bucket: range === '24h' ? 'hour' : 'day',
    script: '',
    zone: '',
    budgets: {},
    site: [],
    worker: [],
    d1: [],
    external: [],
    externalFeatures: [],
    requests: [],
    latency: [],
    routes: [],
    crons: [],
    routeStatus: [],
    cronTimeline: [],
    previous: {
      requests: 0,
      errors: 0,
      p99: 0,
      visitors: 0,
      pageViews: 0,
      external: 0,
      limited: 0,
    },
    errors: {},
  };
}
