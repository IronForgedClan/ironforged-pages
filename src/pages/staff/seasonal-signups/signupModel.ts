/**
 * Pure helpers for the staff sign-ups page: problem and payment status, party readiness,
 * the filter chips and column sorting.
 */
import type { ReportSignup, SignupReport } from '@/lib/seasonalSignups';

export const STALE_MS = 2 * 3600e3;
export const PENDING = new Set(['pending', 'not_signed_up']);

/** Roster problem, or a missing join date, as a short label; null when the sign-up is clean. */
export const problemOf = (s: ReportSignup) =>
  s.roster_problem ?? (s.join_date_unknown ? 'join date unknown' : null);

/** Why a sign-up cannot pay: can_pay is false for unknown ingots too, so say which it is. */
export const whyNot = (s: ReportSignup, cost: number) =>
  s.ingots === null ? 'No ingot data' : `Short by ${(cost - s.ingots).toLocaleString()}`;

export type Filter = 'all' | 'cantpay' | 'problems' | 'solo' | 'pending';

/** Lower-cased RSNs with a pending invite in any party. */
function pendingRsns(report: SignupReport): Set<string> {
  return new Set(
    report.groups.flatMap((g) =>
      g.members.filter((m) => PENDING.has(m.state)).map((m) => m.rsn.toLowerCase()),
    ),
  );
}

/** A pending invite, whether or not the invitee has a sign-up row of their own. */
export interface Invite {
  /** Unique per party and invitee. */
  key: string;
  rsn: string;
  leader: string | null;
  /** From the party member data; null when the API did not send it. */
  ingots: number | null;
}

/**
 * Every pending invite, one per party and invitee: an RSN invited to two parties counts twice.
 * The Pending invites tile shows this count. A signed-up invitee still gets a single table row,
 * so the filter chip and the tile differ by one only when a signed-up player holds two invites.
 */
export function pendingInvites(report: SignupReport): Invite[] {
  return report.groups.flatMap((g) =>
    g.members
      .filter((m) => PENDING.has(m.state))
      .map((m) => ({
        key: `${g.id}:${m.rsn.toLowerCase()}`,
        rsn: m.rsn,
        leader: g.leader_rsn,
        ingots: m.ingots ?? null,
      })),
  );
}

/** Invites for people with no sign-up row; the sign-up table cannot show them, so the filter adds them. */
export function unsignedInvites(report: SignupReport): Invite[] {
  const signed = new Set(report.signups.map((s) => s.rsn.toLowerCase()));
  return pendingInvites(report).filter((i) => !signed.has(i.rsn.toLowerCase()));
}

/** A date-only string from an ISO timestamp, or a dash. */
export const dateOnly = (iso: string | null) => (iso ? iso.slice(0, 10) : '—');

/** Whether a sign-up belongs under a filter chip. */
export function makeFilterTest(report: SignupReport): (s: ReportSignup, f: Filter) => boolean {
  const pending = pendingRsns(report);
  return (s, f) => {
    switch (f) {
      case 'cantpay':
        return !s.can_pay;
      case 'problems':
        return problemOf(s) !== null;
      case 'solo':
        return !s.group_id;
      case 'pending':
        return pending.has(s.rsn.toLowerCase());
      default:
        return true;
    }
  };
}

/** Parties, and how many have every member signed up and able to pay. */
export function partyReadiness(report: SignupReport): { total: number; ready: number } {
  const byRsn = new Map(report.signups.map((s) => [s.rsn.toLowerCase(), s]));
  const ready = report.groups.filter(
    (g) => g.members.length > 0 && g.members.every((m) => byRsn.get(m.rsn.toLowerCase())?.can_pay),
  ).length;
  return { total: report.groups.length, ready };
}

export type SortKey = 'rsn' | 'rank' | 'joined' | 'ingots' | 'synced' | 'pay' | 'problem' | 'group';
export type Sort = { key: SortKey; dir: 'asc' | 'desc' } | null;

/** Table columns in order; `key` is null for the actions column. */
export const COLUMNS: Array<[string, SortKey | null]> = [
  ['RSN', 'rsn'],
  ['Rank', 'rank'],
  ['Joined', 'joined'],
  ['Ingots', 'ingots'],
  ['Synced', 'synced'],
  ['Can pay', 'pay'],
  ['Problem', 'problem'],
  ['Group', 'group'],
  ['', null],
];

/** Sorts a copy by `key`; blanks (no rank, no ingots, no group…) always go last, whichever way it runs. */
export function sortSignups(
  list: ReportSignup[],
  sort: Sort,
  leaderOf: (s: ReportSignup) => string | null,
): ReportSignup[] {
  if (!sort) return list;
  const val = (s: ReportSignup): string | number | null => {
    switch (sort.key) {
      case 'rsn':
        return s.rsn.toLowerCase();
      case 'rank':
        return s.rank?.toLowerCase() ?? null;
      case 'joined':
        return s.joined_date || null;
      case 'ingots':
        return s.ingots;
      case 'synced':
        return s.ingots_synced_at;
      case 'pay':
        return s.can_pay ? 1 : 0;
      case 'problem':
        return problemOf(s);
      case 'group':
        return leaderOf(s)?.toLowerCase() ?? null;
    }
  };
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (x < y ? -1 : x > y ? 1 : 0) * sign;
  });
}
