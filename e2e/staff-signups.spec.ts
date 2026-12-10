/**
 * Staff sign-ups page and the IF sync page at phone and desktop width, with the API mocked.
 *
 * Asserts neither page scrolls sideways. Screenshots go to SHOTS_DIR when set.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const signup = (i: number, over = {}) => ({
  rsn: `Player ${i}`,
  discord_id: `d${i}`,
  rank: ['Gold', 'Iron', 'Mithril', null][i % 4],
  joined_date: '2025-01-01',
  join_date_unknown: false,
  ingots: i % 3 === 0 ? null : i % 3 === 1 ? 60000 : 1200,
  ingots_synced_at: i % 3 === 0 ? null : ago(600e3),
  can_pay: i % 3 === 1,
  roster_problem: i === 5 ? 'not_on_roster' : null,
  group_id: i < 4 ? 'g1' : null,
  group_state: i === 1 ? 'leader' : i < 4 ? 'accepted' : null,
  signed_up_at: ago(1e6),
  ...over,
});
const report = {
  event: { id: 'e1', name: 'Delve Bingo' },
  cost: 50000,
  signups: Array.from({ length: 9 }, (_, i) => signup(i + 1)),
  groups: [
    {
      id: 'g1',
      leader_rsn: 'Player 1',
      members: [
        { rsn: 'Player 1', state: 'leader' },
        { rsn: 'Player 2', state: 'accepted' },
        { rsn: 'Player 3', state: 'pending' },
      ],
    },
  ],
};
const syncStatus = {
  success: true,
  configured: true,
  label: 'dev',
  baseUrl: 'https://if.example',
  memberCount: 495,
  cronsEnabled: false,
  prodMirror: { status: 'ok', newest_synced_at: ago(20 * 60e3) },
  jobs: {
    members: {
      last_ok_at: ago(5 * 3600e3),
      last_run_at: ago(5 * 3600e3),
      stats_json: JSON.stringify({ upserted: 495 }),
    },
    scores: {
      last_ok_at: ago(26 * 3600e3),
      last_run_at: ago(2 * 3600e3),
      last_error: 'rate limited by upstream while fetching a long batch of members',
      stats_json: JSON.stringify({ synced: 20, failed: 0 }),
    },
  },
};

async function mockApi(page: Page) {
  await page.route('**/auth-proxy/**', (r) => r.abort());
  await page.route('**/api-proxy/**', (r) => r.fulfill({ status: 404, body: '{}' }));
  await page.route('**/auth-proxy/auth/me', (r) =>
    r.fulfill({
      json: {
        authenticated: true,
        user: { id: '1', username: 'tester', global_name: 'Tester' },
        roles: ['super_admin'],
        permissions: [],
        is_super_admin: true,
      },
    }),
  );
  await page.route('**/clan/seasonal-event/signups/report', (r) => r.fulfill({ json: report }));
  await page.route('**/auth/admin/ironforged/sync-status', (r) => r.fulfill({ json: syncStatus }));
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [label, viewport] of [
  ['390', { width: 390, height: 844 }],
  ['1280', { width: 1280, height: 800 }],
] as const) {
  test(`staff sign-ups fits at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/staff/seasonal/signups');
    await expect(page.getByText('3 of 9 can pay')).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) {
      // The staff shell scrolls inside the viewport, so grow it to capture everything.
      await page.setViewportSize({ ...viewport, height: 2600 });
      await page.screenshot({ path: `${SHOTS_DIR}/signups-${label}.png`, fullPage: true });
    }
  });

  test(`IF sync fits at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/staff/discord/if-sync');
    await expect(page.getByText(/Staging runs no mirror cron/)).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) {
      // The staff shell scrolls inside the viewport, so grow it to capture everything.
      await page.setViewportSize({ ...viewport, height: 2600 });
      await page.screenshot({ path: `${SHOTS_DIR}/sync-${label}.png`, fullPage: true });
    }
  });
}
