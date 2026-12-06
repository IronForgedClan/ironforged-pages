/** SITE_ACCESS_POLICY: the seasonal and staff leadership keys and their admiral rank floor. */

import { describe, expect, it } from 'vitest';
import { SITE_ACCESS_POLICY } from '@/lib/siteAccessPolicy';

describe('SITE_ACCESS_POLICY', () => {
  it('defines seasonal and staff leadership keys', () => {
    expect(SITE_ACCESS_POLICY['site.seasonal-event']).toBeDefined();
    expect(SITE_ACCESS_POLICY['site.seasonal-event.overview']).toBeDefined();
    expect(SITE_ACCESS_POLICY['site.clan-skills']).toBeDefined();
    expect(SITE_ACCESS_POLICY['site.clan-skills'].requireAuthenticated).toBe(true);
    expect(SITE_ACCESS_POLICY['site.clan-skills.skills']).toBeDefined();
    expect(SITE_ACCESS_POLICY['staff.clan-skills.config']).toBeDefined();
    expect(SITE_ACCESS_POLICY['staff.leadership.workspace']).toBeDefined();
    expect(SITE_ACCESS_POLICY['staff.seasonal.config']).toBeDefined();
    expect(SITE_ACCESS_POLICY['staff.seasonal.workspace']).toBeDefined();
    expect(SITE_ACCESS_POLICY['staff.seasonal.drop-inbox'].team).toBe('seasonal');
    expect(SITE_ACCESS_POLICY['staff.seasonal.integration'].team).toBe('seasonal');
    expect(SITE_ACCESS_POLICY['staff.seasonal.catalog'].team).toBe('seasonal');
  });

  it('enforces admiral minimum rank for leadership and seasonal config', () => {
    expect(SITE_ACCESS_POLICY['staff.leadership.workspace'].minStaffRank).toBe('admiral');
    expect(SITE_ACCESS_POLICY['staff.seasonal.config'].minStaffRank).toBe('admiral');
    expect(SITE_ACCESS_POLICY['staff.clan-skills.config'].minStaffRank).toBe('admiral');
  });
});
