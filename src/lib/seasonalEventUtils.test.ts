/** seasonalEventUtils: RSN key normalization for roster and submission matching. */

import { describe, expect, it } from 'vitest';
import { normalizeRsnKey } from '@/lib/seasonalEventUtils';

describe('seasonalEventUtils', () => {
  it('normalizes RSN keys for roster/submission matching', () => {
    expect(normalizeRsnKey("  _Y U M E_'s  ")).toBe('y u m e s');
  });
});
