/** Tests for the staff Users page's time, last-seen, audit detail and rank-mismatch wording. */
import { describe, expect, it } from 'vitest';
import { auditDetails, lastSeen, mismatchLines, parseStamp, relativeTime } from './userActivity';

const NOW = Date.parse('2026-12-10T12:00:00Z');

describe('parseStamp', () => {
  it('reads ISO and SQLite UTC stamps alike, and rejects junk', () => {
    expect(parseStamp('2026-12-10T11:00:00Z')).toBe(NOW - 3_600_000);
    expect(parseStamp('2026-12-10 11:00:00')).toBe(NOW - 3_600_000);
    expect(parseStamp('nope')).toBeNull();
    expect(parseStamp(null)).toBeNull();
  });
});

describe('relativeTime', () => {
  it.each([
    [30_000, 'just now'],
    [5 * 60_000, '5 minutes ago'],
    [60_000, '1 minute ago'],
    [3 * 3_600_000, '3 hours ago'],
    [2 * 86_400_000, '2 days ago'],
    [45 * 86_400_000, '1 month ago'],
    [400 * 86_400_000, '1 year ago'],
  ])('%d ms back reads %s', (ago, text) => {
    expect(relativeTime(NOW - ago, NOW)).toBe(text);
  });

  it('treats a clock-skewed future time as just now', () => {
    expect(relativeTime(NOW + 60_000, NOW)).toBe('just now');
  });
});

describe('lastSeen', () => {
  it('says Never when there is no login', () => {
    expect(lastSeen(null, 0, NOW).text).toBe('Never signed in');
    expect(lastSeen(undefined, undefined, NOW).text).toBe('Never signed in');
  });

  it('gives relative time with the login count, and the absolute time as the hover title', () => {
    const seen = lastSeen('2026-12-07T12:00:00Z', 12, NOW);
    expect(seen.text).toBe('Last seen 3 days ago · 12 logins');
    expect(seen.title).toBe(new Date('2026-12-07T12:00:00Z').toLocaleString());
  });

  it('uses the singular and omits an unknown count', () => {
    expect(lastSeen('2026-12-09T12:00:00Z', 1, NOW).text).toBe('Last seen 1 day ago · 1 login');
    expect(lastSeen('2026-12-09T12:00:00Z', null, NOW).text).toBe('Last seen 1 day ago');
  });
});

describe('auditDetails', () => {
  it('shows key: value pairs, skipping empties, and shortens long text', () => {
    expect(auditDetails({ target: '123', reason: '', role: 'staff' })).toBe(
      'target: 123, role: staff',
    );
    expect(auditDetails({ note: 'x'.repeat(200) }).length).toBeLessThanOrEqual(80);
  });

  it('handles null, strings and non-objects', () => {
    expect(auditDetails(null)).toBe('');
    expect(auditDetails('plain')).toBe('plain');
  });
});

describe('mismatchLines', () => {
  const roles = [
    { id: 'staff', name: 'Staff', color: '' },
    { id: 'events_team', name: 'Events team', color: '' },
  ];

  it('names roles for what the rank implies and what it does not justify', () => {
    expect(mismatchLines({ missing: ['staff'], extra: ['events_team'] }, 'Rune', roles)).toEqual([
      'Their rank (Rune) implies roles they lack: Staff.',
      'They hold roles their rank does not justify: Events team.',
    ]);
  });

  it('falls back to the role id and to "roster rank" without one', () => {
    expect(mismatchLines({ missing: ['ghost'], extra: [] }, null, roles)).toEqual([
      'Their roster rank implies roles they lack: ghost.',
    ]);
  });
});
