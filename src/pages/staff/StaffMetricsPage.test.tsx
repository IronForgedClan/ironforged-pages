/** Metrics page: KPI strip, status drill-down, route filter chip and per-panel errors (EChart mocked). */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bucketKeys, type SiteMetrics } from './metrics/metricsData';

type Props = { label: string; onClick?: (p: unknown) => void };
const charts = new Map<string, Props>();
vi.mock('./charts/EChart', () => ({
  EChart: (props: Props) => {
    charts.set(props.label, props);
    return <div role="img" aria-label={props.label} />;
  },
}));

import { StaffMetricsPage } from './StaffMetricsPage';

const day = bucketKeys('7d').slice(-1)[0] as string;
const base: SiteMetrics = {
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
  requests: [{ t: day, bucket: '2xx', n: 100 }],
  latency: [],
  routes: [
    { route: '/a', n: 10, avgMs: 20 },
    { route: '/b', n: 7, avgMs: 40 },
  ],
  crons: [],
  routeStatus: [
    { t: day, route: '/a', bucket: '5xx', n: 3, avgMs: 20 },
    { t: day, route: '/b', bucket: '5xx', n: 1, avgMs: 60 },
  ],
  cronTimeline: [],
  previous: { requests: 50, errors: 0, p99: 0, visitors: 0, pageViews: 0, external: 0, limited: 0 },
  errors: {},
};

const mockFetch = (body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => body })),
  );

beforeEach(() => charts.clear());
afterEach(() => vi.unstubAllGlobals());

describe('StaffMetricsPage', () => {
  it('renders KPI tiles with their change text', async () => {
    mockFetch(base);
    render(<StaffMetricsPage />);
    const change = await screen.findByText('+100%');
    expect(within(change.closest('div') as HTMLElement).getByText('Requests')).toBeTruthy();
  });

  it('renders a 1.17-shaped payload that lacks the newer fields', async () => {
    const old: Partial<SiteMetrics> = { ...base };
    delete old.routeStatus;
    delete old.cronTimeline;
    delete old.previous;
    mockFetch(old);
    render(<StaffMetricsPage />);
    expect(await screen.findByLabelText('API responses by status')).toBeTruthy();
  });

  it('renders when the API answers {configured:false}', async () => {
    mockFetch({ configured: false });
    render(<StaffMetricsPage />);
    expect(await screen.findByLabelText('API responses by status')).toBeTruthy();
  });

  it('opens the drill-down for a clicked status bar and closes it', async () => {
    mockFetch(base);
    render(<StaffMetricsPage />);
    await screen.findByLabelText('API responses by status');
    act(() =>
      charts.get('API responses by status')!.onClick!({
        name: day,
        seriesName: '5xx',
        seriesType: 'bar',
      }),
    );
    const panel = screen.getByRole('region', { name: /5xx/ });
    expect(within(panel).getByText('/a')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: /close/i }));
    expect(screen.queryByRole('region', { name: /5xx/ })).toBeNull();
  });

  it('sets and clears a route filter chip', async () => {
    mockFetch(base);
    render(<StaffMetricsPage />);
    await screen.findByLabelText('Busiest routes');
    act(() => charts.get('Busiest routes')!.onClick!({ name: '/b' }));
    const chip = screen.getByText('Route /b').closest('span') as HTMLElement;
    fireEvent.click(within(chip).getByRole('button', { name: /remove/i }));
    expect(screen.queryByText('Route /b')).toBeNull();
  });

  it('shows a panel error while other panels render', async () => {
    mockFetch({ ...base, errors: { routeStatus: 'status query failed' } });
    render(<StaffMetricsPage />);
    expect(await screen.findByText('status query failed')).toBeTruthy();
    expect(screen.getByLabelText('Busiest routes')).toBeTruthy();
  });

  it.each(['requests', 'crons', 'worker', 'previous'])('surfaces errors.%s', async (key) => {
    mockFetch({ ...base, errors: { [key]: `${key} failed` } });
    render(<StaffMetricsPage />);
    expect(await screen.findByText(new RegExp(`${key} failed`))).toBeTruthy();
  });

  it('ignores clicks on the error-rate line', async () => {
    mockFetch(base);
    render(<StaffMetricsPage />);
    await screen.findByLabelText('API responses by status');
    act(() =>
      charts.get('API responses by status')!.onClick!({
        name: day,
        seriesName: 'Error rate',
        seriesType: 'line',
      }),
    );
    expect(screen.queryByRole('region', { name: /Error rate/ })).toBeNull();
  });

  it('closes the drill-down when the range changes', async () => {
    mockFetch(base);
    render(<StaffMetricsPage />);
    await screen.findByLabelText('API responses by status');
    act(() =>
      charts.get('API responses by status')!.onClick!({
        name: day,
        seriesName: '5xx',
        seriesType: 'bar',
      }),
    );
    expect(screen.getByRole('region', { name: /5xx/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '24h' }));
    await vi.waitFor(() => expect(screen.queryByRole('region', { name: /5xx/ })).toBeNull());
  });
});
