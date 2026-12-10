/** Sign-ups export for staff: one CSV row per sign-up with their party mates. */
import type { SignupReport } from '@/lib/seasonalSignups';
import { csvEscape, rsnKey } from '@/lib/seasonalTeamRoster';

/**
 * Builds the sign-ups CSV (`RSN,Rank,Team Members`) from the already-loaded report.
 * Team Members are the other leader/accepted members of the sign-up's party; pending invites
 * are left out because they have not agreed to play together.
 *
 * @param report - Staff sign-up report (all sign-ups, unfiltered).
 * @returns CSV text without a BOM.
 */
export function buildSignupsCsv(report: SignupReport): string {
  const groups = new Map(report.groups.map((g) => [g.id, g]));
  const lines = ['RSN,Rank,Team Members'];
  for (const s of report.signups) {
    const mates = (s.group_id ? (groups.get(s.group_id)?.members ?? []) : [])
      .filter(
        (m) => (m.state === 'leader' || m.state === 'accepted') && rsnKey(m.rsn) !== rsnKey(s.rsn),
      )
      .map((m) => m.rsn);
    lines.push([s.rsn, s.rank ?? '', mates.join('; ')].map(csvEscape).join(','));
  }
  return `${lines.join('\n')}\n`;
}

/**
 * File name for the export, e.g. `spring-titan-signups.csv`.
 *
 * @param eventName - Seasonal event name.
 * @returns A filesystem-safe name.
 */
export function signupsCsvFilename(eventName: string): string {
  const slug = eventName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `${slug}-signups.csv` : 'seasonal-signups.csv';
}
