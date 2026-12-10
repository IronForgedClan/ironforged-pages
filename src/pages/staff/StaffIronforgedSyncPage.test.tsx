/**
 * Tests for the Iron Forged sync page's mirror job panel: the staging notice and the stats summary.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StaffIronforgedSyncPage } from '@/pages/staff/StaffIronforgedSyncPage';

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const jobs = {
  members: {
    last_ok_at: ago(5 * 60e3),
    last_run_at: ago(5 * 60e3),
    stats_json: JSON.stringify({ upserted: 495, offset: 0, complete: true }),
  },
  scores: {
    last_ok_at: ago(3 * 3600e3),
    last_run_at: ago(3 * 3600e3),
    stats_json: JSON.stringify({ synced: 20, failed: 0, candidates: 20 }),
  },
};

/** Serves one sync-status body to the page. */
function mockStatus(extra: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ success: true, configured: true, jobs, ...extra }), {
          status: 200,
        }),
    ),
  );
}
afterEach(() => vi.restoreAllMocks());

describe('StaffIronforgedSyncPage job panel', () => {
  it('summarises each job from stats_json and keeps the absolute time in the title', async () => {
    mockStatus({ cronsEnabled: true });
    render(<StaffIronforgedSyncPage />);
    expect(await screen.findByText('495 members')).toBeInTheDocument();
    expect(screen.getByText('20 synced, 0 failed')).toBeInTheDocument();
    const rel = screen.getAllByText('5m ago')[0];
    expect(rel.getAttribute('title')).toMatch(/\d/);
    expect(screen.queryByText(/Staging runs no mirror cron/)).toBeNull();
  });

  it("on staging explains the missing cron and reports prod's mirror", async () => {
    mockStatus({
      cronsEnabled: false,
      prodMirror: { status: 'ok', newest_synced_at: ago(20 * 60e3) },
    });
    render(<StaffIronforgedSyncPage />);
    expect(
      await screen.findByText(
        "Staging runs no mirror cron, so these jobs never run here. Prod's mirror: ok, newest score synced 20m ago.",
      ),
    ).toBeInTheDocument();
  });

  it('says prod is unavailable when the API could not read it', async () => {
    mockStatus({ cronsEnabled: false, prodMirror: null });
    render(<StaffIronforgedSyncPage />);
    expect(await screen.findByText(/Prod's mirror: unavailable\./)).toBeInTheDocument();
  });
});
