/**
 * Route manifest sanity: unique paths, public surfaces listed, every routeKey in
 * SITE_ACCESS_POLICY, staff keys staff.*.
 */

import { describe, expect, it } from 'vitest';
import { SITE_ACCESS_POLICY } from '@/lib/siteAccessPolicy';
import { APP_ROUTES, PUBLIC_ROUTES, STAFF_ROUTES } from '@/test/routeManifest';

describe('APP_ROUTES manifest', () => {
  it('lists unique paths', () => {
    const paths = APP_ROUTES.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('covers public marketing surfaces', () => {
    const paths = PUBLIC_ROUTES.map((r) => r.path);
    expect(paths).toEqual(expect.arrayContaining(['/']));
  });

  it('every routeKey exists in SITE_ACCESS_POLICY', () => {
    for (const route of APP_ROUTES) {
      if (!route.routeKey) continue;
      expect(
        SITE_ACCESS_POLICY[route.routeKey as keyof typeof SITE_ACCESS_POLICY],
        `missing policy for ${route.path} (${route.routeKey})`,
      ).toBeDefined();
    }
  });

  it('staff routes require a staff.* routeKey', () => {
    for (const route of STAFF_ROUTES) {
      expect(route.routeKey?.startsWith('staff.')).toBe(true);
    }
  });
});
