/** Tests for the Web Admin health board: ordering, status words and the error state. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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

  it('shows the error when the board cannot load', async () => {
    respond(403, { error: 'Forbidden' });
    render(<StaffHealthPage />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Forbidden/);
  });
});
