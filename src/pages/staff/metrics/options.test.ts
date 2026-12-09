import { describe, expect, it } from 'vitest';
import type { EChartsCoreOption } from 'echarts/core';
import { bucketKeys, type SiteMetrics } from './metricsData';
import {
  cronHeatmapOption,
  d1Option,
  drilldown,
  kpis,
  latencyOption,
  routesOption,
  sankeyOption,
  statusOption,
  budgetOption,
  trafficOption,
} from './options';

const empty = (): SiteMetrics => ({
  generatedAt: '2026-12-08T00:00:00Z',
  range: '7d',
  target: 'staging',
  bucket: 'day',
  script: 's',
  zone: 'z',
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
  previous: { requests: 0, errors: 0, p99: 0, visitors: 0, pageViews: 0, external: 0, limited: 0 },
  errors: {},
});

const day = bucketKeys('7d').slice(-1)[0] as string;

const withData = (): SiteMetrics => ({
  ...empty(),
  budgets: { WOM: 100 },
  routeStatus: [
    { t: day, route: '/a', bucket: '2xx', n: 10, avgMs: 20 },
    { t: day, route: '/b', bucket: '2xx', n: 5, avgMs: 40 },
    { t: day, route: '/b', bucket: '5xx', n: 2, avgMs: 60 },
  ],
  externalFeatures: [
    { service: 'WOM', feature: 'a', n: 4, avgMs: 1, limited: 1 },
    { service: 'WOM', feature: 'b', n: 6, avgMs: 1, limited: 0 },
  ],
  cronTimeline: [
    { t: day, job: 'j', outcome: 'ran', n: 3 },
    { t: day, job: 'j', outcome: 'error', n: 1 },
  ],
});

const series = (o: EChartsCoreOption) => o.series as Array<Record<string, unknown>>;

describe('kpis', () => {
  const change = (cur: number, prev: number) => {
    const d = empty();
    d.requests = [{ t: day, bucket: '2xx', n: cur }];
    d.previous.requests = prev;
    return kpis(d).find((k) => k.key === 'requests')?.change;
  };
  it('formats change text', () => {
    expect(change(100, 80)).toBe('+25%');
    expect(change(80, 100)).toBe('-20%');
    expect(change(0, 0)).toBe('—');
    expect(change(5, 0)).toBe('new');
  });
});

describe('bucketKeys', () => {
  it('includes the partial oldest bucket (N+1) so totals cover the whole API window', () => {
    expect(bucketKeys('24h')).toHaveLength(25);
    expect(bucketKeys('7d')).toHaveLength(8);
    expect(bucketKeys('30d')).toHaveLength(31);
  });

  it('counts rows in the oldest partial bucket toward the KPI total', () => {
    const d = empty();
    // The API window is NOW() - 7 days, so its oldest (partial) day is 7 days back.
    const oldest = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    d.requests = [{ t: oldest, bucket: '2xx', n: 40 }];
    expect(kpis(d).find((x) => x.key === 'requests')?.value).toBe('40');
  });
});

describe('kpis sources', () => {
  it('uses the untruncated requests series, not routeStatus, for totals', () => {
    const d = withData(); // routeStatus is truncated: 17 requests, 2 errors
    d.requests = [
      { t: day, bucket: '2xx', n: 98 },
      { t: day, bucket: '5xx', n: 2 },
    ];
    d.previous.requests = 100;
    d.previous.errors = 1;
    const k = kpis(d);
    expect(k.find((x) => x.key === 'requests')?.value).toBe('100');
    expect(k.find((x) => x.key === 'requests')?.change).toBe('0%');
    expect(k.find((x) => x.key === 'errorRate')?.change).toBe('+100%');
  });

  it('compares requests and 5xx errors with previous', () => {
    const d = withData();
    d.requests = [
      { t: day, bucket: '2xx', n: 15 },
      { t: day, bucket: '5xx', n: 2 },
    ];
    // current: 17 requests, 2 errors; previous 17 requests, 1 error
    d.previous.requests = 17;
    d.previous.errors = 1;
    const k = kpis(d);
    expect(k.find((x) => x.key === 'requests')?.change).toBe('0%');
    expect(k.find((x) => x.key === 'errorRate')?.change).toBe('+100%');
  });

  it('p99 uses p99Window, else shows no change', () => {
    const d = withData();
    d.latency = [{ t: day, p50: 1, p99: 300 }];
    d.previous.p99 = 100;
    expect(kpis(d).find((x) => x.key === 'p99')?.change).toBe('—');
    expect(kpis(d).find((x) => x.key === 'p99')?.value).toContain('300');
    d.p99Window = 0; // the API sends 0 for an empty or failed window
    expect(kpis(d).find((x) => x.key === 'p99')?.change).toBe('—');
    expect(kpis(d).find((x) => x.key === 'p99')?.value).toContain('300');
    d.p99Window = 200;
    const p = kpis(d).find((x) => x.key === 'p99');
    expect(p?.value).toContain('200');
    expect(p?.change).toBe('+100%');
  });
});

