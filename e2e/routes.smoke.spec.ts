/**
 * Smoke: every public view paints a real document shell (no blank crash).
 * Authenticated / staff routes should redirect or show auth UI when logged out.
 */
import { expect, test } from '@playwright/test';
const PUBLIC_VIEWS: { path: string; expectText: RegExp }[] = [
  { path: '/', expectText: /iron.?forged|events|welcome|home/i },
];

/**
 * Paths that used to be pages and are now kept only so posted links resolve.
 * The clan feed, the competitions panel and the calendar all live on the
 * homepage, so each of these lands there.
 */
const REDIRECT_HOME: string[] = ['/events', '/news', '/botw-sotw'];

const AUTH_GATED: string[] = [
  '/suggestions',
  '/profile',
  // Seasonal is scope-gated even in the offseason: under admiral visibility scope it must
  // be unreachable by URL, so logged-out visitors get redirected rather than the notice.
  '/seasonal-event',
  '/staff',
  '/staff/users',
  '/staff/leadership',
  '/staff/events/attendance',
  '/staff/seasonal/config',
  '/staff/web-admin',
];

test.describe('public views', () => {
  for (const view of PUBLIC_VIEWS) {
    test(`${view.path} renders without crashing`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(String(err)));

      const response = await page.goto(view.path, { waitUntil: 'domcontentloaded' });
      expect(response?.ok() || response?.status() === 304).toBeTruthy();
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('body')).toContainText(view.expectText, { timeout: 15_000 });
      expect(errors, `pageerror on ${view.path}: ${errors.join('; ')}`).toEqual([]);
    });
  }
});

test.describe('retired pages redirect home', () => {
  for (const path of REDIRECT_HOME) {
    test(`${path} lands on the homepage`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(String(err)));

      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
      await expect(page.locator('body')).toContainText(/iron.?forged/i, { timeout: 15_000 });
      expect(errors, `pageerror on ${path}: ${errors.join('; ')}`).toEqual([]);
    });
  }
});

test.describe('auth/staff views when logged out', () => {
  for (const path of AUTH_GATED) {
    test(`${path} does not white-screen`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(String(err)));

      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
      // Unauthenticated users are redirected home or see an auth shell — never an empty body.
      const text = (await page.locator('body').innerText()).trim();
      expect(text.length).toBeGreaterThan(20);
      expect(errors, `pageerror on ${path}: ${errors.join('; ')}`).toEqual([]);
    });
  }
});
