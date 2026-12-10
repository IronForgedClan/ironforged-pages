/**
 * Staff sign-ups page at the scale of the real staging event (127 sign-ups, 24 parties, 12 pending
 * invites, 12-character RSNs, 7-digit ingots, long rank names), with invented names only.
 *
 * Asserts nothing overlaps at any width: tile text stays inside its tile, table cells stay inside
 * their panel (or the panel scrolls), and sibling cells never intersect. Screenshots go to
 * SHOTS_DIR when set, named signups-real-<width>-<SHOT_SUFFIX>.png.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS_DIR = process.env.SHOTS_DIR;
const SHOT_SUFFIX = process.env.SHOT_SUFFIX ?? 'after';
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const FIRST = ['Iron', 'Mith', 'Rune', 'Dragon', 'Gold', 'Steel', 'Black', 'Adamant', 'Bronze'];
const LAST = ['Smith', 'Fang', 'Wolf', 'Hammer', 'Cobra', 'Anvil', 'Ember', 'Lance', 'Shield'];
const RANKS = ['Iron', 'Mithril', 'Dragonstone Overseer', 'Completionist Admiral', 'Gold', null];
/** Fake RSN, 5 to 12 chars, every third one with a space. */
const rsnOf = (i: number) => {
  const a = FIRST[i % FIRST.length];
  const b = LAST[(i * 7 + 3) % LAST.length];
  const name = i % 3 === 0 ? `${a} ${b}` : `${a}${b}`;
  return `${name.slice(0, 11)}${i % 10}`.slice(0, 12);
};

const signups = Array.from({ length: 127 }, (_, i) => {
  const grouped = i < 67;
  const ingots = i % 5 === 0 ? null : i % 5 === 1 ? 1_234_567 : i % 5 === 2 ? 9_876_543 : 1_200;
  return {
    rsn: rsnOf(i),
    discord_id: `d${i}`,
    rank: RANKS[i % RANKS.length],
    joined_date: '2025-01-01',
    join_date_unknown: i % 17 === 0,
    ingots,
    ingots_synced_at: ingots === null ? null : ago(600e3),
    can_pay: ingots !== null && ingots >= 50_000,
    roster_problem: i % 11 === 0 ? 'not_on_roster' : i % 13 === 0 ? 'blacklisted' : null,
    group_id: grouped ? `g${i % 24}` : null,
    group_state: grouped ? (i < 24 ? 'leader' : 'accepted') : null,
    signed_up_at: ago(1e6),
  };
});
const groups = Array.from({ length: 24 }, (_, g) => ({
  id: `g${g}`,
  leader_rsn: rsnOf(g),
  members: [
    { rsn: rsnOf(g), state: 'leader' },
    ...signups
      .slice(24, 67)
      .filter((s) => s.group_id === `g${g}`)
      .map((s) => ({ rsn: s.rsn, state: 'accepted' })),
    ...(g < 12
      ? [
          {
            rsn: `Invitee ${g} Long`.slice(0, 12),
            state: g === 0 ? 'pending' : 'not_signed_up',
            ingots: 1_234_567,
          },
        ]
      : []),
  ],
}));
const report = {
  event: { id: 'e1', name: 'Seasonal Event: Delve Bingo' },
  cost: 50000,
  signups,
  groups,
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
}

/** Descriptions of overlapping or overflowing boxes; empty when the layout is clean. */
const findOverlaps = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const box = (e: Element) => e.getBoundingClientRect();
    const hit = (a: DOMRect, b: DOMRect) =>
      a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const label = (e: Element) =>
      `${e.tagName.toLowerCase()}:${(e.textContent ?? '').trim().slice(0, 30)}`;
    const visible = (e: Element) => box(e).width > 0 && box(e).height > 0;
    const siblingsClash = (els: Element[], what: string) => {
      const vis = els.filter(visible);
      for (let i = 0; i < vis.length; i++)
        for (let j = i + 1; j < vis.length; j++)
          if (hit(box(vis[i]), box(vis[j])))
            out.push(`${what}: ${label(vis[i])} x ${label(vis[j])}`);
    };
    const escapes = (outer: Element, what: string) => {
      const o = box(outer);
      outer.querySelectorAll('*').forEach((c) => {
        const r = box(c);
        if (r.width > 0 && (r.right > o.right + 1 || r.left < o.left - 1))
          out.push(`${what} overflow: ${label(c)} escapes ${label(outer)}`);
      });
    };
    // Stat tiles: pairwise, and their text inside the tile.
    const tiles = [...document.querySelectorAll('main button.staff-sheet, button.staff-sheet')];
    siblingsClash(tiles, 'tiles');
    tiles.forEach((t) => escapes(t, 'tile'));
    // Page-level columns: hero section vs actions aside.
    const aside = document.querySelector('aside');
    const heroSection = aside?.previousElementSibling;
    if (aside && heroSection) siblingsClash([heroSection, aside], 'hero/actions');
    // The sign-ups panel: visible table (or cards) must stay inside it, cells must not collide.
    const panel = document.querySelector('[data-testid="signups-panel"]');
    if (panel) {
      const scroller = panel.querySelector('[data-testid="signups-scroll"]');
      const clip = scroller ?? panel;
      const table = panel.querySelector('table');
      if (table && visible(table) && !scroller && box(table).right > box(panel).right + 1)
        out.push('table wider than its panel with no scroll wrapper');
      if (
        scroller &&
        scroller.scrollWidth > scroller.clientWidth + 1 &&
        getComputedStyle(scroller).overflowX === 'visible'
      )
        out.push('scroller overflows without overflow-x');
      panel.querySelectorAll('tbody tr').forEach((tr) => {
        const tds = [...tr.children];
        siblingsClash(
          tds.flatMap((td) => (td.firstElementChild ? [td.firstElementChild] : [td])),
          'cells',
        );
        tds.forEach((td) => {
          // Content wider than its cell spills into the next column.
          if (td.scrollWidth > td.clientWidth + 1) out.push(`cell content spills: ${label(td)}`);
        });
      });
      panel.querySelectorAll('ul > li').forEach((li) => escapes(li, 'card'));
      void clip;
    }
    return out.slice(0, 20);
  });

for (const width of [390, 768, 1024, 1280, 1440, 2480]) {
  test(`staff sign-ups at real scale has no overlap at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page);
    await page.goto('/staff/seasonal/signups');
    await expect(page.getByText(/of 127 can pay/)).toBeVisible();
    if (SHOTS_DIR) {
      await page.setViewportSize({ width, height: 3200 });
      await page.screenshot({
        path: `${SHOTS_DIR}/signups-real-${width}-${SHOT_SUFFIX}.png`,
        fullPage: true,
      });
      await page.setViewportSize({ width, height: 900 });
    }
    expect(await findOverlaps(page)).toEqual([]);
    // The pending filter adds the not-signed-up invitees; check that layout too.
    await page
      .getByRole('button', { name: /^Pending invites/ })
      .first()
      .click();
    expect(await findOverlaps(page)).toEqual([]);
  });
}

for (const width of [390, 1280]) {
  test(`entry fee commands open in a dialog that fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page);
    await page.goto('/staff/seasonal/signups');
    await page.getByRole('button', { name: /^Entry fee commands/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Entry fee commands' });
    await expect(dialog).toBeVisible();
    // The dialog must stay inside the viewport sideways, scrolling down if the commands are long.
    const box = await dialog.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
    if (SHOTS_DIR)
      await page.screenshot({ path: `${SHOTS_DIR}/signups-commands-dialog-${width}.png` });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
}
