/**
 * Delve board at phone and desktop width with the API mocked: a waiting tile's panel listing its submissions,
 * the team submissions log, the in-page screenshot viewer, an open tile's claim panel (paste hint, teammate picker), and on desktop the
 * hover summary card. Asserts no sideways page scroll. Screenshots go to SHOTS_DIR when set.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
const ROWS = 8;
const COLS = 20;
const PARTS = [
  { name: "Skull of Vet'ion", count: 1 },
  { name: 'Fangs of Venenatis', count: 1 },
  { name: 'Claws of Callisto', count: 1 },
];
const tiles = Array.from({ length: ROWS * COLS }, (_, i) => {
  const row = Math.floor(i / COLS) + 1;
  const col = i % COLS;
  const state = row === 1 ? (col < 3 ? 'completed' : col === 3 ? 'pending' : 'open') : 'locked';
  return {
    row,
    col,
    state,
    ...(state === 'locked'
      ? {}
      : {
          task: {
            id: `t${i}`,
            title:
              col === 4
                ? 'Obtain a very long named unique drop from the Theatre of Blood'
                : `Task ${i}`,
            description: 'Do the thing.',
            proof_hint: 'Show the drop message.',
            required_count: col === 4 ? 3 : 1,
            ...(col === 4 ? { parts: PARTS } : {}),
          },
          progress: {
            approved: 0,
            pending: col === 4 ? 1 : 0,
            required: col === 4 ? 3 : 1,
            pet: null,
          },
        }),
  };
});
const submissions = Array.from({ length: 4 }, (_, i) => ({
  id: `s${i}`,
  task_id: 't3',
  title: i === 0 ? 'Obtain a very long named unique drop from the Theatre of Blood' : `Task ${i}`,
  row: 1,
  rsn: i % 2 ? 'Averyveryverylong' : 'Lynx Titan',
  status: i === 3 ? 'pending' : 'approved',
  pet: i === 1,
  submitted_at: '2026-12-24T10:00:00Z',
  image_url:
    i === 0
      ? `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="765" height="503"><rect width="765" height="503" fill="#4a3b2a"/></svg>')}`
      : null,
}));

submissions.push({
  id: 'p1',
  task_id: 't4',
  title: 'Obtain a very long named unique drop from the Theatre of Blood',
  row: 1,
  rsn: 'Lynx Titan',
  status: 'pending',
  pet: false,
  submitted_at: '2026-12-24T10:30:00Z',
  image_url: null,
  part: "Skull of Vet'ion",
} as (typeof submissions)[number]);
submissions.push({
  id: 'r1',
  task_id: 't4',
  title: 'Obtain a very long named unique drop from the Theatre of Blood',
  row: 1,
  rsn: 'Zezima',
  status: 'rejected',
  pet: false,
  submitted_at: '2026-12-24T09:00:00Z',
  image_url: null,
  review_note: 'The drop message is cut off at the bottom; show the whole chatbox.',
  reviewed_at: '2026-12-24T11:00:00Z',
} as (typeof submissions)[number]);

async function mockApi(page: Page) {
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
  await page.route('**/clan/seasonal-event/visibility', (r) =>
    r.fulfill({
      json: {
        visibility_scope: 'member',
        event_ended: false,
        ended: false,
        event_type: 'delve',
        signups: false,
      },
    }),
  );
  await page.route('**/clan/seasonal-event/delve/board', (r) =>
    r.fulfill({
      json: {
        state: 'live',
        rows: ROWS,
        cols: COLS,
        team: {
          slot: 1,
          name: 'Red Crew',
          color: '#cc3333',
          members: ['Averyveryverylong', 'Lynx Titan', 'Zezima'],
        },
        completed_count: 3,
        pet_rows_used: [],
        tiles,
        submissions,
      },
    }),
  );
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [label, viewport] of [
  ['1920', { width: 1920, height: 1080 }],
  ['390', { width: 390, height: 844 }],
  ['1280', { width: 1280, height: 900 }],
] as const) {
  test(`delve board submissions and claim panel fit at ${label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto('/seasonal-event');
    await page.getByRole('button', { name: /^Team submissions/ }).click();
    const log = page.getByRole('dialog', { name: 'Team submissions' });
    await expect(log).toContainText('Lynx Titan');
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-log-${label}.png` });
    // Switching filters never resizes or moves the drawer.
    await log.evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)));
    const size = await log.boundingBox();
    for (const f of ['Waiting', 'Approved', 'Rejected', 'All']) {
      await log.getByRole('button', { name: new RegExp(`^${f} \\d+$`) }).click();
      expect(await log.boundingBox()).toEqual(size);
    }
    await log.getByRole('button', { name: /^Rejected \d+$/ }).click();
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-log-rejected-${label}.png` });
    await log.getByRole('button', { name: /^All \d+$/ }).click();
    // Clicking a claim's row (not just its name) opens that tile's panel.
    await log
      .getByRole('button', { name: /^Open tile Task 2$/ })
      .click({ position: { x: 20, y: 30 } });
    await expect(page.getByRole('region', { name: 'Submissions for this tile' })).toBeVisible();
    await page.keyboard.press('Escape');
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-header-${label}.png` });
    await page.getByLabel('Row 1, column 4, pending').click();
    const list = page.getByRole('region', { name: 'Submissions for this tile' });
    await expect(list).toContainText('Lynx Titan');
    await expect(list).toContainText('Waiting review');
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-subs-${label}.png` });
    await list.getByRole('button', { name: /^Screenshot for/ }).click();
    const viewer = page.getByRole('dialog', { name: 'Screenshot from Lynx Titan' });
    await expect(viewer.locator('img')).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-shot-${label}.png` });
    await page.keyboard.press('Escape');
    await expect(viewer).toHaveCount(0);
    await expect(list).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page
      .getByLabel(/^Row 1, column 5, open, 0\/3 approved, 1 waiting review, 1 rejected$/)
      .click();
    const panel = page.getByRole('dialog');
    await expect(panel).toContainText('paste (Ctrl+V)');
    await expect(panel.getByRole('radio', { name: /Skull of Vet'ion/ })).toBeDisabled();
    await panel.getByRole('radio', { name: /Fangs of Venenatis/ }).check();
    await panel.getByLabel(/Submitting for a teammate/).check();
    await expect(panel.getByLabel('Teammate').locator('option')).toHaveText([
      'Pick a teammate',
      'Lynx Titan',
      'Zezima',
    ]);
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-claim-${label}.png` });
    await panel.getByRole('button', { name: /Rejected \(1\)/ }).click();
    const why = page.getByRole('dialog', { name: 'Rejected claims' });
    await expect(why).toContainText('cut off at the bottom');
    expect(await noSideScroll(page)).toBe(true);
    if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-rejected-${label}.png` });
    await page.keyboard.press('Escape');
    await expect(why).toHaveCount(0);
    await page.keyboard.press('Escape');

    if (label === '1280') {
      await page.getByLabel('Row 1, column 4, pending').hover();
      await expect(page.getByRole('tooltip')).toContainText('Lynx Titan');
      if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/delve-peek-${label}.png` });
    }
  });
}
