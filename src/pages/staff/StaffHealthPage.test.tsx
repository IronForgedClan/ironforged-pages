/** Tests for the Web Admin health board: ordering, status words and the error state. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

type ChartProps = { label: string; option: unknown };
const charts = new Map<string, ChartProps>();
vi.mock('./charts/EChart', () => ({
  EChart: (props: ChartProps) => {
    charts.set(props.label, props);
    return <div role="img" aria-label={props.label} />;
  },
}));

import { StaffHealthPage } from './StaffHealthPage';

const board = {
  checkedAt: '2026-11-17T03:12:00.000Z',
  environment: 'staging',
  cached: false,
  rows: [
    {
      id: 'api-prod',
      group: 'api',
      env: 'prod',
      label: 'Iron Forged API',
      status: 'ok',
      version: '2.19.1',
      detail: 'databases ok',
    },
    {
      id: 'api-staging',
      group: 'api',
      env: 'staging',
      label: 'Iron Forged API',
      status: 'ok',
      version: '2.48.0',
      detail: 'databases ok',
    },
    {
      id: 'site-prod',
      group: 'site',
      env: 'prod',
      label: 'ironforged.gg',
      status: 'ok',
      version: '1.58.0',
    },
    { id: 'calendar', group: 'service', label: 'Calendar worker', status: 'ok', version: '1.0.9' },
    {
      id: 'bot',
      group: 'service',
      label: 'Iron Forged bot API',
      status: 'down',
      detail: 'http 502',
    },
    {
      id: 'outside-WOM',
      group: 'outside',
      label: 'Wise Old Man',
      status: 'degraded',
      detail: '15 calls · 3 rate-limited',
    },
  ],
};

const HOUR = 3600e3;
const cells = (statuses: string[]) =>
  statuses.map((status, i) => ({
    t: new Date(Date.UTC(2026, 11, 8, i)).toISOString().slice(0, 13),
    status,
  }));
const day = Array.from({ length: 24 }, (_, i) => (i === 3 ? 'down' : i === 10 ? 'degraded' : 'ok'));

const respond = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );

beforeEach(() => respond(200, board));
afterEach(() => vi.unstubAllGlobals());

describe('StaffHealthPage', () => {
  it('leads with what needs attention', async () => {
    render(<StaffHealthPage />);
    const summary = await screen.findByRole('status');
    expect(summary.textContent).toMatch(/2 need attention/);
    expect(summary.textContent).toMatch(/Iron Forged bot API/);
    expect(summary.textContent).toMatch(/Wise Old Man/);
  });

  it('shows each service with a status word, environment and version', async () => {
    render(<StaffHealthPage />);
    const prodApi = await screen.findByRole('listitem', { name: /Iron Forged API live/ });
    expect(within(prodApi).getByText('Up')).toBeTruthy();
    expect(within(prodApi).getByText('2.19.1')).toBeTruthy();
    const bot = screen.getByRole('listitem', { name: /Iron Forged bot API/ });
    expect(within(bot).getByText('Down')).toBeTruthy();
    expect(within(bot).getByText('http 502')).toBeTruthy();
  });

  it('says so when everything is up', async () => {
    respond(200, { ...board, rows: board.rows.filter((r) => r.status === 'ok') });
    render(<StaffHealthPage />);
    expect((await screen.findByRole('status')).textContent).toMatch(/Everything is up/);
  });

  it('does not claim everything is up when there are no services', async () => {
    respond(200, { ...board, rows: [] });
    render(<StaffHealthPage />);
    const text = (await screen.findByRole('status')).textContent;
    expect(text).toMatch(/No services reported/);
    expect(text).not.toMatch(/Everything is up/);
  });

  it('does not claim everything is up when every row is idle', async () => {
    respond(200, { ...board, rows: board.rows.map((r) => ({ ...r, status: 'idle' })) });
    render(<StaffHealthPage />);
    const text = (await screen.findByRole('status')).textContent;
    expect(text).toMatch(/Nothing running right now/);
    expect(text).not.toMatch(/Everything is up/);
  });

  it('shows the error when the board cannot load', async () => {
    respond(403, { error: 'Forbidden' });
    render(<StaffHealthPage />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Forbidden/);
  });

  it('draws a 24-cell strip per row with history, coloured in order', async () => {
    respond(200, {
      ...board,
      rows: [{ ...board.rows[0], history: cells(day), spark: Array(24).fill(40) }, board.rows[1]],
    });
    render(<StaffHealthPage />);
    const row = await screen.findByRole('listitem', { name: /Iron Forged API live/ });
    const strip = within(row).getAllByTestId('history-cell');
    expect(strip).toHaveLength(24);
    expect(strip[3].className).toMatch(/f07178/);
    expect(strip[10].className).toMatch(/e8a060/);
    expect(strip[0].className).toMatch(/3dba7a/);
    expect(strip[3].getAttribute('title')).toMatch(/Down/);
    expect(strip[3].getAttribute('title')).toMatch(/^\d\d:\d\d · Down$/);
    const dev = screen.getByRole('listitem', { name: /Iron Forged API dev/ });
    expect(within(dev).queryAllByTestId('history-cell')).toHaveLength(0);
    expect(charts.get('Iron Forged API live latency, last 24 hours')).toBeTruthy();
    expect(charts.has('Iron Forged API dev latency, last 24 hours')).toBe(false);
  });

  it('shows last run and next due for cron rows', async () => {
    const now = Date.now();
    respond(200, {
      ...board,
      rows: [
        {
          id: 'cron-forge_heat',
          group: 'service',
          label: 'Forge Heat cron',
          status: 'ok',
          lastRunAt: new Date(now - 5 * 60e3).toISOString(),
          nextDueAt: new Date(now + 55 * 60e3).toISOString(),
        },
        {
          id: 'cron-late',
          group: 'service',
          label: 'Late cron',
          status: 'degraded',
          lastRunAt: new Date(now - 2 * HOUR).toISOString(),
          nextDueAt: new Date(now - HOUR).toISOString(),
        },
      ],
    });
    render(<StaffHealthPage />);
    const ok = await screen.findByRole('listitem', { name: /Forge Heat cron/ });
    expect(ok.textContent).toContain('last run 5 min ago · next due in 55 min');
    expect(ok.textContent).toMatch(/next due in 55 min/);
    const late = screen.getByRole('listitem', { name: /Late cron/ });
    expect(late.textContent).toMatch(/due 1 h ago/);
  });

  it('renders the calendar sheet row like any other service row', async () => {
    respond(200, {
      ...board,
      rows: [
        {
          id: 'calendar-sheet',
          group: 'service',
          label: 'Calendar sheet',
          status: 'ok',
          detail: 'wrote 12 events · 5 min ago',
        },
      ],
    });
    render(<StaffHealthPage />);
    const row = await screen.findByRole('listitem', { name: /Calendar sheet/ });
    expect(row.textContent).toMatch(/wrote 12 events/);
  });

  it('shows a gated site row with its Access note', async () => {
    respond(200, {
      ...board,
      rows: [
        {
          id: 'site-staging',
          group: 'site',
          env: 'staging',
          label: 'ironforged.dev',
          status: 'ok',
          detail: 'behind Cloudflare Access',
        },
      ],
    });
    render(<StaffHealthPage />);
    const row = await screen.findByRole('listitem', { name: /ironforged\.dev/ });
    expect(row.textContent).toMatch(/behind Cloudflare Access/);
  });

  it('summarises the strip for assistive tech', async () => {
    respond(200, { ...board, rows: [{ ...board.rows[0], history: cells(day) }] });
    render(<StaffHealthPage />);
    expect(await screen.findByLabelText('Last 24 hours: 1 hour down, 1 degraded')).toBeTruthy();
    respond(200, {
      ...board,
      rows: [{ ...board.rows[0], history: cells(Array(24).fill('ok')) }],
    });
    render(<StaffHealthPage />);
    expect(await screen.findByLabelText('Last 24 hours: all up')).toBeTruthy();
  });

  it('summarises a strip of idle hours as no activity', async () => {
    respond(200, {
      ...board,
      rows: [{ ...board.rows[0], history: cells(Array(24).fill('idle')) }],
    });
    render(<StaffHealthPage />);
    expect(await screen.findByLabelText('Last 24 hours: no activity')).toBeTruthy();
  });

  it('selects an hour on click and moves with arrow keys', async () => {
    respond(200, { ...board, rows: [{ ...board.rows[0], history: cells(day) }] });
    render(<StaffHealthPage />);
    const row = await screen.findByRole('listitem', { name: /Iron Forged API live/ });
    const strip = within(row).getAllByTestId('history-cell');
    fireEvent.click(strip[3]);
    expect(within(row).getByTestId('history-readout').textContent).toMatch(/\d\d:00 · Down/);
    fireEvent.keyDown(strip[3], { key: 'ArrowRight' });
    expect(within(row).getByTestId('history-readout').textContent).toMatch(/· Up/);
    expect(strip[4].getAttribute('aria-current')).toBe('true');
    expect(strip[4].getAttribute('aria-pressed')).toBeNull();
  });

  it('lays the strip out as 3x8 on phones and one row from sm up', async () => {
    respond(200, { ...board, rows: [{ ...board.rows[0], history: cells(day) }] });
    render(<StaffHealthPage />);
    const group = (await screen.findAllByTestId('history-cell'))[0].parentElement as HTMLElement;
    expect(group.className.split(' ')).toEqual(
      expect.arrayContaining(['grid', 'grid-cols-8', 'sm:flex']),
    );
  });

  it('starts arrow navigation from the newest hour when nothing is selected', async () => {
    respond(200, { ...board, rows: [{ ...board.rows[0], history: cells(day) }] });
    render(<StaffHealthPage />);
    const strip = await screen.findAllByTestId('history-cell');
    fireEvent.keyDown(strip[23], { key: 'ArrowLeft' });
    expect(strip[22].getAttribute('aria-current')).toBe('true');
  });

  it('notes version drift only when staging is ahead', async () => {
    respond(200, { ...board, drift: { prod: '2.4.0', staging: '2.5.0', stagingAhead: true } });
    const { unmount } = render(<StaffHealthPage />);
    expect(
      (await screen.findByText(/Staging is ahead: 2\.5\.0 vs 2\.4\.0/)).textContent,
    ).toBeTruthy();
    unmount();
    respond(200, { ...board, drift: { prod: '2.5.0', staging: '2.5.0', stagingAhead: false } });
    render(<StaffHealthPage />);
    await screen.findByRole('status');
    expect(screen.queryByText(/Staging is ahead/)).toBeNull();
  });
});
