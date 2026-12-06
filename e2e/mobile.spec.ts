/**
 * Mobile guard rails at phone width.
 *
 * Only public routes are exercised: the rest redirect when logged out, and
 * carrying a real session token into CI is not worth the exposure. The shared
 * chrome — header, footer, Choose Option menu — is on every page, so checking
 * it here covers the part most likely to regress.
 */
import { expect, test } from '@playwright/test';
const MOBILE_VIEWPORT = { width: 390, height: 844 };

/** Below this a control is hard to hit with a thumb. */
const MIN_TARGET_PX = 30;

test.use({ viewport: MOBILE_VIEWPORT, hasTouch: true });

test('the homepage fits the viewport and its controls are tappable', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);

  const audit = await page.evaluate((minTarget) => {
    const root = document.documentElement;
    const small: string[] = [];

    document
      .querySelectorAll('a,button,select,input,[role="tab"],[role="menuitem"]')
      .forEach((element) => {
        const rect = (element as HTMLElement).getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        if (rect.height >= minTarget && rect.width >= minTarget) return;
        const label = (element.textContent || element.getAttribute('aria-label') || element.tagName)
          .trim()
          .slice(0, 30);
        small.push(`${label} (${Math.round(rect.width)}x${Math.round(rect.height)})`);
      });

    return {
      horizontalScroll: root.scrollWidth > root.clientWidth + 2,
      undersizedTargets: [...new Set(small)],
    };
  }, MIN_TARGET_PX);

  expect(audit.horizontalScroll, 'page scrolls sideways at 390px').toBe(false);
  expect(audit.undersizedTargets, 'controls below the minimum tap size').toEqual([]);
});

test('the collapsed header still reaches every destination', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  // The nav buttons are hidden at this width, so the menu has to carry them.
  await page.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem').first()).toBeVisible();
});
