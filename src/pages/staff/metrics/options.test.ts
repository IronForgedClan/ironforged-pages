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
    d.worker = [{ t: day, requests: cur, errors: 0, subrequests: 0, cpuP50: 0, cpuP99: 0 }];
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

describe('options', () => {
  it('statusOption counts only the filtered route', () => {
    const total = (o: EChartsCoreOption) =>
      series(o).reduce((s, x) => s + (x.data as number[]).reduce((a, b) => a + b, 0), 0);
    expect(total(statusOption(withData(), {}))).toBe(17);
    expect(total(statusOption(withData(), { route: '/b' }))).toBe(7);
  });

  it('latency filtered by route is one avg line', () => {
    const s = series(latencyOption(withData(), { route: '/b' }));
    expect(s).toHaveLength(1);
    expect((s[0].data as number[]).slice(-1)[0]).toBe(46);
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
    expect(JSON.stringify(all)).not.toMatch(/NaN|null|Infinity/);
  });
});
