/**
 * Seasonal sign-ups client (/clan/seasonal-event/signups): member sign-up and group calls, the
 * staff report and its actions, and payout command batching. Used by the sign-up page and staff
 * Seasonal sign-ups.
 */

import { jsonInit, request } from '@/lib/delve';

const BASE = '/clan/seasonal-event/signups';

export type SignupWindow = 'before' | 'open' | 'closed';
export type MemberState = 'leader' | 'accepted' | 'pending' | 'declined' | 'not_signed_up';

export interface SignupMember {
  rsn: string;
  state: MemberState;
  /** Latest synced balance; null when unknown. Only `/me` carries it, and only for your own party and invites. */
  ingots?: number | null;
  /** True when `ingots` covers the entry cost; false when it does not or is unknown. */
  can_pay?: boolean;
}

export interface SignupStatus {
  eligible: boolean;
  reason?: string;
  signed_up_at: string | null;
  ingots: number | null;
  ingots_synced_at: string | null;
  cost: number;
  group: { id: string; is_leader: boolean; members: SignupMember[] } | null;
  invites: Array<{ group_id: string; leader_rsn: string | null; members: SignupMember[] }>;
}

export interface SignupEvent {
  name: string;
  starts_at: string;
  signups_open_at: string | null;
  signups_close_at: string | null;
  cost: number;
}

/** `event` and `status` are null before sign-ups open (for non-staff). */
export interface SignupMe {
  window: SignupWindow;
  event: SignupEvent | null;
  status: SignupStatus | null;
}

export const fetchSignupMe = (): Promise<SignupMe> => request(`${BASE}/me`);
export const signUp = (): Promise<{ status: SignupStatus }> => request(BASE, jsonInit('POST'));
/** Invite typeahead: up to 8 eligible clan members whose name contains `q` (2+ characters). */
export const searchSignupRoster = async (
  q: string,
): Promise<{ rsn: string; signed_up: boolean }[]> =>
  (
    await request<{ players: { rsn: string; signed_up: boolean }[] }>(
      `${BASE}/roster?q=${encodeURIComponent(q)}`,
    )
  ).players;
export const withdrawSignup = (): Promise<{ success: true }> => request(BASE, jsonInit('DELETE'));
export const inviteToGroup = (rsn: string): Promise<{ status: SignupStatus }> =>
  request(`${BASE}/group/invites`, jsonInit('POST', { rsn }));
export const removeGroupMember = (rsn: string): Promise<{ success: true }> =>
  request(`${BASE}/group/members/${encodeURIComponent(rsn)}`, jsonInit('DELETE'));
export const disbandMyGroup = (): Promise<{ success: true }> =>
  request(`${BASE}/group`, jsonInit('DELETE'));
export const leaveMyGroup = (): Promise<{ success: true }> =>
  request(`${BASE}/group/leave`, jsonInit('POST'));
export const answerGroupInvite = (groupId: string, accept: boolean): Promise<{ success: true }> =>
  request(`${BASE}/invites/${encodeURIComponent(groupId)}`, jsonInit('POST', { accept }));

export type RosterProblem = 'not_on_roster' | 'banned' | 'blacklisted';

export interface ReportSignup {
  rsn: string;
  discord_id: string;
  rank: string | null;
  joined_date: string | null;
  join_date_unknown: boolean;
  ingots: number | null;
  ingots_synced_at: string | null;
  can_pay: boolean;
  roster_problem: RosterProblem | null;
  group_id: string | null;
  group_state: string | null;
  signed_up_at: string;
}

export interface SignupReport {
  event: { id: string; name: string };
  cost: number;
  signups: ReportSignup[];
  groups: Array<{ id: string; leader_rsn: string | null; members: SignupMember[] }>;
}

export const fetchSignupReport = (): Promise<SignupReport> => request(`${BASE}/report`);
export const staffRemoveSignup = (discordId: string): Promise<{ success: true }> =>
  request(`${BASE}/staff/signups/${encodeURIComponent(discordId)}`, jsonInit('DELETE'));
/** Mirrors the API's normalizeRsnKey; the staff member route is addressed by key, not display name. */
const toRsnKey = (rsn: string) =>
  rsn
    .trim()
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
export const staffRemoveGroupMember = (groupId: string, rsn: string): Promise<{ success: true }> =>
  request(
    `${BASE}/staff/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(toRsnKey(rsn))}`,
    jsonInit('DELETE'),
  );
export const staffAddGroupMember = (groupId: string, rsn: string): Promise<{ success: true }> =>
  request(`${BASE}/staff/groups/${encodeURIComponent(groupId)}/members`, jsonInit('POST', { rsn }));
/** Puts every applicant at the front of the prod ingot refresh (10 a minute); no extra Iron Forged calls. */
export const staffQueueIngotSync = (): Promise<{ queued: number }> =>
  request(`${BASE}/staff/sync-ingots`, jsonInit('POST'));
export const staffDisbandGroup = (groupId: string): Promise<{ success: true }> =>
  request(`${BASE}/staff/groups/${encodeURIComponent(groupId)}`, jsonInit('DELETE'));

export const PAYOUT_BATCH = 50;
/** `/add_remove_ingots` lines (same format as the other payout copies), 50 players each, charging the entry cost. */
export function payoutCommands(players: string[], cost: number, eventName: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < players.length; i += PAYOUT_BATCH) {
    out.push(
      `/add_remove_ingots players: ${players.slice(i, i + PAYOUT_BATCH).join(', ')} ingots:${(-cost).toLocaleString('en-US')} reason:${eventName} entry fee`,
    );
  }
  return out;
}
