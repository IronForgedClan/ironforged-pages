/**
 * API clients page at phone and desktop width, with the API mocked: no login, no network.
 *
 * Asserts the page, the edit sheet and the new-key box never scroll sideways. Screenshots go
 * to SHOTS_DIR when set, so a reviewer can look at them.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

const base = {
  scopes: ['events:read', 'metrics:read', 'attendance:read', 'applicants:read'],
  created_at: '2026-12-01T10:00:00.000Z',
  created_by: '1',
  last_used_at: '2026-12-08T09:00:00.000Z',
  revoked_at: null,
  issued_to: null,
  issued_to_name: null,
};
const clients = [
  {
    ...base,
    id: 'c1',
    name: 'A-very-long-client-name-that-keeps-going-and-going-without-a-break-to-test-wrapping',
    expires_at: day(7),
    issued_to: '11',
    issued_to_name: 'Ada Lovelace with a rather long display name',
  },
  { ...base, id: 'c2', name: 'Expired script', expires_at: day(-3) },
  { ...base, id: 'c3', name: 'Forever bot', expires_at: null },
  { ...base, id: 'c4', name: 'Old script', expires_at: day(30), revoked_at: day(-2) },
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
  await page.route('**/api-proxy/admin/api-clients/holders', (r) =>
    r.fulfill({
      json: { holders: [{ id: '11', name: 'Ada Lovelace with a rather long display name' }] },
    }),
  );
  await page.route(/\/api-proxy\/admin\/api-clients\?/, (r) => {
    const method = r.request().method();
    if (method === 'POST')
      return r.fulfill({ json: { client: clients[2], key: `ifk_${'x'.repeat(64)}` } });
    return r.fulfill({ json: { clients, target: 'prod', targets: ['prod', 'staging'] } });
  });
  await page.route(/\/api-proxy\/admin\/api-clients$/, (r) =>
    r.fulfill({ json: { clients, target: 'prod', targets: ['prod', 'staging'] } }),
  );
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [label, viewport] of [
  ['390', { width: 390, height: 844 }],
  ['1280', { width: 1280, height: 800 }],
] as const) {
  test(`api clients fits at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/staff/web-admin/api-clients');
    await expect(page.getByText('Managing: Production')).toBeVisible();
    await expect(page.getByText('Expired script')).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR)
      await page.screenshot({ path: `${SHOTS_DIR}/api-clients-${label}.png`, fullPage: true });

    await page.getByRole('button', { name: /^Edit A-very-long/ }).click();
    const sheet = page.getByRole('region', { name: 'Edit client' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByLabel('Name')).toBeFocused();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/api-clients-${label}-edit.png` });
    await sheet.getByRole('button', { name: 'Cancel' }).click();

    await page.getByLabel('Name', { exact: true }).fill('New');
    await page.getByLabel('events:read').check();
    await page.getByRole('button', { name: 'Create client' }).click();
    await expect(page.getByRole('textbox', { name: 'API key' })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/api-clients-${label}-key.png` });
  });
}

test('on staging, Production asks for a prod sign-in and fits at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  // The staging API only manages staging keys.
  await page.route(/\/api-proxy\/admin\/api-clients(\?|$)/, (r) =>
    r.fulfill({ json: { clients, target: 'staging', targets: ['staging'] } }),
  );
  await page.goto('/staff/web-admin/api-clients');
  await expect(page.getByText('Managing: Staging')).toBeVisible();
  await page.getByRole('button', { name: 'Production' }).click();
  const signIn = page.getByRole('link', { name: 'Sign in to production' });
  await expect(signIn).toBeVisible();
  expect(await signIn.getAttribute('href')).toMatch(
    /^https:\/\/api\.ironforged\.gg\/auth\/login\?/,
  );
  expect(await noSideScroll(page)).toBe(true);
  if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/api-clients-prod-signin-390.png` });
});