describe('budget and traffic', () => {
  const ext = (): SiteMetrics => ({
    ...withData(),
    external: [
      { t: day, service: 'WOM', bucket: '2xx', n: 7 },
      { t: day, service: 'Google', bucket: '2xx', n: 3 },
    ],
    budgets: { WOM: 240, Google: 50 },
  });
  const mark = (s: Record<string, unknown>) =>
    (s.markLine as { data: Array<{ yAxis: number }> }).data[0].yAxis;

  it('draws the budget markLine, /24 when hourly, and honours the service filter', () => {
    const daily = series(budgetOption(ext(), {}));
    expect(daily.map((s) => s.name)).toEqual(['Google', 'WOM']);
    expect(mark(daily[1])).toBe(240);
    const hourly = series(budgetOption({ ...ext(), bucket: 'hour' }, { service: 'WOM' }));
    expect(hourly).toHaveLength(1);
    expect(mark(hourly[0])).toBe(10);
  });

  it('traffic has visitors, page views and cache hit %', () => {
    const d = withData();
    d.site = [{ t: day, requests: 10, pageViews: 6, cached: 5, threats: 0, uniques: 4 }];
    const s = series(trafficOption(d));
    expect(s.map((x) => x.name)).toEqual(['visitors', 'page views', 'cache hit %']);
    expect((s[2].data as number[]).slice(-1)[0]).toBe(50);
  });
});

describe('options', () => {
  it('statusOption counts only the filtered route', () => {
    const total = (o: EChartsCoreOption) =>
      series(o)
        .filter((x) => x.type === 'bar')
        .reduce((s, x) => s + (x.data as number[]).reduce((a, b) => a + b, 0), 0);
    expect(total(statusOption(withData(), {}))).toBe(17);
    expect(total(statusOption(withData(), { route: '/b' }))).toBe(7);
  });

  it('latency filtered by route is one avg line', () => {
    const s = series(latencyOption(withData(), { route: '/b' }));
    expect(s).toHaveLength(1);
    expect((s[0].data as number[]).slice(-1)[0]).toBe(46);
  });

  it('status has a 5xx error-rate line on the second axis', () => {
    const line = series(statusOption(withData(), {})).find((x) => x.name === 'Error rate');
    expect(line?.type).toBe('line');
    expect(line?.yAxisIndex).toBe(1);
    // 2 of 17 requests are 5xx on the last day
    expect((line?.data as number[]).slice(-1)[0]).toBeCloseTo(11.8, 1);
    const b = series(statusOption(withData(), { route: '/b' })).find(
      (x) => x.name === 'Error rate',
    );
    expect((b?.data as number[]).slice(-1)[0]).toBeCloseTo(28.6, 1);
  });

  it('latency draws a p50-p99 band and a 1 s threshold', () => {
    const d = { ...withData(), latency: [{ t: day, p50: 100, p99: 400 }] };
    const s = series(latencyOption(d, {}));
    const band = s.find((x) => x.name === 'p50-p99 band');
    expect((band?.data as number[]).slice(-1)[0]).toBe(300);
    expect(band?.stack).toBeDefined();
    expect(s.find((x) => x.stack === band?.stack && x !== band)?.data).toEqual(
      s.find((x) => x.name === 'p50 ms')?.data as number[],
    );
    expect(JSON.stringify(s)).toContain('"yAxis":1000');
    expect(JSON.stringify(s)).toContain('1 s');
  });

  it('latency leaves hours with no samples null, not 0 ms', () => {
    const d = { ...withData(), latency: [{ t: day, p50: 100, p99: 400 }] };
    const p50 = series(latencyOption(d, {})).find((x) => x.name === 'p50 ms')?.data as unknown[];
    expect(p50[0]).toBeNull();
    expect(p50.slice(-1)[0]).toBe(100);
    const route = series(latencyOption(d, { route: '/zzz' }))[0].data as unknown[];
    expect(route.every((v) => v === null)).toBe(true);
  });

  it('hides the p50-p99 band from the tooltip', () => {
    const band = series(latencyOption(withData(), {})).find((x) => x.name === 'p50-p99 band');
    expect(band?.tooltip).toEqual({ show: false });
  });

  it('sankey has one link per feature and service', () => {
    const s = series(sankeyOption(withData(), {}))[0];
    const links = s.links as Array<{ source: string; target: string; value: number }>;
    expect(links.map((l) => l.value)).toEqual([4, 6]);
    expect(new Set(links.map((l) => l.target)).size).toBe(1);
  });

  it('cron heatmap picks the worst outcome', () => {
    const s = series(cronHeatmapOption(withData()))[0];
    const cells = s.data as number[][];
    expect(cells).toHaveLength(1);
    expect(cells[0][2]).toBe(2);
  });

  it('drilldown totals match the status bar', () => {
    const rows = drilldown(withData(), day, '2xx');
    expect(rows.map((r) => r.route)).toEqual(['/a', '/b']);
    const bar = series(statusOption(withData(), {})).find((x) => x.name === '2xx');
    expect(rows.reduce((s, r) => s + r.n, 0)).toBe((bar?.data as number[]).slice(-1)[0]);
  });

  it('empty data produces no NaN', () => {
    const d = empty();
    const all = [
      statusOption(d, {}),
      latencyOption(d, {}),
      latencyOption(d, { route: '/x' }),
      routesOption(d),
      budgetOption(d, {}),
      sankeyOption(d, {}),
      cronHeatmapOption(d),
      d1Option(d),
      trafficOption(d),
      kpis(d),
    ];
    expect(JSON.stringify(all)).not.toMatch(/NaN|Infinity/);
  });
});
