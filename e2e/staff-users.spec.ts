/**
 * Staff Users page at phone and desktop width, with the API mocked.
 *
 * Asserts the list, the person panel and the Import sheet never scroll sideways, and that the
 * phone panel replaces the list. Screenshots go to SHOTS_DIR when set.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const role = (id: string, name: string, permissions: string[] = []) => ({
  id,
  name,
  color: '#fff',
  permissions: permissions.map((p) => ({ id: p, name: p })),
});
const roles = [
  role('member', 'Member'),
  role('staff', 'Staff', ['view_admin', 'manage_osrs']),
  role('events_team', 'Events team', ['manage_events', 'view_attendance']),
  role('admirals', 'Admiral', ['manage_users', 'manage_roles', 'view_admin']),
  role('slag', 'Slag'),
];
const names = [
  'Ada Lovelace-Montgomery the Third of Westmarch',
  'Bjorn',
  'Cato',
  'Dragonslayer_Supreme_2001',
  'Elowen',
  'Fenrir',
  'Gwendolyn Ashcroft-Whitlock',
  'Haldor',
  'Ingrid',
  'Jarl',
  'Kestrel',
  'Lysander',
  'Mirela',
  'Nox',
  'Orla',
  'Pike',
  'Quill',
  'Rurik',
  'Sable',
  'Tormund',
  'Ulric',
  'Vesper',
  'Wren',
  'Xander',
];
const offRosterIdx = new Set([0, 5, 8, 13, 19, 22]);
const users = names.map((name, i) => {
  const id = `2000000000000000${String(i).padStart(2, '0')}`;
  return {
    discord_id: id,
    username: name.toLowerCase().replace(/\W/g, ''),
    global_name: name,
    avatar: null,
    rsn: i % 5 === 4 ? null : `${name.split(' ')[0]}RS`,
    is_banned: i === 9 || i === 17,
    created_at: i === 3 || i === 11 || i === 20 ? ago(2) : ago(60 + i),
    on_roster: !offRosterIdx.has(i),
    rank: offRosterIdx.has(i) ? null : ['Iron', 'Mithril', 'Adamant', 'Rune', 'Dragon'][i % 5],
    last_login_at: i === 0 ? ago(3) : i === 1 ? null : ago(i),
    login_count: i === 0 ? 27 : i === 1 ? 0 : i,
    // Person 0 (Ada) is also off the roster, so the panel shows the mismatch and the roster note together.
    rank_mismatch:
      i === 0
        ? { missing: ['events_team'], extra: ['staff'] }
        : i === 2 || i === 14
          ? { missing: ['staff'], extra: [] }
          : null,
    roles: [
      i < 6 ? roles[1] : roles[0],
      ...(i % 7 === 0 ? [roles[2]] : []),
      ...(i === 17 ? [roles[4]] : []),
    ],
  };
});
// Roster: everyone except a few signed-in people who never joined.
const members = users
  .filter((_, i) => !offRosterIdx.has(i))
  .map((u) => ({ discord_id: u.discord_id, rsn: u.rsn }));
const audit = [
  {
    at: '2026-12-10 09:12:00',
    action: 'role_assigned',
    actor: 'Marshal Kay',
    details: { role: 'events_team', target: '200000000000000000' },
  },
  {
    at: '2026-12-09 18:40:00',
    action: 'rsn_updated',
    actor: 'Marshal Kay',
    details: { rsn: 'AdaRS' },
  },
  { at: '2026-12-02 07:05:00', action: 'login', actor: 'ada', details: null },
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
  await page.route('**/auth/admin/roles', (r) => r.fulfill({ json: { roles } }));
  await page.route('**/auth/admin/users?*', (r) =>
    r.fulfill({ json: { users, total: users.length } }),
  );
  await page.route('**/auth/admin/users/*/audit', (r) =>
    r.fulfill({ json: { success: true, entries: audit } }),
  );
  await page.route('**/auth/admin/users/purge-off-roster', (r) => {
    const { discordIds } = r.request().postDataJSON() as { discordIds: string[] };
    // Pretend the first off-roster person holds a staff role, so the skipped list shows.
    r.fulfill({
      json: {
        purged: discordIds.slice(1).map((discordId) => ({ discordId })),
        skipped: [{ discordId: discordIds[0], reason: 'holds a staff or team role' }],
      },
    });
  });
  await page.route('**/clan/members', (r) => r.fulfill({ json: { members } }));
}

/** Full-page shot; the staff shell scrolls inside the viewport, so grow it first. */
async function shot(page: Page, viewport: { width: number; height: number }, name: string) {
  if (!SHOTS_DIR) return;
  await page.setViewportSize({ ...viewport, height: 1700 });
  await page.screenshot({ path: `${SHOTS_DIR}/${name}.png`, fullPage: true });
  await page.setViewportSize(viewport);
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [label, viewport] of [
  ['390', { width: 390, height: 844 }],
  ['1280', { width: 1280, height: 800 }],
] as const) {
  test(`staff users fits at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/staff/users');
    await expect(page.getByRole('button', { name: /Not on the roster/ })).toContainText('6');
    await expect(page.getByRole('button', { name: /Rank and roles disagree/ })).toContainText('3');
    expect(await noSideScroll(page)).toBe(true);
    // The shell can clip overflow, so also check the list stays inside the tile strip's width.
    const list = await page.getByRole('list', { name: 'People' }).boundingBox();
    const strip = await page.getByRole('group', { name: 'Problems' }).boundingBox();
    expect(list!.x + list!.width).toBeLessThanOrEqual(strip!.x + strip!.width + 1);
    await shot(page, viewport, `users-${label}`);

    // Open a person with a long name who is also in a problem bucket.
    await page.getByRole('button', { name: /Ada Lovelace/ }).click();
    await expect(page).toHaveURL(/user=2000000000000000/);
    await expect(page.getByRole('heading', { name: /Ada Lovelace/ })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (label === '390') {
      await expect(page.getByRole('list', { name: 'People' })).toBeHidden();
    } else {
      await expect(page.getByRole('list', { name: 'People' })).toBeVisible();
    }
    await expect(page.getByText('Last seen 3 days ago · 27 logins')).toBeVisible();
    await expect(page.getByText(/implies roles they lack: Events team/)).toBeVisible();
    await expect(page.getByText('role assigned')).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    await shot(page, viewport, `users-${label}-person-v2`);
    if (label === '390') {
      await page.getByRole('button', { name: 'Back to list' }).click();
      await expect(page.getByRole('list', { name: 'People' })).toBeVisible();
    }

    await page.getByRole('button', { name: 'Import' }).click();
    await expect(page.getByRole('dialog', { name: 'Import from Discord' })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/users-${label}-import.png` });
  });
}

for (const [label, viewport] of [
  ['390', { width: 390, height: 844 }],
  ['1280', { width: 1280, height: 800 }],
] as const) {
  test(`purge confirm dialog fits at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/staff/users');
    await page.getByRole('button', { name: /Not on the roster/ }).click();
    await page.getByRole('button', { name: 'Purge 6 logins' }).click();
    const dialog = page.getByRole('dialog', { name: 'Purge logins' });
    await expect(dialog.getByText('Will be purged (5)')).toBeVisible();
    await expect(dialog.getByText('Skipped (1)')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Purge 5' })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/purge-${label}.png` });
  });
}
