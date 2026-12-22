/**
 * Seasonal Teams page at phone and desktop width, with the API mocked.
 *
 * Asserts the page doesn't scroll sideways. Screenshots go to SHOTS_DIR when set.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
const teams = Array.from({ length: 8 }, (_, i) => ({
  slot: i + 1,
  name: i === 0 ? 'The Exceptionally Long Team Name Of Forge' : i % 3 ? `Team ${i + 1}` : null,
  color: ['#e24f12', '#3fa34d', '#3a7bd5', null][i % 4],
  members: Array.from({ length: 5 }, (_, j) => (j === 0 ? 'Averyveryverylong' : `Player ${i}${j}`)),
}));

async function mockApi(page: Page, yourSlot: number | null) {
  await page.route('**/auth-proxy/**', (r) => r.abort());
  await page.route('**/api-proxy/**', (r) => r.fulfill({ status: 404, body: '{}' }));
  await page.route('**/auth-proxy/auth/me', (r) =>
    r.fulfill({
      json: {
        authenticated: true,
        user: { id: '1', username: 'tester', global_name: 'Tester', rsn: 'Averyveryverylong' },
        roles: ['super_admin'],
        permissions: [],
        is_super_admin: true,
      },
    }),
  );
  await page.route('**/clan/seasonal-event/delve/teams', (r) =>
    r.fulfill({ json: { teams, your_slot: yourSlot } }),
  );
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [label, viewport, yourSlot] of [
  ['390', { width: 390, height: 844 }, 1],
  ['1280', { width: 1280, height: 800 }, 1],
  ['390-no-team', { width: 390, height: 844 }, null],
  ['1280-no-team', { width: 1280, height: 800 }, null],
] as const) {
  test(`seasonal teams fits at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, yourSlot);
    await page.goto('/seasonal-teams');
    await expect(
      page.getByRole('heading', { name: 'The Exceptionally Long Team Name Of Forge' }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Your team' })).toHaveCount(yourSlot ? 1 : 0);
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR)
      await page.screenshot({ path: `${SHOTS_DIR}/teams-${label}.png`, fullPage: true });
  });
}
