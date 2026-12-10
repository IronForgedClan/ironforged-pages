/**
 * Wording helpers for the staff Users person panel: parsing the API's timestamps, "3 days ago",
 * the last-seen line, a one-line summary of an audit entry's details, and the plain sentences
 * for a rank/roles mismatch. No React, so it is unit-tested directly.
 */
import type { Role, StaffUser } from './staffUsersData';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Parses an API timestamp. SQLite writes `YYYY-MM-DD HH:MM:SS` in UTC with no zone, which
 * `Date.parse` would read as local time, so that shape gets an explicit UTC marker.
 *
 * @param value - ISO or SQLite timestamp.
 * @returns Epoch ms, or null when absent or unreadable.
 */
export function parseStamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const sqlite = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value);
  const ms = Date.parse(sqlite ? `${value.replace(' ', 'T')}Z` : value);
  return Number.isFinite(ms) ? ms : null;
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/**
 * Coarse "how long ago" text.
 *
 * @param at - Epoch ms of the event.
 * @param now - Epoch ms to measure from.
 * @returns For example `3 hours ago`; `just now` under a minute or when the clock is ahead.
 */
export function relativeTime(at: number, now: number): string {
  const age = now - at;
  if (age < MINUTE) return 'just now';
  if (age < HOUR) return `${plural(Math.floor(age / MINUTE), 'minute')} ago`;
  if (age < DAY) return `${plural(Math.floor(age / HOUR), 'hour')} ago`;
  if (age < 30 * DAY) return `${plural(Math.floor(age / DAY), 'day')} ago`;
  if (age < 365 * DAY) return `${plural(Math.floor(age / (30 * DAY)), 'month')} ago`;
  return `${plural(Math.floor(age / (365 * DAY)), 'year')} ago`;
}

/**
 * The person panel's last-seen line.
 *
 * @param lastLoginAt - Last login timestamp, null when they never signed in.
 * @param loginCount - Total logins, when known.
 * @param now - Epoch ms to measure from.
 * @returns Display text and the absolute time for a hover title (empty when never).
 */
export function lastSeen(
  lastLoginAt: string | null | undefined,
  loginCount: number | null | undefined,
  now: number,
): { text: string; title: string } {
  const at = parseStamp(lastLoginAt);
  if (at === null) return { text: 'Never signed in', title: '' };
  const count = loginCount ? ` · ${plural(loginCount, 'login')}` : '';
  return {
    text: `Last seen ${relativeTime(at, now)}${count}`,
    title: new Date(at).toLocaleString(),
  };
}

const DETAILS_MAX = 80;

/**
 * One short line from an audit entry's free-form details.
 *
 * @param details - Parsed details object, a string, or null.
 * @returns `key: value` pairs joined by commas (empty values skipped), cut to fit a compact row.
 */
export function auditDetails(details: unknown): string {
  let text = '';
  if (typeof details === 'string') text = details;
  else if (details && typeof details === 'object') {
    text = Object.entries(details)
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`)
      .join(', ');
  }
  return text.length > DETAILS_MAX ? `${text.slice(0, DETAILS_MAX - 1)}…` : text;
}

/**
 * Plain sentences for a rank/roles mismatch, with role names rather than ids.
 *
 * @param mismatch - Role ids the rank implies they lack (`missing`) and hold without it (`extra`).
 * @param rank - Their roster rank, if any.
 * @param roles - All roles, for names.
 * @returns One sentence per non-empty side.
 */
export function mismatchLines(
  mismatch: NonNullable<StaffUser['rank_mismatch']>,
  rank: string | null | undefined,
  roles: Role[],
): string[] {
  const name = (id: string) => roles.find((role) => role.id === id)?.name ?? id;
  const list = (ids: string[]) => ids.map(name).join(', ');
  const lines: string[] = [];
  if (mismatch.missing.length > 0) {
    lines.push(
      `Their ${rank ? `rank (${rank})` : 'roster rank'} implies roles they lack: ${list(mismatch.missing)}.`,
    );
  }
  if (mismatch.extra.length > 0) {
    lines.push(`They hold roles their rank does not justify: ${list(mismatch.extra)}.`);
  }
  return lines;
}
