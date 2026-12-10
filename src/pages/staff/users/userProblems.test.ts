/** Tests for the staff Users page's problem buckets, list filtering and effective permissions. */
import { describe, expect, it } from 'vitest';
import {
  bucketsFor,
  countBuckets,
  effectivePermissions,
  filterUsers,
  type RosterMap,
} from './userProblems';
import type { Role, StaffUser } from './staffUsersData';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

const make = (id: string, over: Partial<StaffUser> = {}): StaffUser => ({
  discord_id: id,
  username: `user${id}`,
  global_name: null,
  rsn: null,
  is_banned: false,
  created_at: day(30),
  roles: [],
  ...over,
});

const roster: RosterMap = new Map([
  ['1', { rsn: 'Alpha' }],
  ['2', { rsn: 'Beta' }],
]);

describe('bucketsFor', () => {
  it('flags a signed-in user missing from the roster', () => {
    expect(bucketsFor(make('9'), roster, NOW)).toEqual(['off_roster']);
    expect(bucketsFor(make('1'), roster, NOW)).toEqual([]);
  });

  it('skips the roster bucket when the roster did not load', () => {
    expect(bucketsFor(make('9'), null, NOW)).toEqual([]);
  });

  it('flags banned users, including the slag role', () => {
    expect(bucketsFor(make('1', { is_banned: true }), roster, NOW)).toEqual(['banned']);
    const slag: Role = { id: 'slag', name: 'Slag', color: '#f00' };
    expect(bucketsFor(make('1', { roles: [slag] }), roster, NOW)).toEqual(['banned']);
  });

  it('flags first logins in the last 7 days only', () => {
    expect(bucketsFor(make('1', { created_at: day(6) }), roster, NOW)).toEqual(['new_week']);
    expect(bucketsFor(make('1', { created_at: day(8) }), roster, NOW)).toEqual([]);
    expect(bucketsFor(make('1', { created_at: null }), roster, NOW)).toEqual([]);
  });

  it('flags a rank and roles mismatch only when something is missing or extra', () => {
    const f = (rank_mismatch: StaffUser['rank_mismatch']) =>
      bucketsFor(make('1', { rank_mismatch }), roster, NOW);
    expect(f({ missing: ['staff'], extra: [] })).toEqual(['rank_mismatch']);
    expect(f({ missing: [], extra: ['events_team'] })).toEqual(['rank_mismatch']);
    expect(f({ missing: [], extra: [] })).toEqual([]);
    expect(f(null)).toEqual([]);
    expect(f(undefined)).toEqual([]);
  });

  it('can put one person in several buckets', () => {
    expect(bucketsFor(make('9', { is_banned: true, created_at: day(1) }), roster, NOW)).toEqual([
      'off_roster',
      'banned',
      'new_week',
    ]);
  });
});

describe('countBuckets', () => {
  it('counts each bucket across users', () => {
    const users = [
      make('1'),
      make('9'),
      make('8', { is_banned: true }),
      make('2', { created_at: day(2) }),
    ];
    expect(countBuckets(users, roster, NOW)).toEqual({
      off_roster: 2,
      rank_mismatch: 0,
      banned: 1,
      new_week: 1,
    });
  });
});

describe('mismatch filter', () => {
  it('counts and filters the mismatch bucket', () => {
    const users = [
      make('1', { rank_mismatch: { missing: ['staff'], extra: [] } }),
      make('2', { rank_mismatch: null }),
    ];
    expect(countBuckets(users, roster, NOW).rank_mismatch).toBe(1);
    expect(
      filterUsers(users, { search: '', bucket: 'rank_mismatch', roleId: 'all' }, roster, NOW).map(
        (u) => u.discord_id,
      ),
    ).toEqual(['1']);
  });
});

describe('filterUsers', () => {
  const users = [
    make('1', {
      global_name: 'Alpha Prime',
      rsn: 'Alpha',
      roles: [{ id: 'staff', name: 'Staff', color: '' }],
    }),
    make('2', { username: 'bravo', rsn: 'Beta' }),
    make('9', { username: 'ghost', is_banned: true }),
  ];

  it('returns everyone with no filters', () => {
    expect(
      filterUsers(users, { search: '', bucket: null, roleId: 'all' }, roster, NOW),
    ).toHaveLength(3);
  });

  it('searches name, rsn and discord id, ignoring case', () => {
    const f = (search: string) =>
      filterUsers(users, { search, bucket: null, roleId: 'all' }, roster, NOW).map(
        (u) => u.discord_id,
      );
    expect(f('PRIME')).toEqual(['1']);
    expect(f('beta')).toEqual(['2']);
    expect(f('9')).toEqual(['9']);
  });

  it('filters by bucket and by role together with search', () => {
    expect(
      filterUsers(users, { search: '', bucket: 'banned', roleId: 'all' }, roster, NOW).map(
        (u) => u.discord_id,
      ),
    ).toEqual(['9']);
    expect(
      filterUsers(users, { search: '', bucket: null, roleId: 'staff' }, roster, NOW).map(
        (u) => u.discord_id,
      ),
    ).toEqual(['1']);
    expect(
      filterUsers(users, { search: 'ghost', bucket: 'off_roster', roleId: 'all' }, roster, NOW),
    ).toHaveLength(1);
  });
});

describe('effectivePermissions', () => {
  it('unions the permissions of the roles a user holds, sorted and de-duplicated', () => {
    const roles: Role[] = [
      {
        id: 'staff',
        name: 'Staff',
        color: '',
        permissions: [
          { id: 'p1', name: 'view_admin' },
          { id: 'p2', name: 'manage_osrs' },
        ],
      },
      {
        id: 'events_team',
        name: 'Events',
        color: '',
        permissions: [{ id: 'p2', name: 'manage_osrs' }],
      },
      { id: 'member', name: 'Member', color: '' },
    ];
    const user = make('1', {
      roles: [
        { id: 'staff', name: 'Staff', color: '' },
        { id: 'events_team', name: 'Events', color: '' },
        { id: 'member', name: 'Member', color: '' },
      ],
    });
    expect(effectivePermissions(user, roles)).toEqual(['manage_osrs', 'view_admin']);
  });
});
