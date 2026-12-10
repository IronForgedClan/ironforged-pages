/**
 * Ingot shortfall popup at phone and desktop width, with auth and the seasonal API mocked.
 * Asserts it appears once per session, never scrolls sideways and closes with Got it.
 * Screenshots go to SHOTS_DIR when set.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
let signupAsks = 0;

async function mockApi(page: Page) {
  signupAsks = 0;
  await page.route('**/auth-proxy/**', (r) => r.abort());
  await page.route('**/api-proxy/**', (r) => r.fulfill({ status: 404, body: '{}' }));
  await page.route('**/auth-proxy/auth/me', (r) =>
    r.fulfill({
      json: {
        authenticated: true,
        user: { id: '1', username: 'tester', global_name: 'Tester' },
        roles: [],
        permissions: [],
      },
    }),
  );
  await page.route('**/clan/seasonal-event/visibility', (r) =>
    r.fulfill({ json: { visibility_scope: 'everyone', event_type: 'delve', signups: true } }),
  );
  await page.route('**/clan/seasonal-event/signups/me', (r) => {
    signupAsks += 1;
    return r.fulfill({
      json: {
        window: 'open',
        event: {
          name: 'Delve Bingo',
          starts_at: '2026-12-28T00:00:00Z',
          signups_open_at: '2026-12-01T00:00:00Z',
          signups_close_at: '2026-12-27T18:00:00Z',
          cost: 50000,
        },
        status: {
          eligible: true,
          signed_up_at: '2026-12-02T10:00:00Z',
          ingots: 12400,
          ingots_synced_at: null,
          cost: 50000,
          group: null,
          invites: [],
        },
      },
    });
  });
}

for (const [label, viewport] of [
  ['390', { width: 390, height: 844 }],
  ['1280', { width: 1280, height: 800 }],
] as const) {
  test(`ingot popup at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/');
    const dialog = page.getByRole('dialog', { name: 'Not enough ingots yet' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('37,600');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const got = await page.getByRole('button', { name: 'Got it' }).boundingBox();
    expect(got!.height).toBeGreaterThanOrEqual(44);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/ingot-popup-${label}.png` });
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(dialog).toBeHidden();
    // Same session, new page load: no second popup and no second request.
    await page.reload();
    await page.waitForTimeout(500);
    await expect(dialog).toBeHidden();
    expect(signupAsks).toBe(1);
  });
}
