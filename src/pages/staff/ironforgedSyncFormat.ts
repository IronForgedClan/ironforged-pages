/** Formatting for the Iron Forged sync page: relative times and per-job stats summaries. */

/** "5m ago" / "3h ago" / "2d ago" for an ISO time; "—" when missing or unparseable. */
export function relativeAge(value?: string | null, now = Date.now()): string {
  const ms = value ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms)) return '—';
  const mins = Math.max(0, Math.round((now - ms) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 2880) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

/** One-line summary of a job's `stats_json` ("495 members", "20 synced, 0 failed"); "—" if unknown. */
export function statsSummary(statsJson?: string | null): string {
  let s: Record<string, unknown> = {};
  try {
    s = statsJson ? JSON.parse(statsJson) : {};
  } catch {
    return '—';
  }
  if (typeof s.synced === 'number') {
    const failed = typeof s.failed === 'number' ? s.failed : 0;
    return `${s.synced} synced, ${failed} failed${s.rateLimited ? ', rate limited' : ''}`;
  }
  if (typeof s.upserted === 'number') return `${s.upserted} members`;
  return '—';
}
