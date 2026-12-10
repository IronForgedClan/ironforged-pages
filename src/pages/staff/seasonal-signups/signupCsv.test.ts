/** signupCsv: the sign-ups export CSV and its filename. */
import { describe, expect, it } from 'vitest';
import type { ReportSignup, SignupReport } from '@/lib/seasonalSignups';
import { buildSignupsCsv, signupsCsvFilename } from './signupCsv';

const su = (rsn: string, rank: string | null, group_id: string | null): ReportSignup => ({
  rsn,
  discord_id: rsn,
  rank,
  joined_date: null,
  join_date_unknown: false,
  ingots: null,
  ingots_synced_at: null,
  can_pay: true,
  roster_problem: null,
  group_id,
  group_state: null,
  signed_up_at: '2026-01-01T00:00:00Z',
});

const report: SignupReport = {
  event: { id: 'e1', name: 'Spring Titan!' },
  cost: 1,
  signups: [
    su('Lead', 'Gold', 'g1'),
    su('Acc', 'Iron', 'g1'),
    su('Pend', null, 'g1'),
    su('Solo, Jr', 'He said "hi"', null),
  ],
  groups: [
    {
      id: 'g1',
      leader_rsn: 'Lead',
      members: [
        { rsn: 'Lead', state: 'leader' },
        { rsn: 'Acc', state: 'accepted' },
        { rsn: 'Pend', state: 'pending' },
        { rsn: 'Gone', state: 'declined' },
      ],
    },
  ],
};

describe('buildSignupsCsv', () => {
  const lines = buildSignupsCsv(report).split('\n');

  it('has the exact header and one row per sign-up', () => {
    expect(lines[0]).toBe('RSN,Rank,Team Members');
    expect(lines).toHaveLength(6);
    expect(lines[5]).toBe('');
  });

  it('lists the other leader/accepted members only, joined by "; "', () => {
    expect(lines[1]).toBe('Lead,Gold,Acc');
    expect(lines[2]).toBe('Acc,Iron,Lead');
  });

  it('leaves rank empty when unknown and excludes pending invites', () => {
    expect(lines[3]).toBe('Pend,,Lead; Acc');
  });

  it('escapes quotes and commas and leaves solo team empty', () => {
    expect(lines[4]).toBe('"Solo, Jr","He said ""hi""",');
  });
});

describe('signupsCsvFilename', () => {
  it('slugs the event name', () => {
    expect(signupsCsvFilename('Spring Titan!')).toBe('spring-titan-signups.csv');
  });
  it('falls back when the name has no usable characters', () => {
    expect(signupsCsvFilename('!!!')).toBe('seasonal-signups.csv');
  });
});
