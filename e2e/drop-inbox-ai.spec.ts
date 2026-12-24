/**
 * Drop inbox AI suggestions at phone and desktop width, with the API mocked: no login, no network.
 *
 * Asserts the page never scrolls sideways and the suggestion controls are at least 44px tall.
 * Screenshots go to SHOTS_DIR when set, so a reviewer can look at them.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;

const row = (n: number, patch: Record<string, unknown>) => ({
  id: `d${n}`,
  rsn: `Player ${n}`,
  clan: 'Iron Forged',
  boss: 'Lunar Chests',
  item: 'Eclipse moon helm',
  item_id: 1,
  item_name: 'Eclipse moon helm',
  date: '2026-12-10',
  time: '10:00',
  event_passphrase: '',
  notes: '',
  data: null,
  screenshot_url: null,
  screenshot_available: false,
  client: 'plugin',
  source: 'plugin',
  submitted_by: '1',
  reviewed_status: 'pending',
  reviewed_by: null,
  reviewed_at: null,
  review_note: '',
  created_at: '2026-12-10T09:00:00.000Z',
  ai_verdict: null,
  ai_reason: null,
  ai_seen: null,
  ai_model: null,
  ai_checked_at: null,
  ai_error: null,
  ...patch,
});
const items = [
  row(1, {
    ai_verdict: 'likely_valid',
    ai_reason: 'Chat shows the drop message and the RSN matches.',
    ai_seen: 'Game chat: "Player 1 received a drop: Eclipse moon helm"',
  }),
  row(2, {
    ai_verdict: 'likely_invalid',
    ai_reason: 'The image is only a render of the Lunar Chest object, with no drop message.',
    ai_seen: 'A stone chest. No text, no item and no RSN are visible.',
  }),
  row(3, { ai_verdict: 'unsure', ai_reason: 'Text is too small to read.', ai_seen: 'Blurry chat' }),
  row(4, { ai_error: 'model timeout' }),
  row(5, {}),
];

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
  await page.route(/\/api-proxy\/clan\/drop-inbox\?/, (r) =>
    r.fulfill({ json: { items, total: items.length, limit: 60, offset: 0 } }),
  );
}

// Tall viewports: the app scrolls inside its shell, so a full-page capture would be clipped.
for (const [label, viewport] of [
  ['390', { width: 390, height: 2600 }],
  ['1280', { width: 1280, height: 1500 }],
] as const) {
  test(`drop inbox suggestions fit at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/staff/seasonal/drop-inbox');
    await expect(page.getByText('Couldn’t verify').first()).toBeVisible();
    await expect(page.getByText('Check failed').first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const again = page.getByRole('button', { name: 'Check again' }).first();
    expect((await again.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (SHOTS_DIR)
      await page.screenshot({ path: `${SHOTS_DIR}/inbox-ai-${label}.png`, fullPage: true });
  });
}
